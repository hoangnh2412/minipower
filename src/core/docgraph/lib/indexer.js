/**
 * Docgraph — Indexer.
 *
 * Walk assets/links/ + assets/meeting-note/ + docs/ + workflows/, gọi parser, upsert vào SQLite.
 * Một chế độ: index lại toàn bộ (rebuild). Không incremental / single-file: ghi từng file làm mất
 * cạnh liên file (cạnh tới file index sau bị bỏ; index lại file đích thì cạnh trỏ vào nó bị xoá
 * theo) — DB phải không phụ thuộc lịch sử index.
 * Rebuild chạy trong MỘT transaction (WRK-004): hoặc DB mới đủ, hoặc DB cũ nguyên vẹn — không có
 * trạng thái dở dang. Vì vậy không cần cờ "đang index" và không cần ghi ra file tạm rồi đổi tên.
 * Không periodic scan — chỉ chạy khi trigger.
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, relative, sep, basename, extname } from "node:path"

import {
  open, close, transaction, savepoint, clearAll,
  upsertArtifact, deleteArtifactsByFile,
  upsertLink, deleteLinksByFile,
  upsertFile,
  upsertWorkflow, deleteWorkflow,
  upsertStep, deleteStepsByWorkflow,
  upsertImpact, deleteImpactsByWorkflow,
  upsertDocIndex, insertDocSection, deleteDocIndexByFile,
  insertDeclaration, deleteDeclarationsByFile,
  setMeta, META_INDEX_SKIPPED,
} from "./store.js"

import { parseMarkdown, parseWorkflow, parseDocIndex, DOC_INDEX_FILE } from "./parser.js"

const SKIP_DIR = new Set(["_template", "node_modules", ".git", ".codegraph"])

/**
 * Thư mục được index. `assets/` chỉ index sổ link + biên bản họp (phần còn lại là tài nguyên thô).
 * Thứ tự không quyết cạnh: rebuild ghi mọi artifact (pass 1) trước mọi cạnh (pass 2).
 */
const INDEXED_DIRS = ["assets/links", "assets/meeting-note", "docs", "workflows"]

// ── Walk ─────────────────────────────────────────────────────────────────────

/**
 * Walk a directory recursively, collecting files.
 * Thư mục không đọc được KHÔNG bị nuốt (WRK-004 QĐ-8): đẩy vào `skipped` để tới được
 * `stats().skipped`. Nếu nuốt, cả một cây con biến mất khỏi index mà số liệu vẫn trông hoàn hảo.
 * ENOENT là ngoại lệ — `collectDirs` đã lọc thư mục không tồn tại, phần còn lại là race vô hại.
 * @param {string} dir
 * @param {(name: string) => boolean} fileFilter
 * @param {string[]} out
 * @param {{file:string, error:string}[]} [skipped]
 * @returns {string[]}
 */
export function walk(dir, fileFilter, out = [], skipped = []) {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch (e) {
    if (e.code !== "ENOENT") skipped.push({ file: dir, error: `không đọc được thư mục: ${e.message}` })
    return out
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (SKIP_DIR.has(e.name)) continue
      walk(join(dir, e.name), fileFilter, out, skipped)
    } else if (e.isFile() && fileFilter(e.name)) {
      out.push(join(dir, e.name))
    }
  }
  return out
}

function isMd(name) { return name.toLowerCase().endsWith(".md") }
function isWorkflowYaml(name) { return name === "workflow.yaml" }
function isMdOrWorkflow(name) { return isMd(name) || isWorkflowYaml(name) }

/**
 * Mọi file thuộc phạm vi index (đường dẫn tuyệt đối).
 * @param {string} root
 * @param {{file:string, error:string}[]} [skipped] - nhận lỗi đọc thư mục, nếu có
 * @returns {string[]}
 */
export function listIndexedFiles(root, skipped = []) {
  const files = []
  for (const dir of collectDirs(root)) files.push(...walk(dir, isMdOrWorkflow, [], skipped))
  return files
}

/**
 * Phân loại + parse 1 file theo luật index — một chỗ duy nhất, indexer và `docgraph:links` cùng dùng.
 *   workflow.yaml                   → workflow
 *   _index.md có `kind: doc-index`  → doc-index (đầu mục tài liệu, không phải artifact)
 *   file dưới assets/               → markdown, chỉ đọc frontmatter
 *   file bước dưới workflows/       → markdown, chỉ đọc frontmatter (sổ làm việc nhắc ID của docs/,
 *                                     vd bảng «TC đỏ» trong `NN-test.md` — không khai lại chúng)
 *   còn lại                         → markdown (frontmatter + regex)
 * @param {string} absPath
 * @param {string} relPath - tương đối gốc dự án, dấu `/`
 * @returns {{ kind: "workflow"|"doc-index"|"markdown", result: object }}
 */
export function parseIndexedFile(absPath, relPath) {
  const name = basename(absPath)
  if (isWorkflowYaml(name)) return { kind: "workflow", result: parseWorkflow(absPath, relPath) }
  if (name === DOC_INDEX_FILE) {
    const docIndex = parseDocIndex(absPath, relPath)
    if (docIndex) return { kind: "doc-index", result: docIndex }
  }
  const frontmatterOnly = relPath.startsWith("assets/") || relPath.startsWith("workflows/")
  return { kind: "markdown", result: parseMarkdown(absPath, relPath, { frontmatterOnly }) }
}

// ── Index one file ─────────────────────────────────────────────────────────────

function indexDocIndexFile(db, result, relPath) {
  // File có thể từng là markdown thường → xoá artifact cũ của nó
  deleteLinksByFile(db, relPath)
  deleteArtifactsByFile(db, relPath)
  deleteDocIndexByFile(db, relPath)
  deleteDeclarationsByFile(db, relPath)

  upsertDocIndex(db, result.index)
  for (const s of result.sections) insertDocSection(db, s)

  upsertFile(db, { path: relPath, module: null, hash: result.hash, artifact_count: 0 })

  return { artifacts: 0, links: 0, type: "doc-index" }
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Full rebuild: xoá toàn bộ → index lại tất cả.
 * @param {string} root - project root
 * @returns {{ indexed: number, total: number, errors: string[], skipped: {file:string, error:string}[] }}
 */
export function indexRebuild(root) {
  const db = open(root)
  try {
    return indexAll(db, root)
  } finally {
    close(db)
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function indexAll(db, root) {
  /** @type {{file:string, error:string}[]} */
  const skipped = []
  let indexed = 0

  // Quét đĩa TRƯỚC khi mở transaction — không giữ khoá ghi trong lúc đi cây thư mục.
  // Thư mục không đọc được đi thẳng vào `skipped`, không bị nuốt như trước.
  const allFiles = listIndexedFiles(root, skipped)

  // 2-pass: artifacts first (so FK targets exist), then links.
  /** @type {{relPath:string, links:object[], wfImpacts:object[]}[]} */
  const deferred = []

  // Một transaction cho cả clearAll + pass 1 + pass 2 (WRK-004 QĐ-5): tiến trình bị giết giữa
  // chừng ⇒ SQLite tự ROLLBACK ⇒ DB cũ còn nguyên, không có trạng thái dở dang để phải đánh dấu.
  // Cũng gom hàng nghìn autocommit (mỗi cái một chuỗi fsync) về đúng một lần COMMIT.
  transaction(db, () => {
    clearAll(db)

    // Pass 1: artifacts + workflows (no links). Savepoint mỗi file để một file hỏng không kéo đổ
    // cả rebuild — giữ đúng hành vi cũ của transaction-theo-file.
    for (const absPath of allFiles) {
      const relPath = relative(root, absPath).split(sep).join("/")
      try {
        let d = null
        savepoint(db, () => { d = indexOneFileArtifactsOnly(db, absPath, relPath) })
        if (d) deferred.push(d) // chỉ ghi nhận sau khi savepoint đã RELEASE
        indexed++
      } catch (e) {
        skipped.push({ file: relPath, error: e.message })
      }
    }

    // Pass 2: links + workflow impacts (FK targets now exist)
    for (const d of deferred) {
      for (const l of d.links) {
        try { upsertLink(db, l) } catch { /* cố ý im lặng: FK target không tồn tại (ID trỏ ra ngoài) */ }
      }
      for (const i of d.wfImpacts) {
        try { upsertImpact(db, i) } catch { /* cố ý im lặng: artifact không tồn tại */ }
      }
    }

    // Danh sách file trượt thuộc về CHÍNH lần rebuild này, ghi trong cùng transaction (QĐ-11):
    // rebuild sau ghi đè, nên file đã sửa tự rụng khỏi danh sách — không phải dọn tay.
    setMeta(db, META_INDEX_SKIPPED, JSON.stringify(skipped))
  })

  return {
    indexed,
    total: allFiles.length,
    // Hợp đồng cũ — checker.js và bin/index.js đọc mảng chuỗi.
    errors: skipped.map(s => `${s.file}: ${s.error}`),
    skipped,
  }
}

/**
 * Index artifacts only (no links). Returns deferred links for pass 2.
 */
function indexOneFileArtifactsOnly(db, absPath, relPath) {
  const parsed = parseIndexedFile(absPath, relPath)

  if (parsed.kind === "doc-index") {
    indexDocIndexFile(db, parsed.result, relPath)
    return null
  }

  if (parsed.kind === "workflow") {
    const result = parsed.result
    if (!result.workflow.id) return null
    deleteImpactsByWorkflow(db, result.workflow.id)
    deleteStepsByWorkflow(db, result.workflow.id)
    deleteWorkflow(db, result.workflow.id)
    upsertWorkflow(db, result.workflow)
    for (const s of result.steps) upsertStep(db, s)
    upsertFile(db, { path: relPath, module: result.workflow.module, hash: result.hash, artifact_count: 0 })
    return { relPath, links: [], wfImpacts: result.impacts }
  }

  const result = parsed.result
  deleteLinksByFile(db, relPath)
  deleteArtifactsByFile(db, relPath)
  deleteDocIndexByFile(db, relPath)
  deleteDeclarationsByFile(db, relPath)
  for (const a of result.artifacts) upsertArtifact(db, a)
  for (const d of result.declarations) insertDeclaration(db, d)
  upsertFile(db, { path: relPath, module: result.artifacts[0]?.module ?? null, hash: result.hash, artifact_count: result.artifacts.length })
  return { relPath, links: result.links, wfImpacts: [] }
}

/**
 * Collect directories to index: INDEXED_DIRS (if they exist).
 * Does NOT index the rest of assets/ (client, survey, archive) or delivery/.
 */
function collectDirs(root) {
  const dirs = []
  for (const rel of INDEXED_DIRS) {
    const abs = join(root, ...rel.split("/"))
    if (existsSync(abs)) dirs.push(abs)
  }
  return dirs
}

// ── Impact apply ────────────────────────────────────────────────────────────

/**
 * Apply impact analysis results: update frontmatter traces in affected files, rồi index lại toàn bộ
 * (cùng luật `docgraph:index` — không index lại từng file).
 * @param {string} root
 * @param {Array<{artifactId: string, addTraces: Record<string, string[]>}>} updates
 * @returns {{ updated: string[], errors: string[] }} lỗi index lại ghi vào `errors` dạng `{file}: {lỗi}`
 */
export function impactApply(root, updates) {
  const updated = []
  const errors = []

  const db = open(root)
  try {
    for (const u of updates) {
      const artifact = db.prepare("SELECT * FROM artifact WHERE id = ?").get(u.artifactId)
      if (!artifact || !artifact.file_path) {
        errors.push(`${u.artifactId}: artifact not found or no file_path`)
        continue
      }

      const absPath = join(root, artifact.file_path)
      try {
        let text = readFileSync(absPath, "utf8")
        text = mergeFrontmatterTraces(text, u.addTraces)
        writeFileSync(absPath, text, "utf8")
        updated.push(u.artifactId)
      } catch (e) {
        errors.push(`${u.artifactId}: ${e.message}`)
      }
    }
  } finally {
    close(db)
  }

  if (updated.length) errors.push(...indexRebuild(root).errors)
  return { updated, errors }
}

/**
 * Merge new traces into existing frontmatter.
 * If file has no frontmatter, return unchanged.
 * If traces key already exists, append (deduplicate).
 */
function mergeFrontmatterTraces(text, addTraces) {
  const lines = text.split(/\r?\n/)

  // Find frontmatter boundaries
  if (lines[0]?.trim() !== "---") {
    // No frontmatter — can't merge, return unchanged
    return text
  }

  let fmEnd = -1
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === "---") { fmEnd = i; break }
  }
  if (fmEnd < 0) return text

  const fmLines = lines.slice(1, fmEnd)
  const bodyLines = lines.slice(fmEnd + 1)

  // Find or create traces section
  let tracesIdx = fmLines.findIndex(l => /^traces:\s*$/.test(l))
  if (tracesIdx < 0) {
    // Add traces: at end of frontmatter
    fmLines.push("traces:")
    tracesIdx = fmLines.length - 1
  }

  // For each trace type to add
  for (const [rel, ids] of Object.entries(addTraces)) {
    // Find existing rel under traces
    let relIdx = -1
    for (let i = tracesIdx + 1; i < fmLines.length; i++) {
      const m = fmLines[i].match(/^  (\w[\w-]*):\s*$/)
      if (m && m[1] === rel) { relIdx = i; break }
      // If we hit a non-indented line, stop
      if (fmLines[i] && !fmLines[i].startsWith("  ")) break
    }

    if (relIdx >= 0) {
      // Find existing items under this rel
      const existing = new Set()
      let insertAt = relIdx + 1
      for (let i = relIdx + 1; i < fmLines.length; i++) {
        const item = fmLines[i].match(/^\s{4}- (.+)$/)
        if (item) {
          existing.add(item[1].trim())
          insertAt = i + 1
        } else break
      }
      // Add new items (deduplicate)
      const newItems = ids.filter(id => !existing.has(id))
      if (newItems.length) {
        const newLines = newItems.map(id => `    - ${id}`)
        fmLines.splice(insertAt, 0, ...newLines)
      }
    } else {
      // Add new rel section after traces:
      const newLines = [`  ${rel}:`, ...ids.map(id => `    - ${id}`)]
      // Find end of traces section
      let insertAt = tracesIdx + 1
      for (let i = tracesIdx + 1; i < fmLines.length; i++) {
        if (fmLines[i].startsWith("  ")) insertAt = i + 1
        else break
      }
      fmLines.splice(insertAt, 0, ...newLines)
    }
  }

  return ["---", ...fmLines, "---", ...bodyLines].join("\n")
}
