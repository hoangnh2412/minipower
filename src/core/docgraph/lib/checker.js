/**
 * Docgraph — Checker (CI gate).
 *
 * `check(root)` index lại toàn bộ dự án rồi kiểm — không đọc DB cũ / rỗng của lần index trước.
 * Giữ nguyên triết lý: không phạt vì tài liệu chưa viết.
 *
 * Hai luồng kết quả tách rời, vì hai loại luật trả lời hai câu hỏi khác nhau:
 *  - `findings` — **trace**: ID khai trùng, hai workflow cùng `id`, file không index được (FAIL); UC thiếu FR, FR thiếu AC,
 *    AC thiếu Test (WARN). Không có baseline: FAIL ở đây là đỏ ngay.
 *  - `frame` — **khung tài liệu** (C1–C8, #45 · WRK-005 F5/F6): mọi mục đều FAIL, nhưng đi qua
 *    **baseline** (`bin/check.js --baseline`): lệch đang có của dự án nằm trong baseline ⇒ xanh,
 *    lệch MỚI ⇒ đỏ. Tách luồng để công cụ đọc `findings` (MCP `docgraph_check`, test trace) không
 *    đổi nghĩa khi thêm luật khung.
 */

import { existsSync, readFileSync } from "node:fs"
import { join, relative, sep } from "node:path"

import { open, close } from "./store.js"
import { indexRebuild, walk } from "./indexer.js"
import { parseWorkflow } from "./parser.js"
import { RULES, ROLES, stripDiacritics } from "../../hooks/lib/rules.js"
import { matchGlob, ownersOf } from "../../hooks/lib/role-write-guard.js"

/**
 * @typedef {{file:string, line:number, via:string}} Location
 * @typedef {{level:"fail"|"warn", code:string, message:string, file?:string, line?:number, locations?:Location[]}} Finding
 * @typedef {{level:"fail", code:string, message:string, file:string, line?:number, anchor:string}} FrameFinding
 *   `anchor` = mốc ổn định của lệch (số mục, tên heading, chuỗi khớp) — khoá baseline dùng nó chứ
 *   không dùng số dòng, để sửa chữ ở chỗ khác trong file không biến nợ cũ thành "lệch mới".
 */

/**
 * Index lại toàn bộ (rebuild) rồi chạy checks.
 * Rebuild, không incremental: incremental ghi từng file nên mất cạnh liên file (cạnh tới file
 * index sau bị bỏ; sửa file đích thì cạnh trỏ vào nó bị xoá theo) — kết quả cổng phải không
 * phụ thuộc lịch sử DB.
 * @param {string} root - project root
 * @returns {{findings: Finding[], frame: FrameFinding[], stats: {indexed:number, indexTotal:number, artifacts:number, links:number, files:number, fails:number, warns:number, frameFails:number}}}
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
    const findings = [...indexFails, ...duplicateWorkflowFindings(root), ...r.findings, ...brqMissingWarnings(root)]
    const fails = findings.filter(f => f.level === "fail").length
    const frame = frameFindings(root)
    return {
      findings,
      frame,
      stats: {
        ...r.stats, indexed: index.indexed, indexTotal: index.total, fails, warns: findings.length - fails,
        frameFails: frame.length,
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

  // ── WARN: fr-no-uc ──────────────────────────────────────────────────────
  // FR chưa có UC. Chỉ cảnh báo khi UC TỒN TẠI trong corpus.
  const hasUc = db.prepare("SELECT COUNT(*) as n FROM artifact WHERE type='uc'").get().n > 0
  if (hasUc) {
    const rows = db.prepare(
      `SELECT a.id, a.file_path, a.start_line FROM artifact a
       WHERE a.type = 'fr'
         AND NOT EXISTS (
           SELECT 1 FROM link l JOIN artifact b ON b.type = 'uc'
           WHERE (l.from_id = a.id AND l.to_id = b.id) OR (l.to_id = a.id AND l.from_id = b.id)
         )`,
    ).all()
    for (const r of rows) {
      findings.push({
        level: "warn", code: "fr-no-uc",
        message: `${r.id} chưa thấy UC nào nối vào — việc chạy nền cũng phải có use case với actor loại System`,
        file: r.file_path, line: r.start_line,
      })
    }
  }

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
 * FAIL: `duplicate-workflow-id` — hai `workflow.yaml` ở hai folder cùng khai một `id` (#37 F13).
 *
 * KHÔNG đọc được từ DB: `indexer.js` khoá workflow theo `id` (`deleteWorkflow` rồi `upsertWorkflow`),
 * nên file index sau GHI ĐÈ im lặng file trước — trong DB chỉ còn một hàng, cái kia biến mất không
 * dấu vết. Vì vậy luật này đọc thẳng mọi `workflow.yaml` dưới `workflows/` trên đĩa.
 * YAML hỏng → bỏ qua ở đây: `index-error` đã FAIL cho đúng file đó, không báo chồng.
 * @param {string} root gốc dự án
 * @returns {Finding[]}
 */
function duplicateWorkflowFindings(root) {
  const dir = join(root, "workflows")
  if (!existsSync(dir)) return []
  /** @type {Map<string, {file:string, line:number}[]>} id → nơi khai */
  const byId = new Map()
  for (const abs of walk(dir, (n) => n === "workflow.yaml").sort()) {
    const rel = relative(root, abs).split(sep).join("/")
    let id = null
    try { id = parseWorkflow(abs, rel).workflow.id } catch { continue }
    if (!id) continue
    // Đọc lại văn bản chỉ để lấy số dòng khai `id` — parser không trả số dòng của từng khoá.
    const line = readFileSync(abs, "utf8").split(/\r?\n/).findIndex((l) => /^\s*id\s*:/.test(l)) + 1
    if (!byId.has(id)) byId.set(id, [])
    byId.get(id).push({ file: rel, line: line || 1 })
  }

  /** @type {Finding[]} */
  const findings = []
  for (const [id, sites] of byId) {
    if (sites.length < 2) continue
    findings.push({
      level: "fail", code: "duplicate-workflow-id",
      message: `${id} là id của ${sites.length} workflow.yaml — index khoá theo id, file sau ghi đè im lặng file trước`,
      file: sites[0].file, line: sites[0].line,
      locations: sites.map((s) => ({ file: s.file, line: s.line, via: "khoá `id`" })),
    })
  }
  return findings
}

// ════════════════════════════════════════════════════════════════════════════
// Luật khung tài liệu — C1–C8 (#45)
//
// Khuôn khai ở `rules.json → document_frames` (SSOT rules-as-data, WRK-005 F4): đổi khung tài
// liệu = sửa dữ liệu, không sửa code ở đây. Mọi luật mức FAIL + baseline (F6) — WARN đã thất bại
// bốn lần: khuôn `_template/feature/sad.md` tồn tại sẵn mà 4/6 module vẫn tự chế mục.
// ════════════════════════════════════════════════════════════════════════════

const FRAME_COMMON = RULES.document_frames.common
/** @type {({id:string} & Record<string, any>)[]} */
const FRAMES = Object.entries(RULES.document_frames.documents).map(([id, f]) => ({ id, ...f }))

/** So tên mục / heading: bỏ dấu, thường hoá, bỏ dấu nhấn markdown, gộp khoảng trắng. */
const norm = (s) => stripDiacritics(String(s)).toLowerCase().replace(/[`*_]/g, "").replace(/\s+/g, " ").trim()

/** Khung của một file (đường dẫn tương đối gốc dự án); null = file không có khung. */
function frameFor(rel) {
  return FRAMES.find((f) => f.paths.some((p) => matchGlob(p, rel))) || null
}

/**
 * Dòng của file kèm số dòng và cờ `inBody` (ngoài frontmatter) — ngày tháng trong frontmatter là
 * metadata hợp lệ, chỉ thân bài mới bị C4 soi.
 */
function docLines(text) {
  const all = text.split(/\r?\n/)
  let start = 0
  if (all[0]?.trim() === "---") {
    for (let i = 1; i < all.length; i++) {
      if (all[i].trim() === "---") { start = i + 1; break }
    }
  }
  return all.map((t, i) => ({ text: t, line: i + 1, inBody: i >= start }))
}

/**
 * Heading trong thân bài, bỏ khối code (``` / ~~~).
 * `num` = số mục (`8`, `8.1`, `5a`) tách khỏi tiêu đề; `▸ full` của khuôn không tính vào tên.
 * @returns {{level:number, line:number, raw:string, num:string|null, title:string}[]}
 */
function headings(rows) {
  const out = []
  let fence = false
  for (const r of rows) {
    if (!r.inBody) continue
    if (/^\s*(```|~~~)/.test(r.text)) { fence = !fence; continue }
    if (fence) continue
    const h = /^(#{2,6})\s+(.+?)\s*$/.exec(r.text)
    if (!h) continue
    const raw = h[2].replace(/\s*▸\s*full\s*$/i, "").trim()
    const m = /^(\d+(?:\.\d+)?[a-z]?)\s*[.)]?\s+(.*)$/.exec(raw)
    out.push({ level: h[1].length, line: r.line, raw, num: m ? m[1] : null, title: m ? m[2].trim() : raw })
  }
  return out
}

/** Mọi file `.md` dưới `docs/` (đường dẫn tương đối, dấu `/`). `_template/` đã nằm trong SKIP_DIR của walk. */
function docsFiles(root) {
  const dir = join(root, "docs")
  if (!existsSync(dir)) return []
  return walk(dir, (n) => n.toLowerCase().endsWith(".md"))
    .map((p) => relative(root, p).split(sep).join("/"))
    .sort()
}

const mk = (code, file, anchor, message, line) => ({ level: "fail", code, file, anchor, message, ...(line ? { line } : {}) })

/**
 * Chạy C1–C8 trên cây `docs/`.
 * @param {string} root gốc dự án
 * @returns {FrameFinding[]}
 */
export function frameFindings(root) {
  const files = docsFiles(root)
  if (!files.length) return []
  /** @type {FrameFinding[]} */
  const out = []
  /** @type {Map<string,string>} rel → nội dung (một lần đọc / file cho cả 8 luật) */
  const text = new Map()
  const read = (rel) => {
    if (!text.has(rel)) {
      try { text.set(rel, readFileSync(join(root, ...rel.split("/")), "utf8")) } catch { text.set(rel, "") }
    }
    return text.get(rel)
  }

  out.push(...c1MissingFiles(files))
  const indexCache = new Map()
  for (const rel of files) {
    const frame = frameFor(rel)
    out.push(...c5Owner(rel, root, indexCache))
    if (FRAME_COMMON.business_doc_paths.some((p) => matchGlob(p, rel))) out.push(...c8BusinessTech(rel, read(rel)))
    if (!frame) continue
    const rows = docLines(read(rel))
    const hs = headings(rows)
    out.push(...c2Sections(rel, frame, hs))
    out.push(...c3ForbiddenSections(rel, frame, hs))
    out.push(...c4Expiring(rel, rows))
    out.push(...c6ReadmeCopy(rel, frame, hs, files, read))
    out.push(...c7SummaryCells(rel, frame, rows, hs))
  }
  return out
}

/** C1 — module đã có tài liệu thì phải có đủ `module_required_files` (README.md + sad.md). */
function c1MissingFiles(files) {
  /** @type {Map<string, Set<string>>} module → tên file ngay dưới `docs/{module}/` */
  const mods = new Map()
  for (const rel of files) {
    const seg = rel.split("/")
    if (seg.length < 3 || seg[0] !== "docs" || seg[1].startsWith("_")) continue
    if (!mods.has(seg[1])) mods.set(seg[1], new Set())
    if (seg.length === 3) mods.get(seg[1]).add(seg[2])
  }
  const out = []
  for (const [mod, own] of [...mods].sort()) {
    for (const need of FRAME_COMMON.module_required_files) {
      if ([...own].some((f) => f.toLowerCase() === need.toLowerCase())) continue
      out.push(mk(
        "doc-missing-file", `docs/${mod}/${need}`, need,
        `module \`${mod}\` đã có tài liệu nhưng thiếu \`${need}\` — file bắt buộc của mọi module`,
      ))
    }
  }
  return out
}

/**
 * WARN (#61 mục 9 — không qua baseline, KHÔNG phải luật khung C1–C8): module đã có `brd.md` mà
 * thiếu `brq.md` — khác `module_required_files` (README.md + sad.md, mức FAIL, F6): `brq.md` mới,
 * module cần làm dần nên chỉ nhắc, không chặn. Đi vào `findings` của `check()`, không vào `frame`
 * — `frameFindings()`/`assertShape` chỉ chấp nhận FAIL (F6).
 * @param {string} root gốc dự án
 * @returns {Finding[]}
 */
function brqMissingWarnings(root) {
  const mods = new Map()
  for (const rel of docsFiles(root)) {
    const seg = rel.split("/")
    if (seg.length !== 3 || seg[0] !== "docs" || seg[1].startsWith("_")) continue
    if (!mods.has(seg[1])) mods.set(seg[1], new Set())
    mods.get(seg[1]).add(seg[2])
  }
  const out = []
  for (const [mod, own] of [...mods].sort()) {
    if (!own.has("brd.md") || own.has("brq.md")) continue
    out.push({
      level: "warn", code: "doc-missing-file",
      message: `module \`${mod}\` đã có \`brd.md\` nhưng thiếu \`brq.md\` — danh mục yêu cầu nghiệp vụ module`,
      file: `docs/${mod}/brq.md`,
    })
  }
  return out
}

/** C2 — đủ mục của khuôn, đúng tên mục, đủ tiểu mục cố định. */
function c2Sections(rel, frame, hs) {
  if (!frame.sections) return []
  const byNum = new Map()
  for (const h of hs) if (h.num && !byNum.has(h.num)) byNum.set(h.num, h)
  const out = []
  const want = (s, label) => {
    const h = byNum.get(s.n)
    if (!h) {
      out.push(mk("doc-section-missing", rel, `mục ${s.n}`, `thiếu ${label} ${s.n} «${s.title}» — khuôn ${frame.label}`))
      return
    }
    if (!norm(h.title).includes(norm(s.title))) {
      out.push(mk("doc-section-missing", rel, `mục ${s.n}`, `${label} ${s.n} đang là «${h.title}» — khuôn ${frame.label} là «${s.title}»`, h.line))
    }
  }
  for (const s of frame.sections) {
    want(s, "mục")
    for (const sub of s.subsections || []) want(sub, "tiểu mục")
  }
  return out
}

/** C3 — mục cấm: thông tin có hạn sử dụng không được thành mục của tài liệu sống. */
function c3ForbiddenSections(rel, frame, hs) {
  const pats = frame.forbidden_heading_patterns
  if (!pats) return []
  const out = []
  for (const h of hs) {
    const hit = pats.find((p) => norm(h.raw).includes(norm(p)))
    if (!hit) continue
    out.push(mk(
      "doc-forbidden-section", rel, h.raw,
      `mục «${h.raw}» chứa «${hit}» — tài liệu mô tả hệ thống ĐANG là gì, không mô tả đường đi tới đó (kế hoạch → \`_shared/changes/\` hoặc workflow; việc còn mở → \`memory/open-questions.md\`)`,
      h.line,
    ))
  }
  return out
}

/** C4 — thông tin có hạn sử dụng trong thân bài (mở rộng C1–C4 của shared-conventions § Viết code). */
function c4Expiring(rel, rows) {
  const out = []
  const seen = new Set()
  const add = (anchor, why, line) => {
    if (seen.has(anchor)) return
    seen.add(anchor)
    out.push(mk("doc-expiring-info", rel, anchor, `${why} — hôm nay đúng, vài tháng sau sai mà không gì báo`, line))
  }
  let fence = false
  let allowed = false
  for (const r of rows) {
    if (!r.inBody) continue
    if (/^\s*(```|~~~)/.test(r.text)) { fence = !fence; continue }
    if (fence) continue
    const h = /^#{2,6}\s+(.+?)\s*$/.exec(r.text)
    if (h) {
      allowed = FRAME_COMMON.date_allow_sections.some((s) => norm(h[1]).includes(norm(s)))
      continue
    }
    if (allowed) continue
    // Hai nhãn nợ có địa chỉ là ngoại lệ (shared-conventions § Thông tin có hạn sử dụng)
    if (/shortcut:|security-debt:/.test(r.text)) continue
    if (/^\s*[-*+]\s*\[[ xX]\]/.test(r.text)) add("ô đánh dấu tiến độ", "ô đánh dấu tiến độ trong thân tài liệu", r.line)
    const date = /\b\d{4}-\d{2}-\d{2}\b/.exec(r.text)
    if (date) add(date[0], `ngày \`${date[0]}\` trong thân bài (ngày thuộc frontmatter hoặc mục lịch sử thay đổi)`, r.line)
    const n = norm(r.text)
    const phrase = FRAME_COMMON.expiring_patterns.find((p) => n.includes(norm(p)))
    if (phrase) add(phrase, `câu «${phrase}»`, r.line)
  }
  return out
}

/** C5 — mỗi file trong `docs/` thuộc vùng ghi của ĐÚNG một vai (`rules.json → roles[].writes`). */
function c5Owner(rel, root, cache) {
  const owners = ownersOf(rel, root, ROLES, cache)
  if (owners.length === 1) return []
  if (!owners.length) {
    return [mk("doc-no-owner", rel, "", "không vai nào được ghi file này — đường dẫn ngoài khuôn, hoặc mục chưa khai trong `_index.md`")]
  }
  return [mk("doc-no-owner", rel, "", `${owners.length} vai cùng được ghi file này (${owners.join(", ")}) — chủ sở hữu phải là một`)]
}

/** C6 — README không chép nội dung: heading trùng heading của tài liệu khác cùng module. */
function c6ReadmeCopy(rel, frame, hs, files, read) {
  const others = frame.no_duplicate_headings_with
  if (!others) return []
  const dir = rel.slice(0, rel.lastIndexOf("/"))
  const mine = new Map()
  for (const h of hs) if (h.title) mine.set(norm(h.title), h)
  const out = []
  const seen = new Set()
  for (const other of files) {
    if (other === rel || !other.startsWith(`${dir}/`)) continue
    if (!others.some((n) => other.toLowerCase().endsWith(`/${n.toLowerCase()}`))) continue
    for (const h of headings(docLines(read(other)))) {
      const key = norm(h.title)
      const hit = mine.get(key)
      if (!hit || seen.has(key)) continue
      seen.add(key)
      out.push(mk(
        "doc-readme-copy", rel, hit.raw,
        `mục «${hit.raw}» trùng heading của \`${other}\` — README trỏ tài liệu đó, không chép nội dung`,
        hit.line,
      ))
    }
  }
  return out
}

/** C7 — mục "(tham chiếu)" chỉ tóm tắt: ô bảng dài quá ngưỡng là chép chi tiết sang chỗ thứ hai. */
function c7SummaryCells(rel, frame, rows, hs) {
  const spec = frame.summary_sections
  if (!spec) return []
  const out = []
  for (const [n, rawMax] of Object.entries(spec)) {
    const max = Number(rawMax) || FRAME_COMMON.summary_cell_max
    const start = hs.find((h) => h.num === n)
    if (!start) continue
    const end = hs.find((h) => h.line > start.line && h.level <= start.level)
    for (const r of rows) {
      if (r.line <= start.line || (end && r.line >= end.line)) continue
      const line = r.text.trim()
      if (!line.startsWith("|") || /^\|[\s:|-]+\|?$/.test(line)) continue
      const cells = line.replace(/^\||\|$/g, "").split("|").map((c) => c.trim())
      const long = cells.find((c) => c.length > max)
      if (!long) continue
      out.push(mk(
        "doc-summary-too-long", rel, cells[0] || String(r.line),
        `mục ${n} «${start.title}»: ô bảng dài ${long.length} ký tự (> ${max}) — mục tham chiếu chỉ tóm tắt, chi tiết sống một chỗ`,
        r.line,
      ))
    }
  }
  return out
}

/** C8 — tài liệu nghiệp vụ không lẫn kỹ thuật: tên class, đường dẫn API, mã lỗi. */
function c8BusinessTech(rel, body) {
  const rows = docLines(body)
  const out = []
  const seen = new Set()
  for (const p of FRAME_COMMON.tech_patterns) {
    const re = new RegExp(p.re, "g")
    for (const r of rows) {
      if (!r.inBody) continue
      for (const m of r.text.matchAll(re)) {
        if (seen.has(m[0])) continue
        seen.add(m[0])
        out.push(mk(
          "doc-business-tech-mix", rel, m[0],
          `«${m[0]}» là chi tiết kỹ thuật (${p.id}) trong tài liệu nghiệp vụ — mô tả theo use case, không theo hiện thực`,
          r.line,
        ))
      }
    }
  }
  return out
}

// ── Baseline cho luật khung (F6 — cùng khuôn `link-check.baseline.txt`) ─────────

const BASELINE_HEAD = [
  "# Nợ khung tài liệu đã biết — docgraph:check chỉ FAIL khi có lệch NGOÀI danh sách này.",
  "# Cập nhật (sau khi soát diff bằng mắt): docgraph:check -- --update-baseline",
]

/** Khoá baseline của một mục khung — file + code + `anchor` (mốc ổn định, KHÔNG phải số dòng). */
export function baselineKey(f) {
  return `${f.file} → [${f.code}] ${f.anchor ?? ""}`.trimEnd()
}

/** @returns {Set<string>} khoá trong file baseline (bỏ comment `#` và dòng trống). */
export function parseBaseline(textContent) {
  return new Set(
    String(textContent).split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")),
  )
}

/** Nội dung file baseline từ kết quả `check` hiện tại. */
export function toBaseline(result) {
  const uniq = [...new Set((result.frame || []).map(baselineKey))].sort()
  return `${BASELINE_HEAD.join("\n")}\n${uniq.join("\n")}\n`
}

/**
 * So luồng khung với baseline.
 * @returns {{fresh: FrameFinding[], known: FrameFinding[], resolved: string[]}} `fresh` = lệch MỚI
 *   (đỏ) · `known` = nợ đã ghi nhận · `resolved` = khoá trong baseline nay đã lành (nên cập nhật).
 */
export function diffBaseline(result, baselineSet) {
  const frame = result.frame || []
  const current = new Set(frame.map(baselineKey))
  return {
    fresh: frame.filter((f) => !baselineSet.has(baselineKey(f))),
    known: frame.filter((f) => baselineSet.has(baselineKey(f))),
    resolved: [...baselineSet].filter((k) => !current.has(k)),
  }
}

/**
 * Format report cho terminal / CI log.
 * @param {{findings: Finding[], frame?: FrameFinding[], stats: object}} result - kết quả `check(root)`
 * @param {{known?: number}} [opts] - số mục khung đã nằm trong baseline (chỉ để in, không đổi kết luận)
 * @returns {string}
 */
export function formatReport(result, opts = {}) {
  const { findings, stats } = result
  const frame = result.frame || []
  const head = `index ${stats.indexed}/${stats.indexTotal} file · ${stats.artifacts} artifact · ${stats.links} link`
  const known = opts.known ? ` (${opts.known} nợ baseline)` : ""
  if (!findings.length && !frame.length) {
    return `[docgraph:check] OK — ${head}, không lỗi${opts.known ? `; ${opts.known} nợ khung trong baseline` : ""}.`
  }
  const where = (f) => {
    if (f.locations) return f.locations.map(l => `\n      ${l.file}:${l.line} (${l.via})`).join("")
    return f.file ? `\n      ${f.file}${f.line ? `:${f.line}` : ""}` : ""
  }
  const line = (f) => `  ${f.level === "fail" ? "✖" : "⚠"} [${f.code}] ${f.message}${where(f)}`
  const fails = findings.filter(f => f.level === "fail")
  const warns = findings.filter(f => f.level === "warn")
  const out = [`[docgraph:check] ${head}${opts.known ? ` · ${opts.known} nợ khung trong baseline` : ""}.`]
  if (fails.length) out.push(`FAIL (${fails.length}):`, ...fails.map(line))
  if (frame.length) out.push(`KHUNG TÀI LIỆU (${frame.length})${known}:`, ...frame.map(line))
  if (warns.length) out.push(`WARN (${warns.length}):`, ...warns.map(line))
  return out.join("\n")
}
