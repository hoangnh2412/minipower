/**
 * Minipower workflow:check — kiểm `workflows/WF-yyyyMMddHHmm-slug/workflow.yaml` (ADR-047 · nháp 12 vai
 * §0.5 điều 5, §15 điểm 3). Logic thuần, không mạng. Parser dùng chung của docgraph (strict).
 *
 * FAIL — mỗi lỗi một mục `{ rule, message }`:
 *   1  `runs[].step` không có trong `steps` (chạy ngoài kế hoạch)
 *   2  `runs[].role` khác `owner` của bước
 *   3  có `runs` hoặc `status` approved / running / done mà workflow chưa có `approvals` đủ
 *      `approved_by` + `approved_at`
 *   4  `runs[].at` sớm hơn `approved_at` sớm nhất của workflow (chạy trước khi duyệt)
 *   5  bước `gate` review / deliver / production `status: done` mà chưa có `approvals` đủ
 *   6  bước `gate: production` có `runs` mà bước chưa có `approvals` đủ, hoặc chạy trước lần duyệt
 *      sớm nhất của bước (triển khai production trước khi người duyệt)
 *   7  khuôn: thiếu `id` / `type` / `steps[].id` / `owner` / `gate`; `owner` không phải id vai;
 *      giá trị ngoài danh sách cho phép; `stopped` thiếu `stop_reason`; `skipped` thiếu
 *      `skip_reason`; id bước trùng; thời điểm không phải ISO 8601 có múi giờ, hoặc ngày / giờ
 *      không có thật (2026-02-31); mục sai kiểu
 *   8  `runs[].at` ở tương lai — muộn hơn giờ máy quá `FUTURE_SKEW_MS` (dòng đó sẽ mãi là "mới
 *      nhất", khoá `workflow-gate` cho một vai)
 *   9  hai `workflow.yaml` cùng `id` (bản chép) — `failDuplicateIds`, kiểm trên cả `workflows/`
 *   10 bước `status: done` mà file bước `NN-name.md` (cạnh `workflow.yaml`) không có, hoặc không có
 *      mục `## Bằng chứng` có nội dung — `checkEvidence`, đọc đĩa nên nằm ngoài `checkWorkflow`
 *   11 khoá ngoài khuôn `TPL-workflow.yaml` (`WORKFLOW_KEYS` · `STEP_KEYS`) — khoá tự nghĩ thì YAML
 *      hỏng hoặc máy không đọc, workflow vô hình với index và `workflow-gate` không gác gì cả
 *   12 `questions[]`: thiếu `text`; `layer` / `scope` ngoài danh sách; `layer: technical` thiếu
 *      `recommendation`; có `answer` mà thiếu `answered_by`; hai `text` trùng tuyệt đối sau khi
 *      chuẩn hoá khoảng trắng + hoa thường (không đo "gần giống" — sẽ báo nhầm)
 *   13 kế hoạch thiếu bước `NN-selfcheck` hoặc `NN-evident` (minipower-router-plan § Lập kế hoạch 9)
 *   14 số file bước `NN-*.md` cạnh `workflow.yaml` khác số bước — file bằng chứng tạo sẵn ngay khi
 *      kế hoạch được duyệt (`00-deliberation.md` không phải bước, không tính)
 *   15 `evidence` của bước khác `<id>.md`, hoặc file khai không có trên đĩa / chưa có mục
 *      `## Bằng chứng` — luật 14, 15 đọc đĩa, chỉ áp cho file tên đúng `workflow.yaml`
 *   parse  YAML không đọc được — FAIL, không bỏ qua file
 * Cảnh báo (không đổi exit code): phần tử `approvals` thiếu `content`, hoặc thiếu
 * `approved_by` / `approved_at` (phần tử đó không tính là đã duyệt); `approved_by` /
 * `questions[].answered_by` không có trong `memory/tasks-config/members.json → people[].open_id`
 * (chỉ khi file đó có); `steps[].model_tier` khai **lệch ≥ 2 bậc** so với hạng tính từ khối
 * `complexity:` của workflow (#70 §6 — WARN, **không** FAIL: hạng model là gợi ý chi phí, không phải
 * điều kiện an toàn; chặn ở đây là biến một con số chưa hiệu chỉnh thành cổng máy).
 *
 * Giới hạn: bước thêm vào sau khi duyệt mà không duyệt lại — máy không tự biết; luật lời ở
 * minipower-router-plan (thêm / đổi bước ⇒ thêm phần tử `approvals` mới).
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { basename, dirname, join, relative, isAbsolute } from "node:path"
import { parseWorkflow } from "../../docgraph/lib/parser.js"
import { COMPLEXITY, ComplexityError, MODEL_TIERS, scoreComplexity, tierDistance } from "./complexity.js"
import { RULES } from "./rules.js"

export const WORKFLOW_TYPES = ["feature", "bugfix", "refactor", "research"]
export const WORKFLOW_STATUSES = ["draft", "approved", "running", "done", "stopped"]
export const STEP_STATUSES = ["todo", "doing", "done", "skipped"]
export const STEP_GATES = ["none", "review", "deliver", "production"]
/**
 * Khoá được phép — khuôn [TPL-workflow.yaml](../../templates/TPL-workflow.yaml) là hợp đồng (WRK-005
 * task #7). `stop_reason` / `skip_reason` khai bằng dòng comment trong khuôn vì chỉ có khi `stopped` /
 * `skipped`, nhưng luật 7 đòi chúng nên luật 11 phải cho phép.
 */
export const WORKFLOW_KEYS = [
  "approvals", "closure", "complexity", "context", "feature", "id", "module", "questions", "runs", "status", "steps", "stop_reason", "title", "type",
]
/**
 * Ngân sách token / chi phí của một bước (#68, QĐ chủ repo 2027-01-02) — **chỉ báo**: ước lượng lúc
 * lập kế hoạch, số thực tế sau khi chạy. Cố ý **không** nằm trong `criteria`: `criteria` là tiêu chí
 * đạt/chưa đạt và bước `NN-selfcheck` chấm từng dòng, nên một con số tham khảo đặt ở đó sẽ bị máy
 * chấm như điều kiện hoàn thành.
 *
 * Tách thành hằng số riêng (không gõ thẳng vào `STEP_KEYS`) để test khoá được: gỡ conflict kiểu
 * "giữ một bên" khi trộn nhánh sẽ làm rụng khoá, luật 11 rồi FAIL ở dự án đích mà không ai biết.
 */
export const STEP_BUDGET_KEYS = ["actual_cost", "actual_token", "estimate_cost", "estimate_token"]
export const STEP_KEYS = [
  ...STEP_BUDGET_KEYS,
  "approvals", "criteria", "evidence", "gate", "id", "inputs", "model_tier", "name", "owner", "skill", "skip_reason", "status",
].sort()
/** Hai bước kiểm cuối mọi kế hoạch (minipower-router-plan § Lập kế hoạch mục 9). */
export const REQUIRED_STEP_SUFFIXES = ["selfcheck", "evident"]
export const QUESTION_LAYERS = ["business", "technical"]
export const QUESTION_SCOPES = ["workflow", "step"]
/** Bước cần người duyệt trước khi `done`. */
const HUMAN_GATES = new Set(["review", "deliver", "production"])
/** `status` workflow coi như đã duyệt kế hoạch. */
const APPROVED_STATUSES = new Set(["approved", "running", "done"])
/** Id vai có thật — `rules.json → roles[].id`. */
export const ROLE_IDS = RULES.roles.map((r) => r.id)

const ISO_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-](\d{2}):(\d{2}))$/

/**
 * Lệch đồng hồ cho phép khi so `runs[].at` với giờ máy: 5 phút. Dòng `runs` muộn hơn giờ máy quá mức
 * này là ghi sai (gõ nhầm năm, sai múi giờ) — để yên thì nó mãi là dòng mới nhất và `workflow-gate`
 * chỉ mở cho vai của dòng đó.
 */
export const FUTURE_SKEW_MS = 5 * 60 * 1000

const present = (v) => v !== undefined && v !== null && String(v).trim() !== ""
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v)

/**
 * Thời điểm ISO 8601 có múi giờ → ms; sai khuôn, hoặc ngày / giờ không có thật (2026-02-31, 24:00,
 * múi giờ +25:00) → null — `Date.parse` tự cuộn 2026-02-31 sang tháng 3, nên kiểm từng phần. Dùng
 * chung với `workflow-gate`.
 */
export function toTime(v) {
  const m = typeof v === "string" ? ISO_TIME.exec(v) : null
  if (!m) return null
  const [y, mo, d, h, mi, s, oh, om] = m.slice(1).map((x) => (x === undefined ? 0 : Number(x)))
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate()
  if (mo < 1 || mo > 12 || d < 1 || d > days || h > 23 || mi > 59 || s > 59 || oh > 23 || om > 59) return null
  const t = Date.parse(v)
  return Number.isNaN(t) ? null : t
}

const MEMBERS_REL = ["memory", "tasks-config", "members.json"]

/**
 * Id người của đội: `memory/tasks-config/members.json → people[].open_id`. Chưa có file → null (không so).
 * @param {string} root gốc dự án
 * @returns {{ids: Set<string>}|{error: string}|null}
 */
export function readMemberIds(root) {
  const p = join(root, ...MEMBERS_REL)
  if (!existsSync(p)) return null
  const rel = MEMBERS_REL.join("/")
  let data
  try {
    data = JSON.parse(readFileSync(p, "utf8").replace(/^\uFEFF/, ""))
  } catch (e) {
    return { error: `${rel} không đọc được (${e.message}) — không so được approved_by với danh sách đội` }
  }
  if (!data || !Array.isArray(data.people)) return { error: `${rel} thiếu mảng people[] — không so được approved_by` }
  return { ids: new Set(data.people.filter((x) => x && typeof x.open_id === "string").map((x) => x.open_id)) }
}

/**
 * Kiểm một workflow đã parse (YAML gốc — `parseWorkflow(...).data`).
 * @param {Record<string, any>} data
 * @param {string[]} [roleIds]
 * @param {{now?: number, members?: ReturnType<typeof readMemberIds>}} [ctx] `now` = giờ máy (ms) để
 *   bắt `runs[].at` ở tương lai; `members` = kết quả `readMemberIds` (null = không so `approved_by`)
 * @returns {{ fails: {rule: number, message: string}[], warns: {message: string}[] }}
 */
export function checkWorkflow(data, roleIds = ROLE_IDS, { now = Date.now(), members = null } = {}) {
  const fails = []
  const warns = []
  const fail = (rule, message) => fails.push({ rule, message })
  const warn = (message) => warns.push({ message })
  const roles = new Set(roleIds)
  if (members && "error" in members) warn(members.error)

  /** Giá trị phải là danh sách (thiếu = rỗng). */
  const list = (v, where) => {
    if (v === undefined || v === null) return []
    if (Array.isArray(v)) return v
    fail(7, `${where} phải là danh sách`)
    return []
  }

  /** Danh sách duyệt → phần tử đủ `approved_by` + `approved_at`, và thời điểm sớm nhất trong số đó. */
  const approvalsOf = (v, where) => {
    let full = 0
    let earliest = null
    list(v, where).forEach((a, i) => {
      const at = `${where}[${i}]`
      if (!isObj(a)) {
        fail(7, `${at} phải là object { approved_by, approved_at, content }`)
        return
      }
      const missing = ["approved_by", "approved_at"].filter((k) => !present(a[k]))
      if (missing.length) warn(`${at} thiếu ${missing.join(" + ")} — phần tử này không tính là đã duyệt`)
      if (!present(a.content)) warn(`${at} thiếu content — nên ghi nội dung duyệt (máy không chặn)`)
      if (present(a.approved_at) && toTime(a.approved_at) === null) {
        fail(7, `${at}.approved_at "${a.approved_at}" không phải thời điểm ISO 8601 có múi giờ (vd 2026-11-29T10:30:00+07:00)`)
      }
      if (missing.length) return
      if (members && "ids" in members && !members.ids.has(String(a.approved_by))) {
        warn(`${at}.approved_by "${a.approved_by}" không có trong memory/tasks-config/members.json (people[].open_id)`)
      }
      full++
      const t = toTime(a.approved_at)
      if (t !== null && (earliest === null || t < earliest)) earliest = t
    })
    return { full, earliest }
  }

  // ── workflow ──
  if (!present(data.id)) fail(7, "thiếu id")
  if (!present(data.type)) fail(7, "thiếu type")
  else if (!WORKFLOW_TYPES.includes(data.type)) fail(7, `type "${data.type}" không thuộc ${WORKFLOW_TYPES.join(" | ")}`)
  if (present(data.status) && !WORKFLOW_STATUSES.includes(data.status)) {
    fail(7, `status "${data.status}" không thuộc ${WORKFLOW_STATUSES.join(" | ")}`)
  }
  if (data.status === "stopped" && !present(data.stop_reason)) fail(7, "status stopped thiếu stop_reason")
  const wf = approvalsOf(data.approvals, "approvals")

  // 11 — khoá cấp workflow ngoài khuôn
  for (const k of Object.keys(isObj(data) ? data : {})) {
    if (!WORKFLOW_KEYS.includes(k)) {
      fail(11, `khoá "${k}" không có trong khuôn TPL-workflow.yaml (cấp workflow: ${WORKFLOW_KEYS.join(" · ")}) — thiếu chỗ ghi thì hỏi người, không tự thêm khoá`)
    }
  }

  // 12 — sổ câu hỏi: trường bắt buộc, giá trị trong danh sách, không hỏi lại câu đã hỏi
  /** text đã chuẩn hoá → vị trí câu đầu tiên. */
  const asked = new Map()
  list(data.questions, "questions").forEach((q, i) => {
    const at = `questions[${i}]`
    if (!isObj(q)) {
      fail(12, `${at} phải là object { text, layer, scope, answer, answered_by, recommendation }`)
      return
    }
    if (!present(q.text)) fail(12, `${at} thiếu text — câu hỏi ở tầng người quyết đọc được`)
    if (present(q.layer) && !QUESTION_LAYERS.includes(q.layer)) {
      fail(12, `${at}: layer "${q.layer}" không thuộc ${QUESTION_LAYERS.join(" | ")}`)
    }
    if (present(q.scope) && !QUESTION_SCOPES.includes(q.scope)) {
      fail(12, `${at}: scope "${q.scope}" không thuộc ${QUESTION_SCOPES.join(" | ")}`)
    }
    if (q.layer === "technical" && !present(q.recommendation)) {
      fail(12, `${at}: layer technical thiếu recommendation — câu kỹ thuật phải kèm khuyến nghị mặc định để người chỉ cần "ừ"`)
    }
    if (present(q.answer) && !present(q.answered_by)) {
      fail(12, `${at}: có answer nhưng thiếu answered_by — câu trả lời phải mang id người đã chốt`)
    }
    if (present(q.answered_by) && members && "ids" in members && !members.ids.has(String(q.answered_by))) {
      warn(`${at}.answered_by "${q.answered_by}" không có trong memory/tasks-config/members.json (people[].open_id)`)
    }
    if (present(q.text)) {
      const key = String(q.text).trim().toLowerCase().replace(/\s+/g, " ")
      if (asked.has(key)) fail(12, `${at}: text trùng tuyệt đối với ${asked.get(key)} — tra sổ trước khi hỏi, trùng ý thì dùng answer đã có`)
      else asked.set(key, at)
    }
  })

  // ── complexity — phiếu chấm của workflow (#70 §6) ──
  // Khai nửa vời thì không phải phiếu chấm: khoá lạ hoặc thiếu chiều → FAIL luật 7 (khuôn), không đặt
  // mặc định hộ. Khai đủ → ra hạng model để so với `steps[].model_tier` (chỉ cảnh báo, xem dưới).
  /** @type {string|null} hạng model tính từ khối `complexity:` — null = không khai hoặc khai sai. */
  let declaredModelTier = null
  if (data.complexity !== undefined) {
    if (!isObj(data.complexity)) {
      fail(7, "complexity phải là map { <chiều>: <tín hiệu> } — xem khuôn TPL-workflow.yaml")
    } else {
      const known = new Set(COMPLEXITY.dimensions.map((d) => d.id))
      for (const k of Object.keys(data.complexity)) {
        if (!known.has(k)) {
          fail(7, `complexity: chiều "${k}" không có trong rules.json → complexity.dimensions (${[...known].join(" · ")})`)
        }
      }
      try {
        declaredModelTier = scoreComplexity(data.complexity).model_tier
      } catch (e) {
        if (!(e instanceof ComplexityError)) throw e
        fail(7, `complexity: ${e.message}`)
      }
    }
  }

  // ── steps ──
  const steps = list(data.steps, "steps")
  /** @type {Map<string, {owner: any, gate: any, label: string, approvals: {full: number, earliest: number|null}}>} */
  const byId = new Map()
  steps.forEach((s, i) => {
    let label = `steps[${i}]`
    if (!isObj(s)) {
      fail(7, `${label} phải là object (- id: …)`)
      return
    }
    if (!present(s.id)) fail(7, `${label} thiếu id`)
    else {
      label = `${label} "${s.id}"`
      if (byId.has(String(s.id))) fail(7, `${label}: id bước trùng`)
    }
    // 11 — khoá cấp bước ngoài khuôn
    for (const k of Object.keys(s)) {
      if (!STEP_KEYS.includes(k)) {
        fail(11, `${label}: khoá "${k}" không có trong khuôn TPL-workflow.yaml (cấp bước: ${STEP_KEYS.join(" · ")})`)
      }
    }
    if (!present(s.owner)) fail(7, `${label} thiếu owner`)
    else if (typeof s.owner !== "string" || !roles.has(s.owner)) {
      fail(7, `${label}: owner ${JSON.stringify(s.owner)} không phải một id vai (rules.json → roles[].id)`)
    }
    if (!present(s.gate)) fail(7, `${label} thiếu gate`)
    else if (!STEP_GATES.includes(s.gate)) fail(7, `${label}: gate "${s.gate}" không thuộc ${STEP_GATES.join(" | ")}`)
    if (present(s.status) && !STEP_STATUSES.includes(s.status)) {
      fail(7, `${label}: status "${s.status}" không thuộc ${STEP_STATUSES.join(" | ")}`)
    }
    if (s.status === "skipped" && !present(s.skip_reason)) fail(7, `${label}: status skipped thiếu skip_reason`)
    // Ngân sách token / chi phí — CHỈ kiểm kiểu. Cố ý KHÔNG so `actual` với `estimate`, KHÔNG cảnh
    // báo khi lệch, và vắng mặt là hợp lệ ở mọi workflow: chủ repo chốt đây là số tham khảo, không
    // phải cổng. Số thực tế do agent chính ghi sau khi kiểm báo cáo của vai — agent vai không ghi
    // workflow.yaml, tránh nhiều phiên song song cùng ghi một file.
    for (const k of STEP_BUDGET_KEYS) {
      if (s[k] === undefined) continue
      if (typeof s[k] !== "number" || !Number.isFinite(s[k]) || s[k] < 0) {
        fail(7, `${label}: ${k} phải là số ≥ 0 — số tham khảo, máy không đối chiếu và không chặn`)
      }
    }
    // model_tier: giá trị ngoài thang là sai khuôn (FAIL 7); khai lệch ≥ 2 bậc so với phiếu chấm chỉ
    // CẢNH BÁO — hạng model là gợi ý chi phí, người vẫn được chọn khác, miễn là thấy mình đang lệch.
    if (present(s.model_tier)) {
      if (!MODEL_TIERS.includes(s.model_tier)) {
        fail(7, `${label}: model_tier "${s.model_tier}" không thuộc ${MODEL_TIERS.join(" | ")}`)
      } else if (declaredModelTier) {
        const gap = tierDistance(MODEL_TIERS, s.model_tier, declaredModelTier)
        if (gap !== null && gap >= 2) {
          warn(`${label}: model_tier khai "${s.model_tier}" lệch ${gap} bậc so với hạng "${declaredModelTier}" tính từ khối complexity: — sửa phiếu chấm hoặc sửa hạng khai, máy không chặn`)
        }
      }
    }
    const approvals = approvalsOf(s.approvals, `steps[${i}].approvals`)
    if (HUMAN_GATES.has(s.gate) && s.status === "done" && approvals.full === 0) {
      fail(5, `${label}: gate ${s.gate}, status done nhưng chưa có approvals đủ approved_by + approved_at`)
    }
    if (present(s.id) && !byId.has(String(s.id))) {
      byId.set(String(s.id), { owner: s.owner, gate: s.gate, label, approvals })
    }
  })

  // 13 — hai bước kiểm cuối, máy kiểm thay vì chỉ là lời trong lá plan
  for (const suffix of REQUIRED_STEP_SUFFIXES) {
    if (![...byId.keys()].some((id) => new RegExp(`^\\d{2}-${suffix}$`).test(id))) {
      fail(13, `kế hoạch thiếu bước NN-${suffix} — mọi workflow phải có NN-selfcheck (đối chiếu từng dòng criteria) và NN-evident (soát file bằng chứng) sau mọi bước nghiệp vụ`)
    }
  }

  // ── runs ──
  const runs = list(data.runs, "runs")
  /** @type {Map<string, {label: string, at: string, time: number|null}[]>} */
  const runsByStep = new Map()
  runs.forEach((r, j) => {
    const at = `runs[${j}]`
    if (!isObj(r)) {
      fail(7, `${at} phải là object { step, role, at }`)
      return
    }
    for (const k of ["step", "role", "at"]) if (!present(r[k])) fail(7, `${at} thiếu ${k}`)
    const time = present(r.at) ? toTime(r.at) : null
    if (present(r.at) && time === null) {
      fail(7, `${at}.at "${r.at}" không phải thời điểm ISO 8601 có múi giờ (vd 2026-11-29T11:00:00+07:00)`)
    }
    if (time !== null && time > now + FUTURE_SKEW_MS) {
      fail(8, `${at}: at ${r.at} ở tương lai (muộn hơn giờ máy quá ${FUTURE_SKEW_MS / 60000} phút) — ghi giờ hiện tại, không ghi trước`)
    }
    if (present(r.step)) {
      const step = byId.get(String(r.step))
      if (!step) fail(1, `${at}: bước "${r.step}" không có trong steps — chạy ngoài kế hoạch`)
      else {
        if (present(r.role) && present(step.owner) && r.role !== step.owner) {
          fail(2, `${at}: role "${r.role}" khác owner "${step.owner}" của bước "${r.step}"`)
        }
        if (!runsByStep.has(String(r.step))) runsByStep.set(String(r.step), [])
        runsByStep.get(String(r.step)).push({ label: at, at: r.at, time })
      }
    }
    if (wf.earliest !== null && time !== null && time < wf.earliest) {
      fail(4, `${at}: at ${r.at} sớm hơn lần duyệt workflow sớm nhất — chạy trước khi duyệt`)
    }
  })

  // 3 — chạy hoặc đánh đã duyệt mà chưa có người duyệt
  if ((runs.length > 0 || APPROVED_STATUSES.has(data.status)) && wf.full === 0) {
    const why = runs.length > 0 ? "có runs" : `status ${data.status}`
    fail(3, `${why} nhưng workflow chưa có approvals đủ approved_by + approved_at — chưa duyệt thì không chạy bước nào`)
  }

  // 6 — production chạy trước khi người duyệt bước
  for (const [id, step] of byId) {
    if (step.gate !== "production") continue
    const stepRuns = runsByStep.get(id) ?? []
    if (!stepRuns.length) continue
    if (step.approvals.full === 0) {
      fail(6, `${step.label}: gate production đã có runs nhưng bước chưa có approvals đủ approved_by + approved_at — triển khai production trước khi người duyệt`)
      continue
    }
    for (const r of stepRuns) {
      if (step.approvals.earliest !== null && r.time !== null && r.time < step.approvals.earliest) {
        fail(6, `${r.label}: at ${r.at} sớm hơn lần duyệt sớm nhất của bước production "${id}" — triển khai trước khi người duyệt`)
      }
    }
  }

  return { fails, warns }
}

/** Heading mục bằng chứng trong file bước. */
const EVIDENCE_HEADING = /^##\s+Bằng chứng\b.*$/m
/** File bước cạnh `workflow.yaml` — `NN-name.md`, chịu cả hậu tố chữ (`02a-`, `02b-`: bước tách đôi). */
const STEP_FILE_RE = /^\d{2}[a-z]?-.+\.md$/
/**
 * Premise check không thành bước (minipower-router-plan § Lập kế hoạch) — file duy nhất mang số mà
 * không tính. Bước đánh số `00-` (vd `00-prototype`) VẪN là bước và file của nó vẫn tính.
 */
const NOT_A_STEP = new Set(["00-deliberation.md"])

/**
 * Luật đọc đĩa — nằm ngoài `checkWorkflow` vì cần thư mục của `workflow.yaml`:
 *   10 bước `status: done` phải có file bước `<id>.md`, trong đó mục `## Bằng chứng` có ít nhất một
 *      dòng nội dung. Máy chỉ kiểm CÓ bằng chứng; đủ hay đúng là việc của người duyệt và vai review.
 *   14 số file bước `NN-*.md` cạnh `workflow.yaml` = số bước (file bằng chứng tạo sẵn ngay khi kế
 *      hoạch được duyệt: đảo "nhớ tạo file" thành "nhớ xoá file").
 *   15 `evidence` phải bằng `<id>.md` (D5), và file đó phải có sẵn mục `## Bằng chứng`.
 * Luật 14, 15 nói về bố cục thư mục workflow nên chỉ áp cho file tên đúng `workflow.yaml` — khuôn
 * `TPL-workflow.yaml` không sống trong thư mục workflow nào.
 * @param {string} workflowFile đường dẫn workflow.yaml
 * @param {Record<string, any>} data
 * @returns {{rule: number, message: string}[]}
 */
export function checkEvidence(workflowFile, data) {
  const fails = []
  const dir = dirname(workflowFile)
  const inWorkflowDir = basename(workflowFile) === "workflow.yaml"
  const steps = Array.isArray(data?.steps) ? data.steps : []
  for (const s of steps) {
    if (!isObj(s) || !present(s.id)) continue
    const name = `${s.id}.md`
    const p = join(dir, name)
    const text = existsSync(p) ? readFileSync(p, "utf8") : null
    const m = text === null ? null : EVIDENCE_HEADING.exec(text)
    // 10 — bước done phải có bằng chứng có nội dung
    if (s.status === "done") {
      const body = m ? text.slice(m.index + m[0].length).split(/^##\s/m)[0] : ""
      if (text === null) {
        fails.push({ rule: 10, message: `bước "${s.id}": status done nhưng chưa có file bước ${name} — bước xong phải để lại bằng chứng` })
      } else if (!body.trim()) {
        fails.push({ rule: 10, message: `bước "${s.id}": status done nhưng ${name} chưa có mục "## Bằng chứng" có nội dung` })
      }
    }
    // 15 — evidence ≡ <id>.md; file khai phải có sẵn mục Bằng chứng (bước done do luật 10 soát)
    if (!inWorkflowDir || !present(s.evidence)) continue
    if (String(s.evidence) !== name) {
      fails.push({ rule: 15, message: `bước "${s.id}": evidence "${s.evidence}" phải bằng ${name} — lệch một ký tự là lỗi` })
      continue
    }
    if (s.status === "done") continue
    if (text === null) {
      fails.push({ rule: 15, message: `bước "${s.id}": evidence ${name} chưa có trên đĩa — tạo sẵn file bằng chứng (ít nhất mục "## Bằng chứng") ngay khi kế hoạch được duyệt` })
    } else if (!m) {
      fails.push({ rule: 15, message: `bước "${s.id}": ${name} chưa có mục "## Bằng chứng" — bước xong ghi bằng chứng vào đúng mục này` })
    }
  }
  if (!inWorkflowDir) return fails
  // 14 — số file bước = số bước
  const found = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && STEP_FILE_RE.test(e.name) && !NOT_A_STEP.has(e.name))
    .map((e) => e.name)
  if (found.length !== steps.length) {
    // bước thiếu `id` thì luật 7 đã nói — ở đây chỉ gọi tên được những file suy ra từ bước có id
    const want = steps.filter((s) => isObj(s) && present(s.id)).map((s) => `${s.id}.md`)
    const missing = want.filter((n) => !found.includes(n))
    const extra = found.filter((n) => !want.includes(n))
    const why = [missing.length ? `thiếu ${missing.join(", ")}` : "", extra.length ? `thừa ${extra.join(", ")}` : ""].filter(Boolean).join(" · ")
    fails.push({
      rule: 14,
      message: `${found.length} file bước NN-*.md cạnh workflow.yaml nhưng kế hoạch có ${steps.length} bước${why ? ` — ${why}` : ""} — mỗi bước một file bằng chứng, tạo sẵn khi kế hoạch được duyệt, bỏ bước thì xoá file`,
    })
  }
  return fails
}

/**
 * Kiểm một file. YAML không đọc được → một FAIL `parse`, không bỏ qua.
 * @param {string} absPath
 * @param {string[]} [roleIds]
 * @param {Parameters<typeof checkWorkflow>[2]} [ctx]
 * @returns {{ file: string, data?: Record<string, any>, fails: {rule: number|string, message: string}[], warns: {message: string}[] }}
 */
export function checkFile(absPath, roleIds = ROLE_IDS, ctx = {}) {
  let data
  try {
    data = parseWorkflow(absPath, absPath).data
  } catch (e) {
    return { file: absPath, fails: [{ rule: "parse", message: e.message }], warns: [] }
  }
  const { fails, warns } = checkWorkflow(data, roleIds, ctx)
  return { file: absPath, data, fails: [...fails, ...checkEvidence(absPath, data)], warns }
}

/**
 * Luật 9 — hai `workflow.yaml` cùng `id` (bản chép kèm `approvals` chép): thêm FAIL vào mọi file trùng.
 * @param {{file: string, data?: Record<string, any>, fails: {rule: number|string, message: string}[]}[]} results
 * @param {(abs: string) => string} show đường dẫn hiển thị
 */
export function failDuplicateIds(results, show) {
  const byId = new Map()
  for (const r of results) {
    if (!r.data || !present(r.data.id)) continue
    const id = String(r.data.id)
    if (!byId.has(id)) byId.set(id, [])
    byId.get(id).push(r)
  }
  for (const [id, same] of byId) {
    if (same.length < 2) continue
    for (const r of same) {
      const others = same.filter((x) => x !== r).map((x) => show(x.file)).join(", ")
      r.fails.push({ rule: 9, message: `id "${id}" trùng với ${others} — mỗi workflow một id; bản chép thì xoá hoặc đổi id rồi xin duyệt lại` })
    }
  }
}

/**
 * File `workflow.yaml` dưới một đường dẫn: file → chính nó; thư mục → mọi `workflow.yaml` bên dưới
 * (không đi theo symlink / junction). Đường dẫn không tồn tại → ném lỗi.
 * @param {string} target
 * @returns {string[]}
 */
export function listWorkflowFiles(target) {
  const st = statSync(target)
  if (st.isFile()) return [target]
  if (!st.isDirectory()) throw new Error(`${target}: không phải file hay thư mục`)
  const out = []
  const walk = (dir) => {
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
    for (const e of entries) {
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.isFile() && e.name === "workflow.yaml") out.push(p)
    }
  }
  walk(target)
  return out
}

/** Đường dẫn hiển thị: tương đối `cwd` nếu nằm trong, dấu `/`. */
export function displayPath(abs, cwd) {
  const rel = relative(cwd, abs)
  const shown = !rel || rel.startsWith("..") || isAbsolute(rel) ? abs : rel
  return shown.split("\\").join("/")
}

/**
 * Báo cáo: mỗi lỗi một dòng `file: lỗi`, mỗi cảnh báo `file: cảnh báo — …`, dòng tổng cuối.
 * @param {{ file: string, fails: {message: string}[], warns: {message: string}[] }[]} results
 * @param {string} cwd
 * @returns {{ text: string, fails: number, warns: number }}
 */
export function formatReport(results, cwd) {
  const lines = []
  let fails = 0
  let warns = 0
  for (const r of results) {
    const f = displayPath(r.file, cwd)
    for (const x of r.fails) lines.push(`${f}: ${x.message}`)
    for (const x of r.warns) lines.push(`${f}: cảnh báo — ${x.message}`)
    fails += r.fails.length
    warns += r.warns.length
  }
  lines.push(`— workflow:check: ${results.length} workflow.yaml · ${fails} lỗi · ${warns} cảnh báo`)
  return { text: lines.join("\n"), fails, warns }
}
