/**
 * Doc-Graph — Indexer.
 *
 * Walk assets/links/ + assets/meeting-note/ + docs/ + workflows/, gọi parser, upsert vào SQLite.
 * 3 chế độ: full rebuild, incremental, single-file.
 * Không periodic scan — chỉ chạy khi trigger.
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, relative, sep, basename, extname } from "node:path"

import {
  open, close, transaction, clearAll,
  upsertArtifact, deleteArtifactsByFile,
  upsertLink, deleteLinksByFile,
  upsertFile, getFileHash, deleteFile, listFiles,
  upsertWorkflow, deleteWorkflow,
  upsertStep, deleteStepsByWorkflow,
  upsertImpact, deleteImpactsByWorkflow,
  upsertDocIndex, insertDocSection, deleteDocIndexByFile,
} from "./store.js"

import { parseMarkdown, parseWorkflow, parseDocIndex, DOC_INDEX_FILE } from "./parser.js"

const SKIP_DIR = new Set(["_template", "node_modules", ".git", ".codegraph"])

/**
 * Thư mục được index, theo thứ tự. `assets/` chỉ index sổ link + biên bản họp
 * (phần còn lại là tài nguyên thô); đứng trước `docs/` để ở chế độ incremental
 * artifact `LNK-…` đã có khi cạnh `derived_from` từ `docs/` được ghi.
 */
const INDEXED_DIRS = ["assets/links", "assets/meeting-note", "docs", "workflows"]

// ── Walk ─────────────────────────────────────────────────────────────────────

/**
 * Walk a directory recursively, collecting files.
 * @param {string} dir
 * @param {(name: string) => boolean} fileFilter
 * @param {string[]} out
 * @returns {string[]}
 */
export function walk(dir, fileFilter, out = []) {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch { // cố ý im lặng: thư mục không đọc được (quyền, không tồn tại) → bỏ qua
    return out
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (SKIP_DIR.has(e.name)) continue
      walk(join(dir, e.name), fileFilter, out)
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
 * @returns {string[]}
 */
export function listIndexedFiles(root) {
  const files = []
  for (const dir of collectDirs(root)) files.push(...walk(dir, isMdOrWorkflow))
  return files
}

/**
 * Phân loại + parse 1 file theo luật index — một chỗ duy nhất, indexer và `doc:links` cùng dùng.
 *   workflow.yaml                   → workflow
 *   _index.md có `kind: doc-index`  → doc-index (đầu mục tài liệu, không phải artifact)
 *   file dưới assets/               → markdown, chỉ đọc frontmatter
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
  const frontmatterOnly = relPath.startsWith("assets/")
  return { kind: "markdown", result: parseMarkdown(absPath, relPath, { frontmatterOnly }) }
}

// ── Index one file ───────────────────────────────────────────────────────────

/**
 * Index 1 file: parse → upsert artifacts/links/workflow/doc-index vào DB.
 * @param {object} db
 * @param {string} absPath
 * @param {string} relPath
 * @returns {{ artifacts: number, links: number, type: "markdown"|"workflow"|"doc-index" }}
 */
function indexOneFile(db, absPath, relPath) {
  const parsed = parseIndexedFile(absPath, relPath)
  if (parsed.kind === "workflow") return indexWorkflowFile(db, parsed.result, relPath)
  if (parsed.kind === "doc-index") return indexDocIndexFile(db, parsed.result, relPath)
  return indexMarkdownFile(db, parsed.result, relPath)
}

function indexMarkdownFile(db, result, relPath) {
  // Delete old data for this file
  deleteLinksByFile(db, relPath)
  deleteArtifactsByFile(db, relPath)
  deleteDocIndexByFile(db, relPath)

  // Insert artifacts
  for (const a of result.artifacts) {
    upsertArtifact(db, a)
  }

  // Insert links (only where both endpoints exist — deferred links handled later)
  for (const l of result.links) {
    try {
      upsertLink(db, l)
    } catch { // cố ý im lặng: FK violation — target artifact chưa index; deferred link sẽ bắt ở full rebuild
    }
  }

  // Update file record
  upsertFile(db, {
    path: relPath,
    module: result.artifacts[0]?.module ?? null,
    hash: result.hash,
    artifact_count: result.artifacts.length,
  })

  return { artifacts: result.artifacts.length, links: result.links.length, type: "markdown" }
}

function indexDocIndexFile(db, result, relPath) {
  // File có thể từng là markdown thường → xoá artifact cũ của nó
  deleteLinksByFile(db, relPath)
  deleteArtifactsByFile(db, relPath)
  deleteDocIndexByFile(db, relPath)

  upsertDocIndex(db, result.index)
  for (const s of result.sections) insertDocSection(db, s)

  upsertFile(db, { path: relPath, module: null, hash: result.hash, artifact_count: 0 })

  return { artifacts: 0, links: 0, type: "doc-index" }
}

function indexWorkflowFile(db, result, relPath) {
  if (!result.workflow.id) return { artifacts: 0, links: 0, type: "workflow" }

  // Delete old workflow data
  deleteImpactsByWorkflow(db, result.workflow.id)
  deleteStepsByWorkflow(db, result.workflow.id)
  deleteWorkflow(db, result.workflow.id)

  // Insert workflow + steps + impacts
  upsertWorkflow(db, result.workflow)
  for (const s of result.steps) {
    upsertStep(db, s)
  }
  for (const i of result.impacts) {
    try {
      upsertImpact(db, i)
    } catch { // cố ý im lặng: FK violation — artifact chưa index; deferred ở full rebuild
    }
  }

  // Update file record
  upsertFile(db, {
    path: relPath,
    module: result.workflow.module,
    hash: result.hash,
    artifact_count: 0,
  })

  return { artifacts: 0, links: 0, type: "workflow" }
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Full rebuild: xoá toàn bộ → index lại tất cả.
 * @param {string} root - project root
 * @returns {{ indexed: number, total: number, errors: string[] }}
 */
export function indexRebuild(root) {
  const db = open(root)
  try {
    clearAll(db)
    return indexAll(db, root)
  } finally {
    close(db)
  }
}

/**
 * Incremental: so hash → chỉ index file thay đổi.
 * @param {string} root
 * @returns {{ indexed: number, skipped: number, deleted: number, total: number, errors: string[] }}
 */
export function indexIncremental(root) {
  const db = open(root)
  try {
    const errors = []
    let indexed = 0
    let skipped = 0
    let deleted = 0

    // Collect current files on disk
    const diskFiles = new Set()
    const dirs = collectDirs(root)
    for (const dir of dirs) {
      for (const absPath of walk(dir, isMdOrWorkflow)) {
        const relPath = relative(root, absPath).split(sep).join("/")
        diskFiles.add(relPath)

        const oldHash = getFileHash(db, relPath)
        if (oldHash) {
          // File exists in DB — check hash
          let newHash
          try {
            newHash = hashFile(absPath)
          } catch (e) {
            errors.push(`${relPath}: ${e.message}`)
            continue
          }
          if (oldHash === newHash) {
            skipped++
            continue
          }
        }

        // New or changed file — index it
        try {
          transaction(db, () => { indexOneFile(db, absPath, relPath) })
          indexed++
        } catch (e) {
          errors.push(`${relPath}: ${e.message}`)
        }
      }
    }

    // Delete files in DB but not on disk
    for (const f of listFiles(db)) {
      if (!diskFiles.has(f.path)) {
        transaction(db, () => {
          deleteLinksByFile(db, f.path)
          deleteArtifactsByFile(db, f.path)
          deleteDocIndexByFile(db, f.path)
          deleteFile(db, f.path)
        })
        deleted++
      }
    }

    return { indexed, skipped, deleted, total: diskFiles.size, errors }
  } finally {
    close(db)
  }
}

/**
 * Single-file: index (hoặc xoá) 1 file cụ thể.
 * @param {string} root
 * @param {string} filePath - relative to root
 * @returns {{ indexed: boolean, deleted: boolean, error?: string }}
 */
export function indexSingleFile(root, filePath) {
  const db = open(root)
  try {
    const relPath = filePath.split(sep).join("/")
    const absPath = join(root, relPath)

    if (!existsSync(absPath)) {
      // File deleted — remove from DB
      transaction(db, () => {
        deleteLinksByFile(db, relPath)
        deleteArtifactsByFile(db, relPath)
        deleteDocIndexByFile(db, relPath)
        deleteFile(db, relPath)
      })
      return { indexed: false, deleted: true }
    }

    try {
      transaction(db, () => { indexOneFile(db, absPath, relPath) })
      return { indexed: true, deleted: false }
    } catch (e) {
      return { indexed: false, deleted: false, error: e.message }
    }
  } finally {
    close(db)
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function indexAll(db, root) {
  const errors = []
  let indexed = 0

  const allFiles = listIndexedFiles(root)

  // 2-pass: artifacts first (so FK targets exist), then links.
  /** @type {{relPath:string, links:object[], wfImpacts:object[]}[]} */
  const deferred = []

  // Pass 1: artifacts + workflows (no links)
  for (const absPath of allFiles) {
    const relPath = relative(root, absPath).split(sep).join("/")
    try {
      transaction(db, () => {
        const d = indexOneFileArtifactsOnly(db, absPath, relPath)
        if (d) deferred.push(d)
      })
      indexed++
    } catch (e) {
      errors.push(`${relPath}: ${e.message}`)
    }
  }

  // Pass 2: links + workflow impacts (FK targets now exist)
  for (const d of deferred) {
    for (const l of d.links) {
      try { upsertLink(db, l) } catch { /* cố ý im lặng: FK target chưa tồn tại trong pass 2 */ }
    }
    for (const i of d.wfImpacts) {
      try { upsertImpact(db, i) } catch { /* cố ý im lặng: artifact chưa tồn tại */ }
    }
  }

  return { indexed, total: allFiles.length, errors }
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
  for (const a of result.artifacts) upsertArtifact(db, a)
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

import { createHash } from "node:crypto"

function hashFile(absPath) {
  const content = readFileSync(absPath, "utf8")
  return createHash("sha256").update(content, "utf8").digest("hex")
}

// ── Impact apply ────────────────────────────────────────────────────────────

/**
 * Apply impact analysis results: update frontmatter traces in affected files.
 * @param {string} root
 * @param {Array<{artifactId: string, addTraces: Record<string, string[]>}>} updates
 * @returns {{ updated: string[], errors: string[] }}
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

        // Re-index the file
        const relPath = artifact.file_path
        transaction(db, () => { indexOneFile(db, absPath, relPath) })
        updated.push(u.artifactId)
      } catch (e) {
        errors.push(`${u.artifactId}: ${e.message}`)
      }
    }
  } finally {
    close(db)
  }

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
