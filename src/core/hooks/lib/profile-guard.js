/**
 * Minipower — profile guard @ beforeSubmitPrompt.
 * SSOT. Chặn prompt làm việc minipower khi dự án chưa có memory/profile.json hợp lệ
 * hoặc identity local thiếu / lệch OS user (ADR-033 QĐ-20).
 *
 * SSOT máy đọc: memory/profile.json (dự án) + memory/profile.user.json (người, gitignore).
 * Dự án minipower = memory/memory.md và (docs/ hoặc profile.surfaces không gồm docs).
 */

import { existsSync, readFileSync } from "node:fs"
import { homedir, userInfo } from "node:os"
import { join } from "node:path"

import { shouldBypass } from "./bypass.js"
import { markerRoot } from "./project-paths.js"
import { RULES, stripDiacritics } from "./rules.js"

/** @typedef {{action:"allow"}|{action:"block"|"warn",message:string}} ProfileGuardResult */

/**
 * Schema hiện hành. **v1 và v2 vẫn hợp lệ** — dự án cài bản cũ không bị chặn oan
 * (tương thích ngược, ADR-020 QĐ-2a). v3 = dự án + identity tách file (ADR-033).
 * `current_phase` đã bỏ (ADR-047 đợt 3): không đọc, không đòi ở mọi version — profile cài trước
 * còn trường này vẫn hợp lệ, `minipower migrate` gỡ nó. Khoá đã bỏ khác (ADR-047 đợt 4) cũng thế:
 * không đọc, không chặn. `tasks_provider: none` thì việc theo dõi bằng `workflows/` (bước + `status`).
 */
export const PROFILE_VERSION = 3
const SUPPORTED_VERSIONS = new Set([1, 2, 3])

const VALID_ROLES = new Set(RULES.roles.map((r) => r.id))
const VALID_EXPERIENCE = new Set(["new", "returning"])
const VALID_HONORIFIC = new Set(["anh", "chi"])
const PROVIDERS = RULES.profile_providers
const FACES = ["docs", "tasks", "chat", "code"]
const NO_MCP = new Set(["local", "none"])

const EXEMPT_RE =
  /\b(init project|khoi tao|khoi tao du an|tao folder du an|reconfigure agent|cap nhat profile|ca nhan hoa|hoan tat profile|personalize profile|khai bao toi la ai)\b/

const MINIPOWER_WORK_RE =
  /\/minipower\b|phase:\s*(discovery|requirements|architecture|planning|delivery|change-control)\b|doc-\d{2}\b|@docs\b|\/docs\/|\/memory\//

/**
 * Gốc dự án cho mọi hook — **một nơi duy nhất** (#71). Thứ tự: đối số gọi tường minh → `MP_PROJECT_ROOT`
 * → lần ngược từ `cwd` lên `.minipower/` → `cwd`.
 *
 * Bậc thứ ba là phần thêm của #71. Trước đó gốc = `cwd`, nên phiên mở từ một **thư mục con** làm mọi
 * hook đọc đường dẫn trong prompt (auto-routing · prereq-gate · token-guard) và mọi lần đọc file cấu
 * hình (`profile.json`, `clients.json`) trỏ sai chỗ: `projectRelative` trả null ⇒ mẫu `docs/{module}/`
 * không khớp gì ⇒ cổng **không phản ứng mà người không biết**. Cùng một bệnh với vùng ghi, chỉ khác
 * triệu chứng (không phản ứng thay vì lọt vùng khoá).
 *
 * Không gặp dấu mốc trong tầm thì giữ `cwd` — y như trước #71: ở dự án không dùng minipower (hook cài
 * mức toàn máy) `cwd` đúng là chỗ phải xét, và `isMinipowerProject` mới là chỗ quyết có áp luật hay không.
 * @param {string} [root]
 * @returns {string}
 */
export function projectRoot(root) {
  return root || process.env.MP_PROJECT_ROOT || markerRoot(process.cwd()) || process.cwd()
}

/**
 * @returns {string}
 */
export function osUsername() {
  try {
    return userInfo().username || process.env.USER || process.env.USERNAME || process.env.LOGNAME || ""
  } catch {
    return process.env.USER || process.env.USERNAME || process.env.LOGNAME || ""
  }
}

/**
 * @param {string} [root]
 * @returns {boolean}
 */
/**
 * Bề mặt init. `undefined` = mặc định trong rules (`docs`). Mảng rỗng hoặc id lạ → null.
 * @param {unknown} value
 * @returns {string[] | null}
 */
export function resolveSurfaces(value) {
  const catalog = RULES.project_surfaces || []
  if (value === undefined) return catalog.filter((s) => s.default).map((s) => s.id)
  if (!Array.isArray(value) || value.length === 0) return null
  const known = new Set(catalog.map((s) => s.id))
  for (const id of value) {
    if (typeof id !== "string" || !known.has(id)) return null
  }
  const picked = new Set(value)
  const out = catalog.map((s) => s.id).filter((id) => picked.has(id))
  return out.length ? out : null
}

export function isMinipowerProject(root) {
  if (!existsSync(join(root, "memory", "memory.md"))) return false
  if (existsSync(join(root, "docs"))) return true
  const pf = join(root, "memory", "profile.json")
  if (!existsSync(pf)) return false
  try {
    const p = JSON.parse(readFileSync(pf, "utf8"))
    const surfaces = resolveSurfaces(p.surfaces)
    return Array.isArray(surfaces) && !surfaces.includes("docs")
  } catch (e) {
    process.stderr.write(`[profile-guard] cannot parse ${pf}: ${e.message}\n`)
    return false
  }
}

/**
 * @param {unknown} obj
 * @returns {{valid:boolean, errors:string[]}}
 */
export function validateProfile(obj) {
  const errors = []
  if (!obj || typeof obj !== "object") {
    return { valid: false, errors: ["profile không phải object"] }
  }
  const p = /** @type {Record<string, unknown>} */ (obj)

  if (!SUPPORTED_VERSIONS.has(p.version)) errors.push("version phải là 1, 2 hoặc 3")

  // `models` kiểm ở MỌI version: khoá thêm sau v3, dự án cài bản cũ vẫn khai được (QĐ 2027-01-02 —
  // thêm khoá thì bắt buộc thêm validate tương ứng, để `init` không lỗi mà cũng không bỏ lọt khai sai).
  validateModels(p.models, errors, { partial: false, where: "models" })

  if (p.version === 3) {
    validateProjectV3(p, errors)
    return { valid: errors.length === 0, errors }
  }

  for (const key of ["user_name", "project_name", "project_summary"]) {
    if (typeof p[key] !== "string" || !String(p[key]).trim()) errors.push(`thiếu ${key}`)
  }

  const honorific = stripDiacritics(String(p.honorific || "")).toLowerCase()
  if (!VALID_HONORIFIC.has(honorific)) errors.push("honorific phải là anh hoặc chị")

  if (!Array.isArray(p.roles) || p.roles.length === 0) {
    errors.push("roles phải là mảng không rỗng")
  } else {
    for (const r of p.roles) {
      if (!VALID_ROLES.has(String(r))) errors.push(`role không hợp lệ: ${r}`)
    }
  }

  const exp = String(p.minipower_experience || "")
  if (!VALID_EXPERIENCE.has(exp)) errors.push("minipower_experience phải là new hoặc returning")

  if (p.version === 2) {
    const src = p.approval_source
    if (!src || typeof src !== "object" || Array.isArray(src)) {
      errors.push("approval_source phải là object { docs, tasks, code }")
    } else {
      for (const kind of RULES.approval_source_kinds) {
        const v = /** @type {Record<string, unknown>} */ (src)[kind]
        if (typeof v !== "string" || !v.trim()) errors.push(`approval_source.${kind} thiếu`)
      }
    }
  }

  return { valid: errors.length === 0, errors }
}

/** object thật — không null, không mảng. */
function isObj(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v)
}

/** Loại giá của một model — rules-as-data, không rải trong mã. */
const MODEL_PRICE_KINDS = RULES.model_price_kinds || []

/**
 * Thang hạng model, đọc từ `rules.json → complexity.model_score.thresholds` (#70).
 *
 * Khối `complexity` **chưa có** trong bản đang cài ⇒ trả mảng rỗng: phép kiểm hình dạng vẫn chạy,
 * riêng phép kiểm "tier thuộc thang" **tự bật** khi khối đó về. Cố ý không hardcode tên hạng ở đây:
 * thang là của `rules.json`, file này chỉ đọc.
 * @returns {string[]}
 */
function modelTiers() {
  const th = RULES.complexity?.model_score?.thresholds
  return Array.isArray(th) ? th.map((t) => String(t?.tier ?? "")).filter(Boolean) : []
}

/**
 * Bảng model — `profile.json → models` (dự án, commit được) hoặc `profile.user.json → models`
 * (bản ghi đè của người). Khoá = **mã model** (`claude-opus-5-5`); giá trị = `{ name, provider,
 * tier, prices }`. Bản ghi đè gộp theo **TỪNG khoá** (ADR bảng hạng model, QĐ 2026-12-31) nên ở
 * `profile.user.json` mọi trường là tuỳ chọn — `partial: true`.
 *
 * `prices` khai đủ bốn loại theo `rules.json → model_price_kinds`, **không phải một đơn giá**: hệ số
 * `cache_read` lệch nhau giữa các model (0,025× → 0,1×) và `cache_write` là khoản lớn nhất (đo thật:
 * 35% tổng chi phí một repo nằm ở đúng ô đó). Gộp bốn loại token rồi nhân một đơn giá sai **nhiều
 * lần**, không phải sai vài phần trăm — nên schema không cho khai gộp.
 *
 * @param {unknown} value
 * @param {string[]} errors
 * @param {{partial:boolean, where:string}} opt
 */
function validateModels(value, errors, opt) {
  if (value === undefined) return
  const { partial, where } = opt
  if (!isObj(value)) {
    errors.push(`${where} phải là object { "<mã model>": { name, provider, tier, prices } }`)
    return
  }
  const tiers = modelTiers()
  for (const [id, def] of Object.entries(value)) {
    if (!id.trim()) {
      errors.push(`${where}: mã model rỗng`)
      continue
    }
    if (!isObj(def)) {
      errors.push(`${where}."${id}" phải là object { name, provider, tier, prices }`)
      continue
    }
    for (const key of ["name", "provider", "tier"]) {
      if (def[key] === undefined) {
        if (!partial) errors.push(`${where}."${id}": thiếu ${key}`)
      } else if (typeof def[key] !== "string" || !String(def[key]).trim()) {
        errors.push(`${where}."${id}".${key} phải là chuỗi không rỗng`)
      }
    }
    if (typeof def.tier === "string" && tiers.length && !tiers.includes(def.tier)) {
      errors.push(`${where}."${id}".tier = "${def.tier}" không thuộc thang hạng (${tiers.join(" · ")})`)
    }

    if (def.prices === undefined) {
      if (!partial) errors.push(`${where}."${id}": thiếu prices (${MODEL_PRICE_KINDS.join(" · ")})`)
      continue
    }
    if (!isObj(def.prices)) {
      errors.push(`${where}."${id}".prices phải là object { ${MODEL_PRICE_KINDS.join(", ")} }`)
      continue
    }
    const prices = /** @type {Record<string, unknown>} */ (def.prices)
    for (const kind of MODEL_PRICE_KINDS) {
      const v = prices[kind]
      if (v === undefined) {
        if (!partial) errors.push(`${where}."${id}".prices: thiếu ${kind}`)
      } else if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
        errors.push(`${where}."${id}".prices.${kind} phải là số ≥ 0`)
      }
    }
    for (const kind of Object.keys(prices)) {
      if (!MODEL_PRICE_KINDS.includes(kind)) {
        errors.push(`${where}."${id}".prices: "${kind}" không phải loại giá (${MODEL_PRICE_KINDS.join(" · ")})`)
      }
    }
  }
}

/**
 * @param {Record<string, unknown>} p
 * @param {string[]} errors
 */
function validateProjectV3(p, errors) {
  for (const key of ["project_name", "project_summary"]) {
    if (typeof p[key] !== "string" || !String(p[key]).trim()) errors.push(`thiếu ${key}`)
  }

  for (const face of FACES) {
    const field = `${face}_provider`
    const v = String(p[field] || "")
    const allowed = PROVIDERS[face] || []
    if (!allowed.includes(v)) {
      errors.push(`${field} phải là một trong: ${allowed.join(", ")}`)
    }
  }

  if (p.surfaces !== undefined && resolveSurfaces(p.surfaces) == null) {
    const ids = (RULES.project_surfaces || []).map((s) => s.id).join(", ")
    errors.push(`surfaces phải là mảng không rỗng gồm: ${ids}`)
  }

  if (p.path_map !== undefined) {
    if (typeof p.path_map !== "object" || Array.isArray(p.path_map) || p.path_map === null) {
      errors.push("path_map phải là object { surface_id: đường_dẫn | [đường_dẫn, …] }")
    } else {
      const known = new Set((RULES.project_surfaces || []).map((s) => s.id))
      const surfaces = resolveSurfaces(p.surfaces) || []
      for (const [k, v] of Object.entries(p.path_map)) {
        if (k === "docs") {
          errors.push('path_map: "docs" không được tuỳ chỉnh (cấu trúc tài liệu dùng docs/ cố định)')
        } else if (!known.has(k)) {
          errors.push(`path_map: "${k}" không phải surface hợp lệ (${[...known].join(", ")})`)
        } else if (!surfaces.includes(k)) {
          errors.push(`path_map: "${k}" không nằm trong surfaces đã chọn`)
        } else {
          const paths = Array.isArray(v) ? v : [v]
          if (!paths.length) {
            errors.push(`path_map.${k} phải là chuỗi hoặc mảng không rỗng`)
          } else {
            for (const item of paths) {
              if (typeof item !== "string" || !item.trim()) {
                errors.push(`path_map.${k} chứa phần tử không phải chuỗi hoặc rỗng`)
              } else if (item.includes("..")) {
                errors.push(`path_map.${k}: "${item}" không được chứa ..`)
              }
            }
          }
        }
      }
    }
  }

  const mcp = p.mcp
  if (mcp != null) {
    if (typeof mcp !== "object" || Array.isArray(mcp)) {
      errors.push("mcp phải là object { docs, tasks, chat, code }")
    } else {
      const m = /** @type {Record<string, unknown>} */ (mcp)
      for (const face of FACES) {
        const provider = String(p[`${face}_provider`] || "")
        const server = m[face]
        const hasServer = typeof server === "string" && server.trim() !== ""
        if (NO_MCP.has(provider) && hasServer) {
          errors.push(`mcp.${face} lệch mặt: provider=${provider} không được gắn MCP`)
        }
        if (!NO_MCP.has(provider) && !hasServer) {
          errors.push(`mcp.${face} thiếu (provider=${provider})`)
        }
      }
    }
  } else {
    for (const face of FACES) {
      const provider = String(p[`${face}_provider`] || "")
      if (!NO_MCP.has(provider)) {
        errors.push(`mcp.${face} thiếu (provider=${provider})`)
      }
    }
  }
}

/**
 * @param {unknown} obj
 * @returns {{valid:boolean, errors:string[]}}
 */
export function validateUserProfile(obj) {
  const errors = []
  if (!obj || typeof obj !== "object") {
    return { valid: false, errors: ["profile.user không phải object"] }
  }
  const p = /** @type {Record<string, unknown>} */ (obj)
  if (typeof p.user_name !== "string" || !p.user_name.trim()) errors.push("thiếu user_name")
  const honorific = stripDiacritics(String(p.honorific || "")).toLowerCase()
  if (!VALID_HONORIFIC.has(honorific)) errors.push("honorific phải là anh hoặc chị")
  if (!Array.isArray(p.roles) || p.roles.length === 0) {
    errors.push("roles phải là mảng không rỗng")
  } else {
    for (const r of p.roles) {
      if (!VALID_ROLES.has(String(r))) errors.push(`role không hợp lệ: ${r}`)
    }
  }
  const exp = String(p.minipower_experience || "")
  if (!VALID_EXPERIENCE.has(exp)) errors.push("minipower_experience phải là new hoặc returning")
  if (typeof p.os_username !== "string" || !p.os_username.trim()) {
    errors.push("thiếu os_username")
  }
  if (p.member_id !== undefined && (typeof p.member_id !== "string" || !p.member_id.trim())) {
    errors.push("member_id phải là id người trong members.json (people[].open_id) — bỏ trống thì không ghi trường này")
  }
  // Bản ghi đè bảng model: gộp theo TỪNG khoá, nên khai thiếu trường là HỢP LỆ (ghi đè riêng `prices`
  // của một model mà giữ `name` / `tier` của dự án). Khai SAI kiểu thì vẫn chặn.
  validateModels(p.models, errors, { partial: true, where: "models" })
  return { valid: errors.length === 0, errors }
}

const MEMBERS_REL = ["memory", "tasks-config", "members.json"]

/**
 * So vai của người ngồi máy (`profile.user.json → roles`) với `members.json → people[].roles` qua
 * `member_id` (= `people[].open_id`). Chỉ cảnh báo, không chặn. Chưa có `members.json` → null.
 * @param {string} root
 * @param {Record<string, unknown>} user profile.user đã hợp lệ
 * @returns {string|null} thông điệp cảnh báo; null = khớp hoặc không có gì để so
 */
export function memberRolesWarning(root, user) {
  const p = join(root, ...MEMBERS_REL)
  if (!existsSync(p)) return null
  const rel = MEMBERS_REL.join("/")
  let data
  try {
    data = JSON.parse(readFileSync(p, "utf8"))
  } catch (e) {
    return `[profile-guard] ${rel} không đọc được (${e.message}) — không so được vai của bạn với danh sách đội.`
  }
  if (!data || !Array.isArray(data.people)) return `[profile-guard] ${rel} thiếu mảng people[] — không so được vai.`
  if (user.member_id === undefined) {
    return `[profile-guard] chưa khai member_id trong memory/profile.user.json — không so được vai với ${rel}.`
  }
  const person = data.people.find((x) => x && x.open_id === user.member_id)
  if (!person) {
    return `[profile-guard] member_id "${user.member_id}" không có trong ${rel} (people[].open_id) — sửa member_id hoặc nhờ người giữ danh sách đội thêm bạn.`
  }
  const mine = [...new Set(/** @type {string[]} */ (user.roles))].sort()
  const team = [...new Set(Array.isArray(person.roles) ? person.roles.map(String) : [])].sort()
  if (mine.join(",") === team.join(",")) return null
  return [
    `[profile-guard] vai lệch giữa máy này và danh sách đội (member_id ${user.member_id}):`,
    `  memory/profile.user.json → roles: ${mine.join(", ") || "(rỗng)"}`,
    `  ${rel} → people[].roles: ${team.join(", ") || "(rỗng)"}`,
    "  Người quyết bên nào đúng: sửa profile.user.json (rồi minipower install để cài lại agent theo vai) hoặc sửa members.json + một dòng DEC- vào memory/decision-log.md. Không chặn.",
  ].join("\n")
}

/**
 * v2 `tasks=local` → v3 `none`. Dùng khi nâng schema / init.
 * @param {Record<string, unknown>} data
 * @returns {Record<string, string>}
 */
export function providersFromProfile(data) {
  if (data?.version === 3) {
    return {
      docs: String(data.docs_provider || "local"),
      tasks: String(data.tasks_provider || "none"),
      chat: String(data.chat_provider || "none"),
      code: String(data.code_provider || "local"),
    }
  }
  const src = data?.approval_source
  const pick = (k, d) => {
    if (src && typeof src === "object" && !Array.isArray(src)) {
      const v = /** @type {Record<string, unknown>} */ (src)[k]
      if (typeof v === "string" && v.trim()) return v.trim()
    }
    return d
  }
  const tasksV2 = pick("tasks", "local")
  return {
    docs: pick("docs", "local"),
    tasks: tasksV2 === "local" ? "none" : tasksV2,
    chat: "none",
    code: pick("code", "local"),
  }
}

/**
 * @param {string} root
 * @returns {Record<string, unknown>|null}
 */
export function loadProfile(root) {
  return readJson(join(root, "memory", "profile.json"))
}

/**
 * Đọc `path_map` từ `memory/profile.json` (tuỳ chỉnh đường dẫn surface cho dự án cũ).
 * Không có file / không có `path_map` / rỗng / sai kiểu → null. Không validate — hook
 * không crash vì path_map hỏng; `validateProfile` kiểm riêng.
 * @param {string} root gốc dự án (tuyệt đối hoặc qua `projectRoot`)
 * @returns {Record<string,string>|null}
 */
export function readPathMap(root) {
  const data = loadProfile(projectRoot(root))
  if (!data) return null
  const map = data.path_map
  if (!map || typeof map !== "object" || Array.isArray(map)) return null
  if (!Object.keys(map).length) return null
  return /** @type {Record<string,string>} */ (map)
}

/**
 * Đọc `main_agent_writes_extra` từ `memory/profile.json` — vùng ghi riêng của agent chính ở dự án
 * này, cộng thêm vào `rules.json → main_agent_writes` (#54 QĐ 6.4). Mỗi dự án có đồ nghề khác nhau
 * (`tools/`, `*.sln`, script dựng riêng); không cho nối thêm thì nhịp chặn sẽ báo oan ở mọi dự án.
 * Không có file / khoá / sai kiểu → mảng rỗng. Không validate ở đây — hook không crash vì profile hỏng.
 * @param {string} root gốc dự án (tuyệt đối hoặc qua `projectRoot`)
 * @returns {string[]}
 */
export function readMainAgentExtra(root) {
  const data = loadProfile(projectRoot(root))
  const extra = data?.main_agent_writes_extra
  if (!Array.isArray(extra)) return []
  return extra.filter((p) => typeof p === "string" && p.trim() !== "")
}

/**
 * Client đã cài theo `.minipower/clients.json → clients` (install ghi, id theo `cli/clients.json`:
 * `claude` · `cursor` · `opencode`). Thiếu file / khoá / sai kiểu → `[]`.
 * @param {string} root gốc dự án
 * @returns {string[]}
 */
export function installedClients(root) {
  const data = readJson(join(projectRoot(root), ".minipower", "clients.json"))
  const list = data?.clients
  if (!Array.isArray(list)) return []
  return list.filter((id) => typeof id === "string" && id.trim() !== "")
}

/**
 * Luật agent chính (#54 QĐ 3.4 · 3.3) có được **cưỡng chế** ở dự án này không — QĐ 4.1 phương án A.
 *
 * Cơ sở kỹ thuật: chỉ Claude Code gửi `agent_type`, tức chỉ ở đó mới phân biệt được agent chính với
 * agent vai. Cursor và OpenCode không gửi ⇒ MỌI lần ghi trông như của agent chính ⇒ bật chặn ở đó sẽ
 * chặn oan chính agent vai khi nó ghi tài liệu của mình (hỏng hẳn hai client).
 *
 * Danh sách rỗng (chưa cài / không đọc được) → **không** cưỡng chế: rỗng không phải bằng chứng
 * "chỉ có Claude Code", và cổng im lặng cho qua còn đỡ hơn cổng chặn oan mà không ai hiểu vì sao.
 * @param {string} root gốc dự án
 */
export function mainAgentEnforced(root) {
  const clients = installedClients(root)
  return clients.length > 0 && clients.every((id) => id === "claude")
}

/**
 * Project file thắng home. Không đọc user_name từ profile.json git.
 * @param {string} root
 * @param {{homeDir?:string}} [opts]
 * @returns {Record<string, unknown>|null}
 */
export function loadUserProfile(root, opts) {
  const project = readJson(join(root, "memory", "profile.user.json"))
  if (project) return project
  const home = opts?.homeDir ?? homedir()
  return readJson(join(home, ".minipower", "user.json"))
}

/**
 * @param {string} path
 * @returns {Record<string, unknown>|null}
 */
function readJson(path) {
  if (!existsSync(path)) return null
  try {
    const data = JSON.parse(readFileSync(path, "utf8"))
    return data && typeof data === "object" ? data : null
  } catch (e) {
    process.stderr.write(`[profile-guard] cannot parse ${path}: ${e.message}\n`)
    return null
  }
}

/**
 * @param {string} root
 * @returns {boolean}
 */
export function isProfileComplete(root) {
  const data = loadProfile(root)
  if (!data) return false
  return validateProfile(data).valid
}

/**
 * @param {string} root
 * @param {{osUsername?:string, homeDir?:string}} [opts]
 * @returns {{ok:boolean, reason?:"missing"|"invalid"|"os_mismatch"}}
 */
export function checkUserIdentity(root, opts) {
  const data = loadUserProfile(root, opts)
  if (!data) return { ok: false, reason: "missing" }
  const v = validateUserProfile(data)
  if (!v.valid) return { ok: false, reason: "invalid" }
  const current = opts?.osUsername ?? osUsername()
  if (current && String(data.os_username) !== current) {
    return { ok: false, reason: "os_mismatch" }
  }
  return { ok: true }
}

/**
 * @param {string|null|undefined} prompt
 * @returns {boolean}
 */
export function isExemptPrompt(prompt) {
  const p = prompt || ""
  if (shouldBypass(p)) return true
  const norm = stripDiacritics(p).toLowerCase()
  return EXEMPT_RE.test(norm)
}

/**
 * @param {string|null|undefined} prompt
 * @param {string[]|null|undefined} [filePaths]
 * @returns {boolean}
 */
export function isMinipowerWorkPrompt(prompt, filePaths) {
  const p = prompt || ""
  const norm = stripDiacritics(p).toLowerCase()
  if (MINIPOWER_WORK_RE.test(norm)) return true

  const files = (filePaths || []).filter(Boolean)
  for (const f of files) {
    const n = String(f).replace(/\\/g, "/").toLowerCase()
    if (/(?:^|\/)docs(?:\/|$)/.test(n) || /(?:^|\/)memory(?:\/|$)/.test(n)) return true
  }
  return false
}

const BLOCK_PROJECT = `Chưa có memory/profile.json hợp lệ (cấu hình **dự án**).

Chạy: **Init project {tên}** hoặc **Hoàn tất profile** — hỏi trọn gói: 4 provider (docs/tasks/chat/code). Schema v3 — [TPL-agent-profile](templates/TPL-agent-profile.md).
Không ghi user_name vào file git.
Gỡ tạm: BYPASS ở đầu dòng.`

const BLOCK_IDENTITY = `Chưa khai báo người dùng trên máy này (thiếu hoặc lệch memory/profile.user.json).

Chạy: **Khai báo tôi là ai** / **Hoàn tất profile** — tên, xưng hô, vai trò. Ghi **local** (gitignore), kèm os_username.
**Cấm** lấy tên từ memory/profile.json trên git.
Gỡ tạm: BYPASS ở đầu dòng.`

/**
 * Chặn khi thiếu / sai profile dự án hoặc identity máy. Đủ cả hai mà vai lệch `members.json`
 * (`memberRolesWarning`) → cảnh báo, vẫn cho gửi.
 * @param {string|null|undefined} prompt
 * @param {string[]|null|undefined} [filePaths]
 * @param {{root?:string, osUsername?:string, homeDir?:string}|null|undefined} [opts]
 * @returns {ProfileGuardResult}
 */
export function checkProfileGuard(prompt, filePaths, opts) {
  const root = projectRoot(opts?.root)
  if (!isMinipowerProject(root)) return { action: "allow" }
  if (isExemptPrompt(prompt)) return { action: "allow" }
  if (!isMinipowerWorkPrompt(prompt, filePaths)) return { action: "allow" }
  if (!isProfileComplete(root)) return { action: "block", message: BLOCK_PROJECT }
  const id = checkUserIdentity(root, opts || {})
  if (!id.ok) return { action: "block", message: BLOCK_IDENTITY }
  const warn = memberRolesWarning(root, /** @type {Record<string, unknown>} */ (loadUserProfile(root, opts || {})))
  return warn ? { action: "warn", message: warn } : { action: "allow" }
}
