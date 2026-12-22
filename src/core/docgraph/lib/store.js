/**
 * Docgraph — SQLite store layer.
 *
 * Open / close DB, apply schema, CRUD cho artifact + link + file + workflow.
 * Yêu cầu Node ≥ 22 (`node:sqlite`).
 */

import { createRequire } from "node:module"
import { existsSync, mkdirSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const require = createRequire(import.meta.url)
const HERE = dirname(fileURLToPath(import.meta.url))
const SCHEMA_PATH = join(HERE, "..", "schema.sql")
const SCHEMA_VERSION = "1"

// ── node:sqlite ──────────────────────────────────────────────────────────────

let _DatabaseSync = null

function getDatabaseSync() {
  if (_DatabaseSync) return _DatabaseSync
  try {
    _DatabaseSync = require("node:sqlite").DatabaseSync
    return _DatabaseSync
  } catch {
    throw new Error("node:sqlite không khả dụng. Yêu cầu Node ≥ 22.")
  }
}

// ── DB lifecycle ─────────────────────────────────────────────────────────────

/** @param {string} root - project root */
export function dbPath(root) {
  return join(root, "memory", "docgraph.db")
}

/** @param {string} root */
export function open(root) {
  const DatabaseSync = getDatabaseSync()
  const dp = dbPath(root)
  mkdirSync(dirname(dp), { recursive: true })
  const db = new DatabaseSync(dp)
  db.exec(readFileSync(SCHEMA_PATH, "utf8"))
  const row = db.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get()
  if (!row) {
    db.prepare("INSERT INTO meta (key, value) VALUES ('schema_version', ?)").run(SCHEMA_VERSION)
  }
  return db
}

/** @param {object|null} db */
export function close(db) {
  if (db && typeof db.close === "function") db.close()
}

// ── Transaction ──────────────────────────────────────────────────────────────

/** @param {object} db @param {() => void} fn */
export function transaction(db, fn) {
  db.exec("BEGIN")
  try {
    fn()
    db.exec("COMMIT")
  } catch (e) {
    db.exec("ROLLBACK")
    throw e
  }
}

/** Tên cố định, không nội suy dữ liệu ngoài vào câu lệnh SQL. */
const SP = "sp_docgraph"

/**
 * Savepoint lồng trong transaction đang mở: lỗi chỉ cuốn lại phần việc của `fn`,
 * transaction bao ngoài vẫn dùng tiếp được. Dùng cho "một file hỏng không kéo đổ cả rebuild".
 * Các savepoint gọi tuần tự, không lồng nhau, nên dùng chung một tên là đủ.
 * @param {object} db @param {() => void} fn
 */
export function savepoint(db, fn) {
  db.exec(`SAVEPOINT ${SP}`)
  try {
    fn()
    db.exec(`RELEASE ${SP}`)
  } catch (e) {
    db.exec(`ROLLBACK TO ${SP}`)
    db.exec(`RELEASE ${SP}`)
    throw e
  }
}

// ── Artifact CRUD ────────────────────────────────────────────────────────────

const UPSERT_ARTIFACT = `INSERT INTO artifact
  (id, type, module, feature, title, status, version, file_path, start_line, hash)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    type=excluded.type, module=excluded.module, feature=excluded.feature,
    title=excluded.title, status=excluded.status, version=excluded.version,
    file_path=excluded.file_path, start_line=excluded.start_line,
    hash=excluded.hash, updated_at=datetime('now')`

export function upsertArtifact(db, a) {
  db.prepare(UPSERT_ARTIFACT).run(
    a.id, a.type, a.module ?? null, a.feature ?? null,
    a.title ?? "", a.status ?? "draft", a.version ?? null,
    a.file_path ?? null, a.start_line ?? null, a.hash ?? null,
  )
}

export function getArtifact(db, id) {
  return db.prepare("SELECT * FROM artifact WHERE id = ?").get(id) ?? null
}

export function deleteArtifactsByFile(db, filePath) {
  db.prepare("DELETE FROM artifact WHERE file_path = ?").run(filePath)
}

// ── Link CRUD ────────────────────────────────────────────────────────────────

const UPSERT_LINK = `INSERT INTO link
  (from_id, to_id, rel, provenance, confidence, file_path, line)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(from_id, to_id, rel) DO UPDATE SET
    provenance=excluded.provenance, confidence=excluded.confidence,
    file_path=excluded.file_path, line=excluded.line`

export function upsertLink(db, l) {
  db.prepare(UPSERT_LINK).run(
    l.from_id, l.to_id, l.rel,
    l.provenance ?? "explicit", l.confidence ?? 1.0,
    l.file_path ?? null, l.line ?? null,
  )
}

export function deleteLinksByFile(db, filePath) {
  db.prepare(
    "DELETE FROM link WHERE from_id IN (SELECT id FROM artifact WHERE file_path = ?)",
  ).run(filePath)
}

// ── Declaration (mọi chỗ khai ID) ────────────────────────────────────────────

export function insertDeclaration(db, d) {
  db.prepare(
    "INSERT INTO declaration (id, file_path, line, via) VALUES (?, ?, ?, ?)",
  ).run(d.id, d.file_path, d.line, d.via)
}

export function deleteDeclarationsByFile(db, filePath) {
  db.prepare("DELETE FROM declaration WHERE file_path = ?").run(filePath)
}

// ── File tracking ────────────────────────────────────────────────────────────

const UPSERT_FILE = `INSERT INTO file (path, module, hash, artifact_count)
  VALUES (?, ?, ?, ?)
  ON CONFLICT(path) DO UPDATE SET
    module=excluded.module, hash=excluded.hash,
    artifact_count=excluded.artifact_count, indexed_at=datetime('now')`

export function upsertFile(db, f) {
  db.prepare(UPSERT_FILE).run(f.path, f.module ?? null, f.hash, f.artifact_count)
}

export function getFileHash(db, path) {
  const row = db.prepare("SELECT hash FROM file WHERE path = ?").get(path)
  return row ? row.hash : null
}

export function deleteFile(db, path) {
  db.prepare("DELETE FROM file WHERE path = ?").run(path)
}

export function listFiles(db) {
  return db.prepare("SELECT * FROM file ORDER BY path").all()
}

// ── Workflow CRUD ────────────────────────────────────────────────────────────

const UPSERT_WORKFLOW = `INSERT INTO workflow
  (id, title, type, status, module, feature, owner, created_at, updated_at, file_path)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    title=excluded.title, type=excluded.type, status=excluded.status,
    module=excluded.module, feature=excluded.feature, owner=excluded.owner,
    updated_at=excluded.updated_at, file_path=excluded.file_path`

export function upsertWorkflow(db, w) {
  db.prepare(UPSERT_WORKFLOW).run(
    w.id, w.title, w.type, w.status ?? "draft",
    w.module ?? null, w.feature ?? null, w.owner ?? null,
    w.created_at ?? null, w.updated_at ?? null, w.file_path ?? null,
  )
}

export function getWorkflow(db, id) {
  return db.prepare("SELECT * FROM workflow WHERE id = ?").get(id) ?? null
}

export function deleteWorkflow(db, id) {
  db.prepare("DELETE FROM workflow WHERE id = ?").run(id)
}

// ── Workflow Step CRUD ───────────────────────────────────────────────────────

const UPSERT_STEP = `INSERT INTO workflow_step
  (workflow_id, name, seq, status, approved_by, approved_at, skip_reason)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(workflow_id, name) DO UPDATE SET
    seq=excluded.seq, status=excluded.status,
    approved_by=excluded.approved_by, approved_at=excluded.approved_at,
    skip_reason=excluded.skip_reason`

export function upsertStep(db, s) {
  db.prepare(UPSERT_STEP).run(
    s.workflow_id, s.name, s.seq, s.status ?? "pending",
    s.approved_by ?? null, s.approved_at ?? null, s.skip_reason ?? null,
  )
}

export function getSteps(db, workflowId) {
  return db.prepare(
    "SELECT * FROM workflow_step WHERE workflow_id = ? ORDER BY seq",
  ).all(workflowId)
}

export function deleteStepsByWorkflow(db, workflowId) {
  db.prepare("DELETE FROM workflow_step WHERE workflow_id = ?").run(workflowId)
}

// ── Workflow Impact CRUD ─────────────────────────────────────────────────────

const UPSERT_IMPACT = `INSERT INTO workflow_impact
  (workflow_id, artifact_id, action)
  VALUES (?, ?, ?)
  ON CONFLICT(workflow_id, artifact_id) DO UPDATE SET action=excluded.action`

export function upsertImpact(db, i) {
  db.prepare(UPSERT_IMPACT).run(i.workflow_id, i.artifact_id, i.action ?? "update")
}

export function getImpacts(db, workflowId) {
  return db.prepare(
    "SELECT * FROM workflow_impact WHERE workflow_id = ?",
  ).all(workflowId)
}

export function deleteImpactsByWorkflow(db, workflowId) {
  db.prepare("DELETE FROM workflow_impact WHERE workflow_id = ?").run(workflowId)
}

// ── Doc index (_index.md) ────────────────────────────────────────────────────

const UPSERT_DOC_INDEX = `INSERT INTO doc_index (doc, title, writer_default, file_path)
  VALUES (?, ?, ?, ?)
  ON CONFLICT(doc) DO UPDATE SET
    title=excluded.title, writer_default=excluded.writer_default, file_path=excluded.file_path`

export function upsertDocIndex(db, d) {
  db.prepare(UPSERT_DOC_INDEX).run(d.doc, d.title ?? "", d.writer_default ?? null, d.file_path)
}

const INSERT_DOC_SECTION = `INSERT INTO doc_section
  (doc, seq, file, title, writer, due, status)
  VALUES (?, ?, ?, ?, ?, ?, ?)`

export function insertDocSection(db, s) {
  db.prepare(INSERT_DOC_SECTION).run(
    s.doc, s.seq, s.file, s.title ?? "", s.writer ?? null, s.due ?? null, s.status ?? null,
  )
}

export function getDocIndex(db, doc) {
  return db.prepare("SELECT * FROM doc_index WHERE doc = ?").get(doc) ?? null
}

export function getDocSections(db, doc) {
  return db.prepare("SELECT * FROM doc_section WHERE doc = ? ORDER BY seq").all(doc)
}

export function deleteDocIndexByFile(db, filePath) {
  db.prepare(
    "DELETE FROM doc_section WHERE doc IN (SELECT doc FROM doc_index WHERE file_path = ?)",
  ).run(filePath)
  db.prepare("DELETE FROM doc_index WHERE file_path = ?").run(filePath)
}

// ── Meta (key/value) ─────────────────────────────────────────────────────────

/** File không index được ở lần rebuild gần nhất, JSON `[{file, error}]` (WRK-004 QĐ-11). */
export const META_INDEX_SKIPPED = "index_skipped"

const UPSERT_META = `INSERT INTO meta (key, value) VALUES (?, ?)
  ON CONFLICT(key) DO UPDATE SET value=excluded.value`

export function setMeta(db, key, value) {
  db.prepare(UPSERT_META).run(key, value)
}

export function getMeta(db, key) {
  const row = db.prepare("SELECT value FROM meta WHERE key = ?").get(key)
  return row ? row.value : null
}

// ── Bulk ─────────────────────────────────────────────────────────────────────

export function clearAll(db) {
  db.exec("DELETE FROM doc_section")
  db.exec("DELETE FROM doc_index")
  db.exec("DELETE FROM workflow_impact")
  db.exec("DELETE FROM workflow_step")
  db.exec("DELETE FROM workflow")
  db.exec("DELETE FROM link")
  db.exec("DELETE FROM artifact")
  db.exec("DELETE FROM declaration")
  db.exec("DELETE FROM file")
}
