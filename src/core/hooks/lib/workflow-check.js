/**
 * Minipower workflow:check — kiểm `workflows/WF-NNN-slug/workflow.yaml` (ADR-047 · nháp 12 vai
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
 *   parse  YAML không đọc được — FAIL, không bỏ qua file
 * Cảnh báo (không đổi exit code): phần tử `approvals` thiếu `content`, hoặc thiếu
 * `approved_by` / `approved_at` (phần tử đó không tính là đã duyệt); `approved_by` không có trong
 * `memory/tasks-config/members.json → people[].open_id` (chỉ khi file đó có).
 *
 * Giới hạn: bước thêm vào sau khi duyệt mà không duyệt lại — máy không tự biết; luật lời ở
 * minipower-router-plan (thêm / đổi bước ⇒ thêm phần tử `approvals` mới).
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, relative, isAbsolute } from "node:path"
import { parseWorkflow } from "../../docgraph/lib/parser.js"
import { RULES } from "./rules.js"

export const WORKFLOW_TYPES = ["feature", "bugfix", "refactor", "research"]
export const WORKFLOW_STATUSES = ["draft", "approved", "running", "done", "stopped"]
export const STEP_STATUSES = ["todo", "doing", "done", "skipped"]
export const STEP_GATES = ["none", "review", "deliver", "production"]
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
    const approvals = approvalsOf(s.approvals, `steps[${i}].approvals`)
    if (HUMAN_GATES.has(s.gate) && s.status === "done" && approvals.full === 0) {
      fail(5, `${label}: gate ${s.gate}, status done nhưng chưa có approvals đủ approved_by + approved_at`)
    }
    if (present(s.id) && !byId.has(String(s.id))) {
      byId.set(String(s.id), { owner: s.owner, gate: s.gate, label, approvals })
    }
  })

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

/**
 * Luật 10 — bước `status: done` phải có file bước `<id>.md` cạnh `workflow.yaml`, trong đó mục
 * `## Bằng chứng` có ít nhất một dòng nội dung. Máy chỉ kiểm CÓ bằng chứng; đủ hay đúng là việc của
 * người duyệt và vai review.
 * @param {string} workflowFile đường dẫn workflow.yaml
 * @param {Record<string, any>} data
 * @returns {{rule: number, message: string}[]}
 */
export function checkEvidence(workflowFile, data) {
  const fails = []
  const dir = dirname(workflowFile)
  for (const s of Array.isArray(data?.steps) ? data.steps : []) {
    if (!isObj(s) || s.status !== "done" || !present(s.id)) continue
    const name = `${s.id}.md`
    const p = join(dir, name)
    if (!existsSync(p)) {
      fails.push({ rule: 10, message: `bước "${s.id}": status done nhưng chưa có file bước ${name} — bước xong phải để lại bằng chứng` })
      continue
    }
    const text = readFileSync(p, "utf8")
    const m = EVIDENCE_HEADING.exec(text)
    const body = m ? text.slice(m.index + m[0].length).split(/^##\s/m)[0] : ""
    if (!body.trim()) {
      fails.push({ rule: 10, message: `bước "${s.id}": status done nhưng ${name} chưa có mục "## Bằng chứng" có nội dung` })
    }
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
