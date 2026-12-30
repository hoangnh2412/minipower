/**
 * Minipower — rules-as-data loader (R3 / ADR §5.2).
 *
 * SSOT duy nhất cho map DOC→phase và các danh sách từ khoá heuristic là
 * [rules.json](./rules.json). File này CHỈ đọc + suy ra cấu trúc dùng chung;
 * không hardcode luật. Thêm DOC-19 = **một dòng** trong rules.json (auto-routing,
 * token-guard và auto-routing đều đọc từ đây — chạy `npm run gen`).
 *
 * Vì sao keyword lưu dạng tiếng Việt CÓ DẤU nhưng match được prompt không dấu:
 * cả prompt lẫn keyword đều được `stripDiacritics` + lowercase trước khi so
 * (xem token-guard.js). Nhờ đó rules.json đọc được cho người, mà vẫn diệt sạch
 * class bug có-dấu/không-dấu từng khiến .ps1 và .sh/.ts lệch nhau (ADR §1.1).
 */

import { readFileSync } from "node:fs"

import { projectRelative } from "./project-paths.js"
// vòng import rules.js ↔ role-write-guard.js có chủ đích (một luật vùng ghi): hai bên chỉ gọi hàm của nhau
// lúc chạy, không dùng ở top-level — dùng ở top-level thì nạp module ném lỗi ngay, không lặng lẽ sai
import { matchGlob, ownersOf } from "./role-write-guard.js"

/** @typedef {{
 *   phase_by_doc: Record<string,string>,
 *   phase_order: string[],
 *   edit_verbs: string[],
 *   breadth_words: string[],
 *   doc_short: Record<string,string>,
 *   doc_scope: Record<string,"project"|"module">,
 *   doc_paths: Record<string,string>,
 *   phase_meta: Record<string,{state:string,role:string}>,
 *   roles: Role[],
 *   gate_levels: Record<string,string>,
 *   link_review_days: number,
 *   approval_source_kinds: string[],
 *   profile_providers: Record<string,string[]>,
 *   project_surfaces: {id:string,label:string,path:string,default:boolean,role:string}[],
 *   prereq_by_intent: {id:string,label:string,keywords:string[],requires:string[]}[],
 *   install_hooks: {shim:string,slot:"prompt"|"pre_tool",cursor_timeout?:number,matcher?:string}[],
 *   install_exclude_prefixes: string[],
 *   agent_shared_prefixes: string[],
 *   role_common_writes: string[],
 *   main_agent_writes: string[],
 *   feedback: {repo:string,labels:{name:string,description:string}[]}
 * }} Rules */

/** @typedef {{
 *   id:string, name:string, title:string,
 *   skills:string[], skills_optional:OptionalSkill[], skills_planned:string[],
 *   writes:string[], reads:string[], inputs:string[], hands_to:string[],
 *   review_owns:string[], review_consumes:ReviewConsume[], mcp:string[]
 * }} Role */

/** @typedef {{skill:string, when:Record<string,string>}} OptionalSkill
 * Skill tuỳ chọn của vai (ADR-047 QĐ-10 cách 2): chỉ cài khi mọi khoá `when` (`{mặt}_provider`) bằng giá
 * trị trong `memory/profile.json` của dự án đích. */

/** @typedef {{id:string, artifact:string[], check:string}} ReviewConsume
 * Vai tiêu thụ soát "đủ để làm tiếp chưa": `artifact` = glob tương đối gốc dự án, `id` duy nhất trong vai
 * (lá review của vai có đúng một `workflows/consume-<id>.md`). */

/** @type {Rules} */
export const RULES = JSON.parse(readFileSync(new URL("./rules.json", import.meta.url), "utf8"))

/** Bỏ dấu tiếng Việt (gồm đ/Đ mà NFD không tách). Dùng chung cho match keyword. */
export function stripDiacritics(s) {
  return String(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, (c) => (c === "đ" ? "d" : "D"))
}

/** @type {Record<string,string>} DOC "01".."18" → phase. */
export const PHASE_BY_DOC = RULES.phase_by_doc

/**
 * @type {string[]} Thứ tự phase để hiển thị/nhóm (deterministic).
 * Consumer còn lại: `PHASE_LABEL` → auto-routing (ADR-047 đợt 3 đã bỏ câu "Phase hiện tại"
 * của `init` và trường `current_phase` của profile.json).
 */
export const PHASE_ORDER = RULES.phase_order

const pad = (n) => String(n).padStart(2, "0")

/** [1,2,3] → "01–03"; [4,5,6,7,13] → "04–07, 13"; [18] → "18". */
export function formatDocRanges(nums) {
  const sorted = [...nums].sort((a, b) => a - b)
  const groups = []
  let start = sorted[0]
  let prev = sorted[0]
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i]
      continue
    }
    groups.push([start, prev])
    start = sorted[i]
    prev = sorted[i]
  }
  groups.push([start, prev])
  return groups.map(([s, e]) => (s === e ? pad(s) : `${pad(s)}–${pad(e)}`)).join(", ")
}

/** DOC numbers thuộc một phase, đã sort. */
export function docsForPhase(phase) {
  return Object.entries(PHASE_BY_DOC)
    .filter(([, p]) => p === phase)
    .map(([d]) => Number(d))
    .sort((a, b) => a - b)
}

/** @type {Record<string,string>} phase → nhãn hiển thị, vd "discovery (DOC-01–03)". */
export const PHASE_LABEL = (() => {
  const label = {}
  for (const phase of PHASE_ORDER) {
    const nums = docsForPhase(phase)
    if (nums.length) label[phase] = `${phase} (DOC-${formatDocRanges(nums)})`
  }
  return label
})()

/** Danh sách từ (tiếng Việt có dấu) → regex substring, match trên text đã strip+lower. */
function wordListRegex(words) {
  const alts = words.map((w) =>
    stripDiacritics(w.toLowerCase()).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  )
  return new RegExp(alts.join("|"))
}

/** [FIX-1] Động từ sửa — Việt (đã strip) + Anh. Match trên `norm` trong token-guard. */
export const EDIT_VERBS = wordListRegex(RULES.edit_verbs)

/** Từ khoá độ rộng — prompt quá rộng. Match trên `norm`. */
export const BREADTH = wordListRegex(RULES.breadth_words)

// ─── N1/N2/N4 — dữ liệu bổ sung, cùng SSOT rules.json ───────────────────────

/** @type {Record<string,string>} DOC "01".."18" → tên ngắn (SSOT nhãn DOC). */
export const DOC_SHORT = RULES.doc_short

/** "06" → "DOC-06 (SRS)"; số không rõ → "DOC-06". */
export function docLabel(num) {
  const key = pad(Number(num))
  const short = DOC_SHORT[key]
  return short ? `DOC-${key} (${short})` : `DOC-${key}`
}

/**
 * @type {Record<string,"project"|"module">}
 * DOC thuộc cấp nào: DOC-04·05·06·07·16·19 thuộc từng module → **module**; còn lại là
 * tài liệu dùng chung của dự án → **project**. Đây là chiều `prereq-gate` cần để kiểm tiền
 * đề **theo module** (QĐ-13): các module chạy lệch nhịp là bình thường, nên "có ≥1 file
 * DOC-06 đâu đó" KHÔNG đủ kết luận. Nơi sống cụ thể của từng DOC: `DOC_PATHS`.
 */
export const DOC_SCOPE = RULES.doc_scope

/** "06" → "module"; DOC lạ → "project" (mặc định an toàn: kiểm ở cấp dự án). */
export function docScope(num) {
  return DOC_SCOPE[pad(Number(num))] || "project"
}

/**
 * @type {Record<string,string>}
 * DOC-NN sống ở đâu trong cây dự án theo docgraph (ADR-047 đợt 3). Hai dạng mẫu:
 *  - **folder** (kết thúc bằng `/`): tài liệu dùng chung `docs/_shared/<tài liệu>/` — mỗi
 *    mục một file `NN-slug.md`, đầu mục ở `_index.md`; hoặc `design/{module}/` (DOC-19).
 *  - **file theo feature**: `docs/{module}/*\/<loại>.md` — `*` là folder feature.
 * `{module}` = folder dưới `docs/` không bắt đầu bằng `_`; có `{module}` ⇔ `doc_scope` = module.
 */
export const DOC_PATHS = RULES.doc_paths

/** Mỗi DOC một regex suy từ mẫu `DOC_PATHS` — `{module}` = segment không bắt đầu bằng `_`, `*` = một segment. */
const DOC_PATH_RES = Object.entries(DOC_PATHS).map(([doc, pattern]) => {
  const body = pattern
    .split("/")
    .filter(Boolean)
    .map((seg) => (seg === "{module}" ? "(?!_)[^/]+" : seg === "*" ? "[^/]+" : seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("/")
  // neo đầu chuỗi: mẫu là đường dẫn tương đối gốc dự án — `figma.com/design/…`, `frontend/src/design/…` không khớp
  return [doc, new RegExp(`^${body}${pattern.endsWith("/") ? "/.+" : "$"}`)]
})

/**
 * Đường dẫn **tương đối gốc dự án** → số DOC ("03"…), suy ngược từ `DOC_PATHS` — không có bảng
 * tay riêng. Mẫu folder (`docs/_shared/brd/`) khớp mọi file bên trong; mẫu file
 * (`docs/{module}/*\/fr.md`) khớp đúng tên file. Nhận dấu `\`. Path tuyệt đối / URL phải đưa về
 * tương đối trước (`project-paths.js → projectRelative`); không khớp mẫu nào → null.
 * @param {string|null|undefined} path
 * @returns {string|null}
 */
export function docForPath(path) {
  const n = String(path || "").replace(/\\/g, "/")
  for (const [doc, re] of DOC_PATH_RES) if (re.test(n)) return doc
  return null
}

/** @type {Record<string,{state:string,role:string}>} phase → giai đoạn vòng đời + vai trò chính (N2). */
export const PHASE_META = RULES.phase_meta

/** phase → giai đoạn dự án ("Design"…) hoặc phase gốc nếu thiếu. */
export function stateForPhase(phase) {
  return (PHASE_META[phase] && PHASE_META[phase].state) || phase
}

/** phase → id vai chính ("solution-architect"…) hoặc "" nếu thiếu. */
export function roleForPhase(phase) {
  return (PHASE_META[phase] && PHASE_META[phase].role) || ""
}

/**
 * @type {Role[]} 12 vai (ADR-047 QĐ-3) — phần cứng của agent `minipower-agent-{id}`:
 * skill tham chiếu, vùng ghi / đọc, đầu vào, giao cho ai, tiêu chí review. Skill chưa có
 * lá thật nằm ở `skills_planned`, không ở `skills`; lá kênh theo provider ở `skills_optional`.
 */
export const ROLES = RULES.roles

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Vi phạm dạng `roles[].review_consumes`: mỗi phần tử `{id, artifact, check}` — `id` slug (thành tên file
 * `consume-<id>.md`), duy nhất trong vai; `artifact` danh sách glob khác rỗng; `check` khác rỗng.
 * @param {Role[]} roles
 * @returns {string[]} mỗi vi phạm một chuỗi `<vai>: <lỗi>`; rỗng = đúng dạng
 */
export function reviewConsumesProblems(roles) {
  const out = []
  for (const r of roles) {
    if (!Array.isArray(r.review_consumes)) {
      out.push(`${r.id}: review_consumes phải là danh sách`)
      continue
    }
    const seen = new Set()
    r.review_consumes.forEach((c, i) => {
      const at = `${r.id}: review_consumes[${i}]`
      if (!c || typeof c !== "object" || Array.isArray(c)) return out.push(`${at} phải là object {id, artifact, check}`)
      if (typeof c.id !== "string" || !SLUG.test(c.id)) out.push(`${at} thiếu \`id\` dạng slug (a-z, 0-9, -)`)
      else if (seen.has(c.id)) out.push(`${at}: \`id\` "${c.id}" trùng trong vai`)
      else seen.add(c.id)
      const globs = c.artifact
      if (!Array.isArray(globs) || !globs.length || globs.some((g) => typeof g !== "string" || !g.trim())) {
        out.push(`${at}: \`artifact\` phải là danh sách glob khác rỗng`)
      }
      if (typeof c.check !== "string" || !c.check.trim()) out.push(`${at} thiếu \`check\``)
    })
  }
  return out
}

const REVIEW_CONSUMES_PROBLEMS = reviewConsumesProblems(ROLES)
if (REVIEW_CONSUMES_PROBLEMS.length) {
  throw new Error(`rules.json → roles[].review_consumes sai dạng:\n  ${REVIEW_CONSUMES_PROBLEMS.join("\n  ")}`)
}

// ─── Skill tuỳ chọn theo provider (ADR-047 QĐ-10 cách 2) ─────────────────────

/** @type {string[]} Khoá provider trong `memory/profile.json`: `{mặt}_provider` cho mỗi mặt của `profile_providers`. */
export const PROVIDER_KEYS = Object.keys(RULES.profile_providers).map((face) => `${face}_provider`)

/**
 * Vi phạm dạng `roles[].skills_optional`: mỗi phần tử `{skill, when}` — `skill` tên lá, không trùng
 * `skills` hay phần tử khác của vai; `when` object khác rỗng, mỗi khoá thuộc `PROVIDER_KEYS`, giá trị nằm
 * trong enum `profile_providers` của mặt đó. Có `catalog` thì soát thêm `skill` là lá có thật — rules.js
 * nạp trong hook không truyền catalog (lõi cài có thể là bản chép, không có `src/skills/` bên cạnh), phần
 * đó do `npm run gen`, `install` và test soát.
 * @param {Role[]} roles
 * @param {Iterable<string>} [catalog] tên mọi lá trong `src/skills/`
 * @returns {string[]} mỗi vi phạm một chuỗi `<vai>: <lỗi>`; rỗng = đúng dạng
 */
export function skillsOptionalProblems(roles, catalog) {
  const leaves = catalog ? new Set(catalog) : null
  const out = []
  for (const r of roles) {
    if (!Array.isArray(r.skills_optional)) {
      out.push(`${r.id}: skills_optional phải là danh sách`)
      continue
    }
    const seen = new Set(r.skills)
    r.skills_optional.forEach((o, i) => {
      const at = `${r.id}: skills_optional[${i}]`
      if (!o || typeof o !== "object" || Array.isArray(o)) return out.push(`${at} phải là object {skill, when}`)
      if (typeof o.skill !== "string" || !o.skill.trim()) out.push(`${at} thiếu \`skill\``)
      else if (seen.has(o.skill)) out.push(`${at}: \`${o.skill}\` trùng với skills / phần tử khác của vai`)
      else {
        seen.add(o.skill)
        if (leaves && !leaves.has(o.skill)) out.push(`${at}: \`${o.skill}\` không có trong catalog`)
      }
      const when = o.when
      if (!when || typeof when !== "object" || Array.isArray(when) || !Object.keys(when).length) {
        return out.push(`${at}: \`when\` phải là object khác rỗng {${PROVIDER_KEYS.join(" | ")}: giá trị}`)
      }
      for (const [k, v] of Object.entries(when)) {
        if (!PROVIDER_KEYS.includes(k)) {
          out.push(`${at}: khoá when "${k}" không phải khoá provider — chỉ nhận ${PROVIDER_KEYS.join(", ")}`)
          continue
        }
        const allowed = RULES.profile_providers[k.slice(0, -"_provider".length)]
        if (!allowed.includes(v)) out.push(`${at}: ${k} = ${JSON.stringify(v)} không có trong profile_providers (${allowed.join(", ")})`)
      }
    })
  }
  return out
}

const SKILLS_OPTIONAL_PROBLEMS = skillsOptionalProblems(ROLES)
if (SKILLS_OPTIONAL_PROBLEMS.length) {
  throw new Error(`rules.json → roles[].skills_optional sai dạng:\n  ${SKILLS_OPTIONAL_PROBLEMS.join("\n  ")}`)
}

/**
 * Phần tử `skills_optional` khớp dự án: mọi khoá `when` bằng giá trị cùng khoá trong `providers`.
 * @param {OptionalSkill} entry
 * @param {Record<string,string>} providers khoá `PROVIDER_KEYS` → giá trị đọc từ `memory/profile.json`
 */
export function optionalMatches(entry, providers) {
  return Object.entries(entry.when).every(([k, v]) => providers[k] === v)
}

/** `{tasks_provider: "openproject"}` → `tasks_provider = openproject` (nhiều khoá nối ` + `). */
export function whenLabel(when) {
  return Object.entries(when)
    .map(([k, v]) => `${k} = ${v}`)
    .join(" + ")
}

/** Mọi lá vai tham chiếu — `skills` rồi `skills_optional` (không xét provider). */
export function roleSkillNames(role) {
  return [...role.skills, ...role.skills_optional.map((o) => o.skill)]
}

// ─── Mức gate — một số khai cho mọi dự án ───────────────────────────────────

/**
 * @type {Record<string,string>}
 * Mức của từng gate máy, khai thẳng — không còn chiều chế độ dự án (gỡ theo
 * chốt #3 §8.2). Nền tạm cho `prereq-gate`: khi S1/S4 có bảng input/output
 * theo lá thì thay nền này, không phải gỡ lần hai.
 */
export const GATE_LEVELS = RULES.gate_levels

/** @type {string[]} Ba loại nguồn phê duyệt tách rời (QĐ-12, schema v2). */
export const APPROVAL_SOURCE_KINDS = RULES.approval_source_kinds

/** @type {Record<string,string[]>} Enum provider từng mặt (ADR-033 profile v3). */
export const PROFILE_PROVIDERS = RULES.profile_providers

/** @type {{id:string,label:string,path:string,default:boolean,role:string}[]} Bề mặt init (ADR-038). */
export const PROJECT_SURFACES = RULES.project_surfaces

/** Mức của một gate, vd gateLevel("prereq") → "warn"; gate không khai → "off". */
export function gateLevel(gate) {
  return GATE_LEVELS[String(gate)] || "off"
}

/** @type {{id:string,label:string,keywords:string[],requires:string[]}[]} Bộ tiền đề theo intent (N1). */
export const PREREQ_BY_INTENT = RULES.prereq_by_intent

/**
 * Tiền đề của một intent — đúng danh sách `requires` khai trong rules.json.
 * @returns {string[]} danh sách DOC number ("06"…); intent lạ → []
 */
export function requiresForIntent(intentId) {
  const it = PREREQ_BY_INTENT.find((x) => x.id === String(intentId))
  return it ? it.requires : []
}

/**
 * Nhận diện intent từ prompt đã chuẩn hoá (strip+lower). Keyword lưu KHÔNG dấu
 * trong rules.json → so trực tiếp trên `norm`. Trả mọi intent khớp (có thể nhiều).
 * @param {string} norm text đã stripDiacritics + toLowerCase
 * @returns {{id:string,label:string,requires:string[]}[]}
 */
export function matchIntents(norm) {
  const s = String(norm)
  return PREREQ_BY_INTENT.filter((it) => it.keywords.some((k) => s.includes(k))).map(
    ({ id, label, requires }) => ({ id, label, requires }),
  )
}

/**
 * Thứ tự hook IDE — SSOT sinh fragment Claude/Cursor (ADR-031 Q5 cách B). Slot `prompt` = trước khi
 * gửi prompt (mọi client); `pre_tool` = trước khi gọi tool (Claude `PreToolUse` theo `matcher`;
 * OpenCode `tool.execute.before` cho `workflow-gate`, còn `role-write-guard` OpenCode thay bằng
 * `permission` trong file trỏ agent) — Cursor không có hook tương đương, fragment Cursor không khai.
 */
export const INSTALL_HOOKS = RULES.install_hooks

/**
 * @type {string[]} Tiền tố lá `install` KHÔNG cài (ADR-047 đợt 2, tới đợt 4): toolbox là
 * đồ nghề nội bộ repo này, work mặc định chưa bật (ADR-046 QĐ-2).
 */
export const INSTALL_EXCLUDE_PREFIXES = RULES.install_exclude_prefixes

/**
 * @type {string[]} Tiền tố lá dùng chung, cài kèm **mọi** agent (ADR-047 QĐ-5): lá `minipower-router*`
 * không thuộc vai nào — bộ của agent chính; `minipower-meeting-note` — mọi vai ghi biên bản (đợt 6).
 */
export const AGENT_SHARED_PREFIXES = RULES.agent_shared_prefixes

/**
 * Agent của một lá, suy từ `roles[].skills` + `roles[].skills_optional` (`roleSkillNames` — lá tuỳ chọn
 * vẫn là lá của vai, chỉ cài khi provider khớp) (router gợi ý agent sau khi chọn lá — ADR-047 đợt 4):
 *  - đúng một vai sở hữu → `agents: [id]`, `label` = `minipower-agent-{id}`;
 *  - nhiều vai → `agents` = mọi id vai, `label` nêu cả danh sách (router chọn theo vai người / hỏi người);
 *  - lá khớp `agent_shared_prefixes` → `agents: []`, `label` "agent chính";
 *  - không vai nào và không dùng chung (vd lá `install_exclude_prefixes` không vai kéo theo) →
 *    `agents: []`, `label` nói rõ "không thuộc vai nào".
 * @param {string} name tên lá
 * @returns {{agents: string[], label: string}}
 */
export function agentForSkill(name) {
  const n = String(name)
  if (AGENT_SHARED_PREFIXES.some((p) => n.startsWith(p))) return { agents: [], label: "agent chính" }
  const agents = ROLES.filter((r) => roleSkillNames(r).includes(n)).map((r) => r.id)
  if (agents.length === 1) return { agents, label: `minipower-agent-${agents[0]}` }
  if (agents.length > 1) return { agents, label: `nhiều vai: ${agents.map((a) => `minipower-agent-${a}`).join(" · ")}` }
  return { agents, label: "không thuộc vai nào — agent chính chạy" }
}

/**
 * @type {string[]} Vùng ghi mọi vai đều có, cộng thêm vào `roles[].writes` khi kiểm vùng ghi;
 * `{role}` = id vai (memory riêng vai, câu hỏi mở / nợ tài liệu, file bước review của chính vai).
 */
export const ROLE_COMMON_WRITES = RULES.role_common_writes

/**
 * @type {string[]} Vùng ghi của **agent chính** (phiên không có `agent_type`) — sổ điều phối và đồ
 * nghề của dự án, không thuộc `writes` của vai nào có chủ đích. Danh sách gieo mầm sinh từ phép đo
 * 111 phiên / 6.600 lần ghi của #54 mục 3, không nghĩ ra. Dự án nối thêm vùng riêng qua
 * `memory/profile.json → main_agent_writes_extra` (#54 QĐ 6.4): `tools/`, `*.sln`… khác nhau mỗi dự án.
 * Nhịp 1 (#54 mục 5.3) chỉ **cảnh báo**, chưa chặn — bật thẳng exit 2 là chặn oan 28% số lần ghi đo được.
 */
export const MAIN_AGENT_WRITES = RULES.main_agent_writes

// ─── Review theo vai (ADR-047 QĐ-6) ─────────────────────────────────────────

/** Mức review — tầng của router quyết: `light` → chỉ vai chủ · `full` → vai chủ + mọi vai tiêu thụ. */
export const REVIEW_LEVELS = ["light", "full"]

/** Gọi `reviewPlan` sai (mức lạ, file ngoài dự án, không vai chủ) — bin in thông điệp, exit 2. */
export class ReviewPlanError extends Error {}

/** Lá review của vai: `minipower-review-{id}` hoặc `minipower-review-{id}-{stack}` trong `roles[].skills`. */
export function reviewLeaves(role) {
  const base = `minipower-review-${role.id}`
  return role.skills.filter((s) => s === base || s.startsWith(`${base}-`))
}

/**
 * Ai review một artifact. Vai chủ = vai được ghi `path` — cùng luật vùng ghi với hook `role-write-guard`
 * (`ownersOf`: `writes` + `role_common_writes`, đầu mục `_index.md` của tài liệu dùng chung). Vai tiêu
 * thụ = vai có phần tử `review_consumes` mà một glob `artifact` khớp `path`; một vai khớp nhiều phần tử →
 * mỗi phần tử một mục. Thứ tự: vai chủ trước, rồi vai tiêu thụ — theo thứ tự `roles`.
 * @param {string} path đường dẫn artifact, tuyệt đối hoặc tương đối gốc dự án
 * @param {string} level một trong `REVIEW_LEVELS`
 * @param {string} root gốc dự án (tuyệt đối) — đọc `_index.md` của tài liệu dùng chung
 * @returns {{role:string, kind:"owner"|"consumer", consumeId?:string, leaves:string[]}[]} `leaves` rỗng
 *   ⇒ vai chưa có lá review — agent vai tự kiểm theo `review_owns` / `check`
 */
export function reviewPlan(path, level, root) {
  if (!REVIEW_LEVELS.includes(level)) throw new ReviewPlanError(`level "${level}" lạ — chỉ nhận ${REVIEW_LEVELS.join(" | ")}`)
  if (typeof root !== "string" || !root) throw new ReviewPlanError("thiếu gốc dự án (root)")
  const rel = projectRelative(path, root)
  if (!rel) throw new ReviewPlanError(`"${path}" không phải file trong dự án ${root}`)
  const owners = ownersOf(rel, root)
  if (!owners.length) {
    throw new ReviewPlanError(`không vai nào được ghi \`${rel}\` — không có vai chủ để review (đường dẫn sai, hoặc mục chưa có trong \`_index.md\` của tài liệu dùng chung)`)
  }
  const byId = new Map(ROLES.map((r) => [r.id, r]))
  const plan = owners.map((id) => ({ role: id, kind: "owner", leaves: reviewLeaves(byId.get(id)) }))
  if (level === "light") return plan
  for (const r of ROLES) {
    for (const c of r.review_consumes) {
      if (c.artifact.some((g) => matchGlob(g, rel))) plan.push({ role: r.id, kind: "consumer", consumeId: c.id, leaves: reviewLeaves(r) })
    }
  }
  return plan
}
