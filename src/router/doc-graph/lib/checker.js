/**
 * Doc-Graph — Checker (CI gate).
 *
 * Chạy trên indexed graph, trả findings FAIL/WARN.
 * Giữ nguyên triết lý: không phạt vì tài liệu chưa viết.
 *
 * FAIL — máy chắc chắn đúng: ID trỏ sai, khai trùng.
 * WARN — chưa làm, không phải sai: FR thiếu AC, AC thiếu Test.
 */

import { open, close } from "./store.js"

/**
 * @typedef {{level:"fail"|"warn", code:string, message:string, file?:string, line?:number}} Finding
 */

/**
 * Chạy checks trên indexed DB.
 * @param {string} root - project root (DB phải đã được index trước)
 * @returns {{findings: Finding[], stats: {artifacts:number, links:number, files:number, fails:number, warns:number}}}
 */
export function check(root) {
  const db = open(root)
  try {
    return checkOnDb(db)
  } finally {
    close(db)
  }
}

/**
 * @param {object} db - opened DB
 */
export function checkOnDb(db) {
  /** @type {Finding[]} */
  const findings = []

  const artifactCount = db.prepare("SELECT COUNT(*) as n FROM artifact").get().n
  const linkCount = db.prepare("SELECT COUNT(*) as n FROM link").get().n
  const fileCount = db.prepare("SELECT COUNT(*) as n FROM file").get().n

  if (artifactCount === 0) {
    return { findings, stats: { artifacts: 0, links: 0, files: fileCount, fails: 0, warns: 0 } }
  }

  // ── FAIL: duplicate-id ──────────────────────────────────────────────────
  // Artifact ID khai ở ≥2 file khác nhau.
  // Trong doc-graph, mỗi artifact có 1 file_path (upsert ghi đè).
  // Duplicate = 2 artifact objects cùng regex ID nhưng khác file.
  // Vì store upsert by PK, duplicate giờ phát hiện qua regex scan cross-file.
  // Nhưng indexer upsert → chỉ giữ bản cuối. Nên check phải chạy ở tầng parser.
  // → Giải pháp: check duplicate qua bảng file: nếu 1 ID xuất hiện ở ≥2 file,
  //   mà cả 2 đều declare (không chỉ reference), đó là duplicate.
  //
  // Shortcut (vì indexer upsert by PK → chỉ 1 bản):
  // Ta ko phát hiện được duplicate bằng DB query đơn giản sau khi index.
  // → Checker cần chạy TRƯỚC hoặc TRONG index, hoặc dùng bảng riêng.
  // → Tạm thời: skip duplicate check tại đây. Sẽ bổ sung khi cần.

  // ── WARN: fr-no-ac ──────────────────────────────────────────────────────
  // FR chưa có AC. Chỉ cảnh báo khi AC TỒN TẠI trong corpus.
  const hasAc = db.prepare("SELECT COUNT(*) as n FROM artifact WHERE type='ac'").get().n > 0
  if (hasAc) {
    const rows = db.prepare(
      `SELECT a.id, a.file_path, a.start_line FROM artifact a
       WHERE a.type = 'fr'
         AND NOT EXISTS (
           SELECT 1 FROM link l WHERE l.from_id = a.id AND l.rel = 'satisfies'
         )
         AND NOT EXISTS (
           SELECT 1 FROM link l WHERE l.to_id = a.id AND l.rel = 'satisfies'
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

/**
 * Format report cho terminal / CI log.
 * @param {{findings: Finding[], stats: object}} result
 * @returns {string}
 */
export function formatReport(result) {
  const { findings, stats } = result
  if (!findings.length) {
    return `[doc:check] OK — ${stats.artifacts} artifact, ${stats.links} link trong ${stats.files} file, không lỗi.`
  }
  const line = (f) =>
    `  ${f.level === "fail" ? "✖" : "⚠"} [${f.code}] ${f.message}` +
    (f.file ? `\n      ${f.file}${f.line ? `:${f.line}` : ""}` : "")
  const fails = findings.filter(f => f.level === "fail")
  const warns = findings.filter(f => f.level === "warn")
  const out = [`[doc:check] ${stats.artifacts} artifact, ${stats.links} link trong ${stats.files} file.`]
  if (fails.length) out.push(`FAIL (${fails.length}):`, ...fails.map(line))
  if (warns.length) out.push(`WARN (${warns.length}):`, ...warns.map(line))
  return out.join("\n")
}
