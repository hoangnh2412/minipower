/**
 * Minipower — prereq gate @ UserPromptSubmit (ADR-020 C2 · QĐ-11d · QĐ-13).
 * SSOT: rules.json (`prereq_by_intent` × `gate_levels.prereq` × `doc_scope` × `doc_paths`).
 *
 * Đánh thức `matchIntents` — bảng `prereq_by_intent` có từ lâu nhưng CHƯA hook nào
 * gọi, nên tiền đề chỉ là câu chữ. Đây là chỗ nó thành điều kiện máy kiểm được.
 *
 * Ba tính chất, theo thứ tự quan trọng:
 *  1. **Theo module** (QĐ-13). DOC-04·05·06·07·16·19 sống trong từng module
 *     (`docs/{module}/{feature}/…`, `design/{module}/`), nên "có ≥1 file đâu đó" KHÔNG
 *     kết luận được gì — module lệch nhịp là trạng thái ĐÚNG. Nêu module → kiểm đúng
 *     module đó; không nêu → **im lặng**.
 *  2. **Người quyết cuối** (QĐ-11d). Chặn luôn mở được bằng BYPASS; hook chỉ nhắc,
 *     không thay người quyết "đủ thông tin để làm chưa".
 *  3. **Fail-open** (R2). Không đọc được profile → chỉ WARN. Thà bỏ sót còn hơn
 *     chặn oan một dự án mà ta còn không biết nó đang ở mode nào.
 *
 * "Có" tài liệu nghĩa là gì (cây doc-graph, ADR-047 đợt 3):
 *  - DOC cấp dự án (`docs/_shared/<tài liệu>/`): folder có ≥1 file `.md` ngoài
 *    `_index.md` / `README.md`, hoặc `_index.md` có mục `status` ≠ `todo`.
 *  - DOC cấp module, mẫu file (`docs/{module}/*\/fr.md`): ≥1 feature của module có file đó.
 *  - DOC cấp module, mẫu folder (`design/{module}/`): ≥1 feature của module có file
 *    (ngoài `README.md`) — prototype là HTML/CSS/JS, không có tên file cố định.
 *
 * @typedef {{action:"allow"}|{action:"warn"|"block", message:string}} PrereqGateResult
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

import { shouldBypass } from "./bypass.js"
import { isMinipowerProject, projectRoot } from "./profile-guard.js"
import { projectRelative, promptPaths } from "./project-paths.js"
import { DOC_PATHS, docLabel, docScope, gateLevel, matchIntents, requiresForIntent, stripDiacritics } from "./rules.js"

/**
 * Module = folder dưới `docs/` không bắt đầu bằng '_' (loại `_shared`, `_governance`, `_template`).
 * So trên đường dẫn **tương đối gốc dự án**, neo đầu chuỗi — `https://…/docs/latest/…` không phải module.
 */
const MODULE_SEG = /^docs\/(?!_)([A-Za-z0-9][\w-]*)(?![\w.-])/
const MODULE_DECL = /module:\s*([a-z0-9][a-z0-9_-]*)/i
const MODULE_ID_PREFIX = /\b([A-Z][A-Z0-9]{1,5})-(?:FR|UC|BR|AC|NFR|ADR)-\d{2,}\b/

/** File không tính là nội dung của tài liệu: đầu mục và lời giới thiệu folder. */
const NOT_CONTENT = new Set(["_index.md", "README.md"])

/** Liệt kê một folder; không có folder → [] (tài liệu chưa có là trạng thái thường). */
function entries(dir) {
  if (!existsSync(dir)) return []
  try {
    return readdirSync(dir, { withFileTypes: true })
  } catch (e) {
    process.stderr.write(`[prereq-gate] cannot read dir ${dir}: ${e.message}\n`)
    return []
  }
}

/** Tên module đã có folder thật dưới `docs/`. */
function knownModules(root) {
  return entries(join(root, "docs"))
    .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
    .map((d) => d.name)
}

function escapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/**
 * Trích module id từ prompt (Q9 — chốt 2026-08-21). Năm cách, dừng ở cách đầu khớp:
 * bốn pattern **tường minh** (nâng bộ nhận-diện của token-guard từ boolean thành
 * trích id) + **đối chiếu folder có thật** cho prompt tự nhiên.
 *
 * KHÔNG đoán tên tiếng Việt ("Kho" → INV): đoán sai là báo oan, mà báo oan vài lần
 * là người dùng thôi đọc cảnh báo — hỏng luôn tác dụng của gate.
 *
 * @param {string|null|undefined} prompt
 * @param {string[]|null|undefined} [filePaths]
 * @param {{root?:string}|null|undefined} [opts]
 * @returns {string|null} id, hoặc null nếu không chắc
 */
export function extractModuleId(prompt, filePaths, opts) {
  const p = String(prompt || "")
  const files = (filePaths || []).filter(Boolean).map(String)
  const root = projectRoot(opts?.root)
  const moduleOf = (path) => MODULE_SEG.exec(projectRelative(path, root) || "")?.[1]

  // 1 — khai tường minh "Module: {id}".
  const decl = MODULE_DECL.exec(p)
  if (decl) return decl[1]

  // 2 — đường dẫn docs/{module}/ trong prompt (URL bị loại ở `promptPaths`).
  for (const t of promptPaths(p)) {
    const m = moduleOf(t)
    if (m) return m
  }

  // 3 — ID có prefix module: INV-FR-012 → INV.
  const byId = MODULE_ID_PREFIX.exec(p)
  if (byId) return byId[1]

  // 4 — attachment (Cursor @ file: path không nằm trong prompt).
  for (const f of files) {
    const m = moduleOf(f)
    if (m) return m
  }

  // 5 — đối chiếu folder có thật. Bắt buộc trùng nguyên từ để "ord" không khớp
  // "record". Trả về tên FOLDER (đúng hoa thường trên đĩa), không phải chữ người gõ.
  const norm = stripDiacritics(p).toLowerCase()
  for (const name of knownModules(root)) {
    const re = new RegExp(`\\b${escapeRe(stripDiacritics(name).toLowerCase())}\\b`)
    if (re.test(norm)) return name
  }

  return null
}

/** `_index.md` có mục đã bắt đầu (`status` ≠ `todo`) chưa. Chỉ đọc frontmatter. */
function indexStarted(file) {
  if (!existsSync(file)) return false
  let text
  try {
    text = readFileSync(file, "utf8")
  } catch (e) {
    process.stderr.write(`[prereq-gate] cannot read ${file}: ${e.message}\n`)
    return false
  }
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  if (!fm) return false
  return [...fm[1].matchAll(/^\s*(?:-\s+)?status:\s*([^\s#]+)/gm)].some((m) => m[1] !== "todo")
}

/** DOC cấp dự án: folder có file mục `.md`, hoặc đầu mục đã có mục bắt đầu viết. */
function hasProjectDoc(root, pattern) {
  const dir = join(root, ...pattern.split("/").filter(Boolean))
  const hasSection = entries(dir).some((e) => e.isFile() && e.name.endsWith(".md") && !NOT_CONTENT.has(e.name))
  return hasSection || indexStarted(join(dir, "_index.md"))
}

/** Folder feature có ít nhất một file nội dung (đệ quy) — dùng cho mẫu folder như `design/{module}/`. */
function hasContentFile(dir) {
  for (const e of entries(dir)) {
    if (e.isFile() && !NOT_CONTENT.has(e.name)) return true
    if (e.isDirectory() && hasContentFile(join(dir, e.name))) return true
  }
  return false
}

/** DOC của ĐÚNG module đó — không được thoả bằng file của module khác (QĐ-13). */
function hasModuleDoc(root, pattern, moduleId) {
  const parts = pattern.replace("{module}", moduleId).split("/").filter(Boolean)
  const star = parts.indexOf("*")
  const base = join(root, ...(star >= 0 ? parts.slice(0, star) : parts))
  const rest = star >= 0 ? parts.slice(star + 1) : []
  return entries(base)
    .filter((e) => e.isDirectory())
    .some((f) => {
      const feature = join(base, f.name)
      if (!rest.length) return hasContentFile(feature)
      const file = join(feature, ...rest)
      return existsSync(file) && statSync(file).isFile()
    })
}

function buildMessage(level, missing, moduleId) {
  const list = missing.map((m) => `  - ${m}`).join("\n")
  const head =
    level === "block"
      ? "Thiếu tiền đề trước khi làm việc này:"
      : "Có thể thiếu tiền đề cho việc này:"
  const tail =
    level === "block"
      ? "Bạn vẫn là người quyết: gõ lại prompt với BYPASS ở đầu dòng nếu đã đủ thông tin để làm."
      : "Nếu vẫn làm, ghi nợ vào memory/doc-debt.md để không quên."
  const scopeNote = moduleId
    ? `Phạm vi: module ${moduleId} (các module khác không bị ảnh hưởng).`
    : "Phạm vi: cấp dự án."
  return `[Minipower] ${head}\n${list}\n${scopeNote}\n${tail}`
}

/**
 * @param {string|null|undefined} prompt
 * @param {string[]|null|undefined} [filePaths]
 * @param {{root?:string}|null|undefined} [opts]
 * @returns {PrereqGateResult}
 */
export function checkPrereqGate(prompt, filePaths, opts) {
  const p = String(prompt || "")
  if (shouldBypass(p)) return { action: "allow" }

  const root = projectRoot(opts?.root)
  if (!isMinipowerProject(root)) return { action: "allow" }

  const intents = matchIntents(stripDiacritics(p).toLowerCase())
  if (!intents.length) return { action: "allow" }

  const level = gateLevel("prereq")
  if (level === "off") return { action: "allow" }

  const moduleId = extractModuleId(p, filePaths, { root })
  // Mã module viết hoa trong ID (ORD-FR-001), folder viết thường (`docs/ord/`, convention doc-graph):
  // so không phân biệt hoa thường với folder có thật; chưa có folder thì giữ nguyên id (báo thiếu đúng chỗ).
  const moduleDir = moduleId && (knownModules(root).find((n) => n.toLowerCase() === moduleId.toLowerCase()) || moduleId)

  const missing = []
  const seen = new Set()
  for (const it of intents) {
    for (const doc of requiresForIntent(it.id)) {
      if (seen.has(doc)) continue
      seen.add(doc)
      const pattern = DOC_PATHS[doc]
      if (docScope(doc) === "module") {
        // Không biết module nào → im lặng, không đoán bừa (QĐ-13).
        if (!moduleId) continue
        if (!hasModuleDoc(root, pattern, moduleDir)) {
          missing.push(`${docLabel(doc)} — module ${moduleId} (${pattern.replace("{module}", moduleDir)})`)
        }
      } else if (!hasProjectDoc(root, pattern)) {
        missing.push(`${docLabel(doc)} — ${pattern}`)
      }
    }
  }

  if (!missing.length) return { action: "allow" }
  return { action: level, message: buildMessage(level, missing, moduleId) }
}
