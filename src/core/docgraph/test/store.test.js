import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"

import {
  open, close, dbPath, transaction, savepoint, clearAll,
  upsertArtifact, getArtifact, deleteArtifactsByFile,
  upsertLink, deleteLinksByFile,
  upsertFile, getFileHash, deleteFile, listFiles,
  upsertWorkflow, getWorkflow, deleteWorkflow,
  upsertStep, getSteps, deleteStepsByWorkflow,
  upsertImpact, getImpacts, deleteImpactsByWorkflow,
} from "../lib/store.js"

function tmp() { return mkdtempSync(join(tmpdir(), "dg-store-")) }

// ── DB lifecycle ─────────────────────────────────────────────────────────────

test("open tạo DB mới, schema 10 bảng + meta version", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    const tables = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
    ).all().map(r => r.name)
    assert.deepEqual(tables, [
      "artifact", "declaration", "doc_index", "doc_section", "file", "link", "meta",
      "workflow", "workflow_impact", "workflow_step",
    ])
    const ver = db.prepare("SELECT value FROM meta WHERE key='schema_version'").get()
    assert.equal(ver.value, "1")
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

test("open mở DB cũ mà không lỗi", () => {
  const root = tmp()
  let db1, db2
  try {
    db1 = open(root)
    upsertArtifact(db1, { id: "X-FR-001", type: "fr" })
    close(db1)
    db2 = open(root)
    assert.ok(getArtifact(db2, "X-FR-001"))
  } finally {
    close(db2)
    rmSync(root, { recursive: true, force: true })
  }
})

test("dbPath trả memory/docgraph.db", () => {
  assert.ok(dbPath("/project").endsWith(join("memory", "docgraph.db")))
})

// ── Artifact CRUD ────────────────────────────────────────────────────────────

test("upsertArtifact insert + get", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    upsertArtifact(db, {
      id: "TEN-FR-001", type: "fr", module: "TEN", feature: "tenant-crud",
      title: "Create tenant", status: "draft", version: "1.0.0",
      file_path: "docs/tenant/tenant-crud/fr.md", start_line: 10,
    })
    const a = getArtifact(db, "TEN-FR-001")
    assert.equal(a.id, "TEN-FR-001")
    assert.equal(a.type, "fr")
    assert.equal(a.module, "TEN")
    assert.equal(a.feature, "tenant-crud")
    assert.equal(a.title, "Create tenant")
    assert.equal(a.version, "1.0.0")
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

test("upsertArtifact update on conflict", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    upsertArtifact(db, { id: "TEN-FR-001", type: "fr", title: "v1" })
    upsertArtifact(db, { id: "TEN-FR-001", type: "fr", title: "v2" })
    assert.equal(getArtifact(db, "TEN-FR-001").title, "v2")
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

test("getArtifact trả null khi không tìm thấy", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    assert.equal(getArtifact(db, "NOPE"), null)
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

test("deleteArtifactsByFile xoá đúng file, cascade xoá link", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    upsertArtifact(db, { id: "A", type: "fr", file_path: "a.md" })
    upsertArtifact(db, { id: "B", type: "ac", file_path: "a.md" })
    upsertArtifact(db, { id: "C", type: "fr", file_path: "b.md" })
    upsertLink(db, { from_id: "A", to_id: "B", rel: "satisfies" })
    deleteArtifactsByFile(db, "a.md")
    assert.equal(getArtifact(db, "A"), null)
    assert.equal(getArtifact(db, "B"), null)
    assert.ok(getArtifact(db, "C"))
    // link cascade deleted
    const links = db.prepare("SELECT * FROM link").all()
    assert.equal(links.length, 0)
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Link CRUD ────────────────────────────────────────────────────────────────

test("upsertLink insert + upsert on conflict", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    upsertArtifact(db, { id: "A", type: "fr" })
    upsertArtifact(db, { id: "B", type: "ac" })
    upsertLink(db, { from_id: "A", to_id: "B", rel: "satisfies", provenance: "cofile", confidence: 0.8 })
    const link = db.prepare("SELECT * FROM link WHERE from_id='A'").get()
    assert.equal(link.rel, "satisfies")
    assert.equal(link.provenance, "cofile")
    assert.equal(link.confidence, 0.8)
    // upsert updates provenance
    upsertLink(db, { from_id: "A", to_id: "B", rel: "satisfies", provenance: "explicit", confidence: 1.0 })
    const updated = db.prepare("SELECT * FROM link WHERE from_id='A'").get()
    assert.equal(updated.provenance, "explicit")
    assert.equal(updated.confidence, 1.0)
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

test("deleteLinksByFile xoá link từ artifact thuộc file", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    upsertArtifact(db, { id: "A", type: "fr", file_path: "a.md" })
    upsertArtifact(db, { id: "B", type: "ac", file_path: "b.md" })
    upsertLink(db, { from_id: "A", to_id: "B", rel: "satisfies" })
    deleteLinksByFile(db, "a.md")
    assert.equal(db.prepare("SELECT COUNT(*) as n FROM link").get().n, 0)
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

// ── File tracking ────────────────────────────────────────────────────────────

test("upsertFile + getFileHash + listFiles", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    upsertFile(db, { path: "docs/a.md", module: "TEN", hash: "abc123", artifact_count: 3 })
    assert.equal(getFileHash(db, "docs/a.md"), "abc123")
    assert.equal(getFileHash(db, "nope"), null)
    const files = listFiles(db)
    assert.equal(files.length, 1)
    assert.equal(files[0].artifact_count, 3)
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

test("deleteFile xoá record", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    upsertFile(db, { path: "a.md", hash: "h", artifact_count: 0 })
    deleteFile(db, "a.md")
    assert.equal(getFileHash(db, "a.md"), null)
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Workflow CRUD ────────────────────────────────────────────────────────────

test("upsertWorkflow + getWorkflow", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    upsertWorkflow(db, {
      id: "WF-001", title: "CRUD tenant", type: "feature",
      status: "in-progress", module: "TEN", feature: "tenant-crud",
      owner: "hoangnh", created_at: "2026-11-20",
    })
    const w = getWorkflow(db, "WF-001")
    assert.equal(w.title, "CRUD tenant")
    assert.equal(w.type, "feature")
    assert.equal(w.status, "in-progress")
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

test("deleteWorkflow cascade xoá steps + impacts", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    upsertWorkflow(db, { id: "WF-001", title: "t", type: "feature" })
    upsertStep(db, { workflow_id: "WF-001", name: "discovery", seq: 1 })
    upsertImpact(db, { workflow_id: "WF-001", artifact_id: "TEN-FR-001" })
    deleteWorkflow(db, "WF-001")
    assert.equal(getSteps(db, "WF-001").length, 0)
    assert.equal(getImpacts(db, "WF-001").length, 0)
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Workflow Step CRUD ───────────────────────────────────────────────────────

test("upsertStep + getSteps ordered by seq", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    upsertWorkflow(db, { id: "WF-001", title: "t", type: "feature" })
    upsertStep(db, { workflow_id: "WF-001", name: "test", seq: 3, status: "pending" })
    upsertStep(db, { workflow_id: "WF-001", name: "discovery", seq: 1, status: "approved", approved_by: "h" })
    upsertStep(db, { workflow_id: "WF-001", name: "plan", seq: 2, status: "skipped", skip_reason: "simple" })
    const steps = getSteps(db, "WF-001")
    assert.equal(steps.length, 3)
    assert.equal(steps[0].name, "discovery")
    assert.equal(steps[0].status, "approved")
    assert.equal(steps[1].name, "plan")
    assert.equal(steps[1].status, "skipped")
    assert.equal(steps[1].skip_reason, "simple")
    assert.equal(steps[2].name, "test")
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Workflow Impact CRUD ─────────────────────────────────────────────────────

test("upsertImpact + getImpacts", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    upsertWorkflow(db, { id: "WF-001", title: "t", type: "feature" })
    upsertImpact(db, { workflow_id: "WF-001", artifact_id: "TEN-FR-001", action: "create" })
    upsertImpact(db, { workflow_id: "WF-001", artifact_id: "TEN-AC-001", action: "update" })
    const impacts = getImpacts(db, "WF-001")
    assert.equal(impacts.length, 2)
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Transaction ──────────────────────────────────────────────────────────────

test("transaction commit on success", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    transaction(db, () => {
      upsertArtifact(db, { id: "A", type: "fr" })
      upsertArtifact(db, { id: "B", type: "ac" })
    })
    assert.ok(getArtifact(db, "A"))
    assert.ok(getArtifact(db, "B"))
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

test("transaction rollback on error", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    assert.throws(() => {
      transaction(db, () => {
        upsertArtifact(db, { id: "A", type: "fr" })
        throw new Error("boom")
      })
    }, /boom/)
    assert.equal(getArtifact(db, "A"), null)
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

// ── clearAll ─────────────────────────────────────────────────────────────────

test("clearAll xoá toàn bộ data, giữ schema", () => {
  const root = tmp()
  let db
  try {
    db = open(root)
    upsertArtifact(db, { id: "A", type: "fr" })
    upsertFile(db, { path: "a.md", hash: "h", artifact_count: 1 })
    upsertWorkflow(db, { id: "WF-001", title: "t", type: "feature" })
    clearAll(db)
    assert.equal(getArtifact(db, "A"), null)
    assert.equal(getFileHash(db, "a.md"), null)
    assert.equal(getWorkflow(db, "WF-001"), null)
    // meta giữ nguyên
    const ver = db.prepare("SELECT value FROM meta WHERE key='schema_version'").get()
    assert.equal(ver.value, "1")
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Savepoint + rebuild nguyên tử (WRK-004 QĐ-5) ─────────────────────────────

test("savepoint — RELEASE giữ việc, ROLLBACK TO cuốn lại, transaction ngoài dùng tiếp được", () => {
  const root = tmp()
  const db = open(root)
  try {
    const n = () => db.prepare("SELECT COUNT(*) c FROM artifact").get().c

    transaction(db, () => {
      savepoint(db, () => { upsertArtifact(db, { id: "A-FR-001", type: "FR" }) })
      assert.equal(n(), 1, "savepoint xong thì bản ghi còn")

      // Một "file hỏng": ghi được một phần rồi ném lỗi → chỉ phần của nó bị cuốn lại.
      assert.throws(() => {
        savepoint(db, () => {
          upsertArtifact(db, { id: "A-FR-002", type: "FR" })
          throw new Error("parse fail")
        })
      }, /parse fail/)
      assert.equal(n(), 1, "chỉ phần việc của savepoint lỗi bị cuốn lại")

      // Transaction ngoài vẫn lành: ghi tiếp được.
      savepoint(db, () => { upsertArtifact(db, { id: "A-FR-003", type: "FR" }) })
      assert.equal(n(), 2)
    })

    assert.equal(n(), 2, "COMMIT giữ đúng hai bản ghi đã RELEASE")
    assert.equal(getArtifact(db, "A-FR-002"), null)
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})

test("rebuild nguyên tử — clearAll + ghi mới trong một transaction, lỗi ⇒ dữ liệu cũ nguyên vẹn", () => {
  const root = tmp()
  const db = open(root)
  try {
    upsertArtifact(db, { id: "A-FR-001", type: "FR", title: "cũ" })

    // Mô phỏng rebuild bị cắt ngang: clearAll đã chạy, vài file đã ghi, rồi tiến trình chết.
    assert.throws(() => {
      transaction(db, () => {
        clearAll(db)
        assert.equal(db.prepare("SELECT COUNT(*) c FROM artifact").get().c, 0)
        savepoint(db, () => { upsertArtifact(db, { id: "A-FR-002", type: "FR", title: "mới" }) })
        throw new Error("bị giết giữa chừng")
      })
    }, /bị giết giữa chừng/)

    const rows = db.prepare("SELECT id, title FROM artifact").all().map(r => ({ ...r }))
    assert.deepEqual(rows, [{ id: "A-FR-001", title: "cũ" }],
      "DB cũ còn nguyên — clearAll bị cuốn lại cùng transaction")
  } finally {
    close(db)
    rmSync(root, { recursive: true, force: true })
  }
})
