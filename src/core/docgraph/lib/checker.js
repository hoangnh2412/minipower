/**
 * Docgraph — Checker (CI gate).
 *
 * `check(root)` index lại toàn bộ dự án rồi kiểm — không đọc DB cũ / rỗng của lần index trước.
 * Giữ nguyên triết lý: không phạt vì tài liệu chưa viết.
 *
 * FAIL — máy chắc chắn đúng: ID khai trùng, file không index được (không kiểm được).
 * WARN — chưa làm, không phải sai: UC thiếu FR, FR thiếu AC, AC thiếu Test.
 */

import { open, close } from "./store.js"
import { indexRebuild } from "./indexer.js"

/**
 * @typedef {{file:string, line:number, via:string}} Location
 * @typedef {{level:"fail"|"warn", code:string, message:string, file?:string, line?:number, locations?:Location[]}} Finding
 */

/**
 * Index lại toàn bộ (rebuild) rồi chạy checks.
 * Rebuild, không incremental: incremental ghi từng file nên mất cạnh liên file (cạnh tới file
 * index sau bị bỏ; sửa file đích thì cạnh trỏ vào nó bị xoá theo) — kết quả cổng phải không
 * phụ thuộc lịch sử DB.
 * @param {string} root - project root
 * @returns {{findings: Finding[], stats: {indexed:number, indexTotal:number, artifacts:number, links:number, files:number, fails:number, warns:number}}}
 */
export function check(root) {
  const index = indexRebuild(root)
  const db = open(root)
  try {
    const r = checkOnDb(db)
    /** @type {Finding[]} */
    const indexFails = index.errors.map(e => ({
      level: "fail", code: "index-error", message: `${e} — file này không được kiểm`,
    }))
    const findings = [...indexFails, ...r.findings]
    const fails = findings.filter(f => f.level === "fail").length
    return {
      findings,
      stats: {
        ...r.stats, indexed: index.indexed, indexTotal: index.total, fails, warns: findings.length - fails,
      },
    }
  } finally {
    close(db)
  }
}

/**
 * Chạy checks trên DB đã index (không tự index).
 * @param {object} db - opened DB
 */
export function checkOnDb(db) {
  /** @type {Finding[]} */
  const findings = []

  const artifactCount = db.prepare("SELECT COUNT(*) as n FROM artifact").get().n
  const linkCount = db.prepare("SELECT COUNT(*) as n FROM link").get().n
  const fileCount = db.prepare("SELECT COUNT(*) as n FROM file").get().n

  // ── FAIL: duplicate-id ──────────────────────────────────────────────────
  findings.push(...duplicateFindings(db))

  // ── WARN: fr-no-ac ──────────────────────────────────────────────────────
  // FR chưa có AC. Chỉ cảnh báo khi AC TỒN TẠI trong corpus.
  // FR có AC = có bất kỳ cạnh nào giữa FR và một artifact loại `ac`, chiều nào cũng được, tên rel nào
  // cũng được — `fr.md` khai FR → AC, `ac.md` khai AC → FR (bảng «Chiều trace» của convention.md).
  const hasAc = db.prepare("SELECT COUNT(*) as n FROM artifact WHERE type='ac'").get().n > 0
  if (hasAc) {
    const rows = db.prepare(
      `SELECT a.id, a.file_path, a.start_line FROM artifact a
       WHERE a.type = 'fr'
         AND NOT EXISTS (
           SELECT 1 FROM link l JOIN artifact b ON b.type = 'ac'
           WHERE (l.from_id = a.id AND l.to_id = b.id) OR (l.to_id = a.id AND l.from_id = b.id)
         )`,
    ).all()
    for (const r of rows) {
      findings.push({
        level: "warn", code: "fr-no-ac",
        message: `${r.id} chưa thấy AC nào nối vào`,
        file: r.file_path, line: r.start_line,
      })
    }
  }

  // ── WARN: uc-no-fr ──────────────────────────────────────────────────────
  // UC chưa có FR. Chỉ cảnh báo khi FR TỒN TẠI trong corpus.
  const hasFr = db.prepare("SELECT COUNT(*) as n FROM artifact WHERE type='fr'").get().n > 0
  if (hasFr) {
    const rows = db.prepare(
      `SELECT a.id, a.file_path, a.start_line FROM artifact a
       WHERE a.type = 'uc'
         AND NOT EXISTS (
           SELECT 1 FROM link l JOIN artifact b ON b.type = 'fr'
           WHERE (l.from_id = a.id AND l.to_id = b.id) OR (l.to_id = a.id AND l.from_id = b.id)
         )`,
    ).all()
    for (const r of rows) {
      findings.push({
        level: "warn", code: "uc-no-fr",
        message: `${r.id} chưa thấy FR nào nối vào`,
        file: r.file_path, line: r.start_line,
      })
    }
  }

  // ── WARN: ac-no-test ────────────────────────────────────────────────────
  const hasTc = db.prepare("SELECT COUNT(*) as n FROM artifact WHERE type='tc'").get().n > 0
  if (hasTc) {
    const rows = db.prepare(
      `SELECT a.id, a.file_path, a.start_line FROM artifact a
       WHERE a.type = 'ac'
         AND NOT EXISTS (
           SELECT 1 FROM link l WHERE l.from_id = a.id AND l.rel = 'tests'
         )
         AND NOT EXISTS (
           SELECT 1 FROM link l WHERE l.to_id = a.id AND l.rel = 'tests'
         )`,
    ).all()
    for (const r of rows) {
      findings.push({
        level: "warn", code: "ac-no-test",
        message: `${r.id} chưa thấy Test nào nối vào`,
        file: r.file_path, line: r.start_line,
      })
    }
  }

  const fails = findings.filter(f => f.level === "fail").length
  return {
    findings,
    stats: { artifacts: artifactCount, links: linkCount, files: fileCount, fails, warns: findings.length - fails },
  }
}

/** `DOC-NN` là mã loại tài liệu (DOC-06 = SRS, sống ở mọi `fr.md`), không phải ID duy nhất — không xét trùng. */
const DOC_TYPE_CODE = /^DOC-\d{2}$/

/**
 * ID khai ở ≥ 2 chỗ (bảng `declaration`: frontmatter `id` · heading · ô đầu bảng) → FAIL nêu đủ chỗ.
 * Khác file → trùng. Cùng file → xem `declarationsInFile`.
 * @param {object} db
 * @returns {Finding[]}
 */
function duplicateFindings(db) {
  const rows = db.prepare(
    "SELECT id, file_path, line, via FROM declaration ORDER BY id, file_path, line",
  ).all()

  /** @type {Map<string, {file_path:string, line:number, via:string}[]>} */
  const byId = new Map()
  for (const r of rows) {
    if (DOC_TYPE_CODE.test(r.id)) continue
    if (!byId.has(r.id)) byId.set(r.id, [])
    byId.get(r.id).push(r)
  }

  /** @type {Finding[]} */
  const findings = []
  for (const [id, sites] of byId) {
    const byFile = new Map()
    for (const s of sites) {
      if (!byFile.has(s.file_path)) byFile.set(s.file_path, [])
      byFile.get(s.file_path).push(s)
    }
    let count = 0
    for (const list of byFile.values()) count += declarationsInFile(list)
    if (count < 2) continue

    findings.push({
      level: "fail", code: "duplicate-id",
      message: byFile.size > 1 ? `${id} khai ở ${byFile.size} file` : `${id} khai ${count} lần trong cùng file`,
      file: sites[0].file_path, line: sites[0].line,
      locations: sites.map(s => ({ file: s.file_path, line: s.line, via: viaLabel(s.via) })),
    })
  }
  return findings
}

/**
 * Số lần khai ID trong MỘT file. Frontmatter `id`, heading tiêu đề, dòng catalog và mục chi tiết
 * `### ID` của cùng một ID là một artifact (khuôn `docs/_template/feature/`); khai lại = hai ô đầu
 * bảng, hoặc hai heading cùng cấp (bản chép).
 * @param {{via:string}[]} sites
 */
function declarationsInFile(sites) {
  const perVia = new Map()
  for (const s of sites) perVia.set(s.via, (perVia.get(s.via) ?? 0) + 1)
  return Math.max(...perVia.values())
}

function viaLabel(via) {
  if (via === "frontmatter") return "frontmatter `id`"
  if (via === "table") return "ô đầu bảng"
  return `heading ${"#".repeat(Number(via.slice(1)))}`
}

/**
 * Format report cho terminal / CI log.
 * @param {{findings: Finding[], stats: object}} result - kết quả `check(root)`
 * @returns {string}
 */
export function formatReport(result) {
  const { findings, stats } = result
  const head = `index ${stats.indexed}/${stats.indexTotal} file · ${stats.artifacts} artifact · ${stats.links} link`
  if (!findings.length) {
    return `[docgraph:check] OK — ${head}, không lỗi.`
  }
  const where = (f) => {
    if (f.locations) return f.locations.map(l => `\n      ${l.file}:${l.line} (${l.via})`).join("")
    return f.file ? `\n      ${f.file}${f.line ? `:${f.line}` : ""}` : ""
  }
  const line = (f) => `  ${f.level === "fail" ? "✖" : "⚠"} [${f.code}] ${f.message}${where(f)}`
  const fails = findings.filter(f => f.level === "fail")
  const warns = findings.filter(f => f.level === "warn")
  const out = [`[docgraph:check] ${head}.`]
  if (fails.length) out.push(`FAIL (${fails.length}):`, ...fails.map(line))
  if (warns.length) out.push(`WARN (${warns.length}):`, ...warns.map(line))
  return out.join("\n")
}
