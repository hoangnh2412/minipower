import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, unlinkSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"

import { indexRebuild, indexIncremental, indexSingleFile } from "../lib/indexer.js"
import {
  open, close, getArtifact, getWorkflow, getSteps, getFileHash, listFiles,
  getDocIndex, getDocSections,
} from "../lib/store.js"

function tmp() { return mkdtempSync(join(tmpdir(), "dg-indexer-")) }

function write(root, rel, text) {
  const p = join(root, ...rel.split("/"))
  mkdirSync(join(p, ".."), { recursive: true })
  writeFileSync(p, text, "utf8")
}

function mdWithFm(id, type, module, feature, traces) {
  const lines = [
    "---",
    `id: ${id}`,
    `kind: ${type}`,
    `module: ${module}`,
  ]
  if (feature) lines.push(`feature: ${feature}`)
  if (traces) {
    lines.push("traces:")
    for (const [rel, targets] of Object.entries(traces)) {
      lines.push(`  ${rel}:`)
      for (const t of targets) lines.push(`    - ${t}`)
    }
  }
  lines.push("---", `# ${id}`, "Content here.")
  return lines.join("\n")
}

// ── Full rebuild ─────────────────────────────────────────────────────────────

test("indexRebuild — indexes docs/ and workflows/", () => {
  const root = tmp()
  try {
    write(root, "docs/tenant/crud/fr.md", mdWithFm("TEN-FR-001", "FR", "TEN", "crud"))
    write(root, "docs/tenant/crud/ac.md", mdWithFm("TEN-AC-001", "AC", "TEN", "crud", {
      satisfies: ["TEN-FR-001"],
    }))
    write(root, "workflows/WF-001/workflow.yaml", [
      "id: WF-001", "title: test", "type: feature", "module: TEN",
      "steps:", "  - name: discovery", "    status: approved",
      "impacts:", "  - TEN-FR-001",
    ].join("\n"))

    const result = indexRebuild(root)
    assert.equal(result.indexed, 3)
    assert.equal(result.errors.length, 0)

    const db = open(root)
    try {
      assert.ok(getArtifact(db, "TEN-FR-001"))
      assert.ok(getArtifact(db, "TEN-AC-001"))
      assert.ok(getWorkflow(db, "WF-001"))
      const steps = getSteps(db, "WF-001")
      assert.equal(steps.length, 1)
      assert.equal(steps[0].status, "approved")
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("indexRebuild — does NOT index assets/ or delivery/", () => {
  const root = tmp()
  try {
    write(root, "assets/client/req.md", mdWithFm("CLI-FR-001", "FR", "CLI", null))
    write(root, "delivery/_standard/output/srs.md", "# SRS\n## TEN-FR-999")
    write(root, "docs/tenant/crud/fr.md", mdWithFm("TEN-FR-001", "FR", "TEN", "crud"))

    const result = indexRebuild(root)
    assert.equal(result.indexed, 1) // only docs/

    const db = open(root)
    try {
      assert.equal(getArtifact(db, "CLI-FR-001"), null)
      assert.ok(getArtifact(db, "TEN-FR-001"))
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("indexRebuild — clears old data", () => {
  const root = tmp()
  try {
    write(root, "docs/a.md", mdWithFm("OLD-FR-001", "FR", "OLD", null))
    indexRebuild(root)

    // Replace file content
    write(root, "docs/a.md", mdWithFm("NEW-FR-001", "FR", "NEW", null))
    indexRebuild(root)

    const db = open(root)
    try {
      assert.equal(getArtifact(db, "OLD-FR-001"), null)
      assert.ok(getArtifact(db, "NEW-FR-001"))
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Incremental ──────────────────────────────────────────────────────────────

test("indexIncremental — first run indexes all", () => {
  const root = tmp()
  try {
    write(root, "docs/a.md", mdWithFm("A-FR-001", "FR", "A", null))
    write(root, "docs/b.md", mdWithFm("B-FR-001", "FR", "B", null))

    const r = indexIncremental(root)
    assert.equal(r.indexed, 2)
    assert.equal(r.skipped, 0)
    assert.equal(r.deleted, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("indexIncremental — unchanged file skipped", () => {
  const root = tmp()
  try {
    write(root, "docs/a.md", mdWithFm("A-FR-001", "FR", "A", null))
    indexIncremental(root) // first run

    const r = indexIncremental(root) // second run — same content
    assert.equal(r.indexed, 0)
    assert.equal(r.skipped, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("indexIncremental — changed file re-indexed", () => {
  const root = tmp()
  try {
    write(root, "docs/a.md", mdWithFm("A-FR-001", "FR", "A", null))
    indexIncremental(root)

    write(root, "docs/a.md", mdWithFm("A-FR-001", "FR", "A", "new-feature"))
    const r = indexIncremental(root)
    assert.equal(r.indexed, 1)
    assert.equal(r.skipped, 0)

    const db = open(root)
    try {
      assert.equal(getArtifact(db, "A-FR-001").feature, "new-feature")
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("indexIncremental — deleted file removed from DB", () => {
  const root = tmp()
  try {
    write(root, "docs/a.md", mdWithFm("A-FR-001", "FR", "A", null))
    write(root, "docs/b.md", mdWithFm("B-FR-001", "FR", "B", null))
    indexIncremental(root)

    unlinkSync(join(root, "docs", "b.md"))
    const r = indexIncremental(root)
    assert.equal(r.deleted, 1)

    const db = open(root)
    try {
      assert.ok(getArtifact(db, "A-FR-001"))
      assert.equal(getArtifact(db, "B-FR-001"), null)
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("indexIncremental — new file added", () => {
  const root = tmp()
  try {
    write(root, "docs/a.md", mdWithFm("A-FR-001", "FR", "A", null))
    indexIncremental(root)

    write(root, "docs/b.md", mdWithFm("B-FR-001", "FR", "B", null))
    const r = indexIncremental(root)
    assert.equal(r.indexed, 1)
    assert.equal(r.skipped, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Single-file ──────────────────────────────────────────────────────────────

test("indexSingleFile — index one file", () => {
  const root = tmp()
  try {
    write(root, "docs/a.md", mdWithFm("A-FR-001", "FR", "A", null))
    const r = indexSingleFile(root, "docs/a.md")
    assert.equal(r.indexed, true)
    assert.equal(r.deleted, false)

    const db = open(root)
    try {
      assert.ok(getArtifact(db, "A-FR-001"))
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("indexSingleFile — file deleted → remove from DB", () => {
  const root = tmp()
  try {
    write(root, "docs/a.md", mdWithFm("A-FR-001", "FR", "A", null))
    indexSingleFile(root, "docs/a.md")

    unlinkSync(join(root, "docs", "a.md"))
    const r = indexSingleFile(root, "docs/a.md")
    assert.equal(r.indexed, false)
    assert.equal(r.deleted, true)

    const db = open(root)
    try {
      assert.equal(getArtifact(db, "A-FR-001"), null)
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("indexRebuild — workflow.yaml hỏng → lỗi ghi rõ file + dòng, không index một nửa", () => {
  const root = tmp()
  try {
    write(root, "workflows/WF-009/workflow.yaml", [
      "id: WF-009", "type: feature", "steps:", "  - id: 01-a", "\towner: business-analyst",
    ].join("\n"))
    const result = indexRebuild(root)
    assert.equal(result.errors.length, 1)
    assert.match(result.errors[0], /^workflows\/WF-009\/workflow\.yaml: YAML không đọc được ở dòng 5/)
    const db = open(root)
    try {
      assert.equal(getWorkflow(db, "WF-009"), null)
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("indexSingleFile — workflow.yaml", () => {
  const root = tmp()
  try {
    write(root, "workflows/WF-001/workflow.yaml", [
      "id: WF-001", "title: test", "type: bugfix", "module: TEN",
    ].join("\n"))
    const r = indexSingleFile(root, "workflows/WF-001/workflow.yaml")
    assert.equal(r.indexed, true)

    const db = open(root)
    try {
      const w = getWorkflow(db, "WF-001")
      assert.equal(w.type, "bugfix")
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Skip directories ─────────────────────────────────────────────────────────

test("indexRebuild — skips _template, node_modules", () => {
  const root = tmp()
  try {
    write(root, "docs/_template/fr.md", mdWithFm("TPL-FR-001", "FR", "TPL", null))
    write(root, "docs/node_modules/pkg.md", mdWithFm("PKG-FR-001", "FR", "PKG", null))
    write(root, "docs/real.md", mdWithFm("OK-FR-001", "FR", "OK", null))

    const r = indexRebuild(root)
    assert.equal(r.indexed, 1)

    const db = open(root)
    try {
      assert.equal(getArtifact(db, "TPL-FR-001"), null)
      assert.ok(getArtifact(db, "OK-FR-001"))
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Edge: no docs/ or workflows/ ────────────────────────────────────────────

test("indexRebuild — empty project (no docs/ no workflows/)", () => {
  const root = tmp()
  try {
    const r = indexRebuild(root)
    assert.equal(r.indexed, 0)
    assert.equal(r.total, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── assets/links + assets/meeting-note ───────────────────────────────────────

const LINK_MD = [
  "---", "id: LNK-012", "kind: link", "title: Quy trình duyệt hồ sơ",
  "url: https://docs.google.com/document/d/abc", "module: HSO",
  "used_by: [HSO-BR-001]", "status: active               # active|outdated|revoked|archived",
  "added_by: business-analyst", "last_checked: 2026-11-28",
  "---", "## Nhật ký thay đổi", "",
].join("\n")

const MEETING_MD = [
  "---", "id: MTG-2026-11-29-01          # MTG-{ngày}-{số thứ tự trong ngày}", "kind: meeting",
  "type: requirement", "chair: business-analyst", "date: 2026-11-29", "status: draft",
  "---", "# Làm rõ duyệt hồ sơ",
  "### 3.1 Làm rõ HSO-BR-001",               // heading nhắc ID artifact khác — không được khai lại
  "| HSO-BR-001 | đổi bước duyệt |", "",
].join("\n")

test("indexRebuild — index assets/links + assets/meeting-note (chỉ frontmatter), không index assets/ khác", () => {
  const root = tmp()
  try {
    write(root, "assets/links/LNK-012-quy-trinh.md", LINK_MD)
    write(root, "assets/links/README.md", "# Sổ link\n## HSO-FR-777 ví dụ\n")
    write(root, "assets/meeting-note/2026-11-29-requirement-duyet-ho-so.md", MEETING_MD)
    write(root, "assets/survey/ket-qua.md", mdWithFm("SUR-FR-001", "FR", "SUR", null))
    write(root, "docs/hso/duyet/br.md", [
      "---", "id: HSO-BR-001", "kind: BR", "module: HSO",
      "traces:", "  derived_from: [LNK-012]", "---", "# HSO-BR-001",
    ].join("\n"))

    const r = indexRebuild(root)
    assert.equal(r.errors.length, 0)

    const db = open(root)
    try {
      const lnk = getArtifact(db, "LNK-012")
      assert.equal(lnk.type, "link")
      assert.equal(lnk.module, "HSO")
      assert.equal(lnk.status, "active")
      assert.equal(lnk.file_path, "assets/links/LNK-012-quy-trinh.md")

      const mtg = getArtifact(db, "MTG-2026-11-29-01")
      assert.equal(mtg.type, "meeting")
      assert.equal(mtg.module, null)

      // Biên bản nhắc HSO-BR-001 ở heading/bảng — artifact vẫn thuộc file docs của nó
      assert.equal(getArtifact(db, "HSO-BR-001").file_path, "docs/hso/duyet/br.md")
      // README sổ link không khai artifact; assets/survey không index
      assert.equal(getArtifact(db, "HSO-FR-777"), null)
      assert.equal(getArtifact(db, "SUR-FR-001"), null)

      const edge = db.prepare("SELECT * FROM link WHERE rel = 'derived_from'").all()
      assert.deepEqual(edge.map(e => [e.from_id, e.to_id]), [["HSO-BR-001", "LNK-012"]])
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("indexIncremental — assets/links index trước docs/: cạnh derived_from có ngay lần đầu", () => {
  const root = tmp()
  try {
    write(root, "assets/links/LNK-012-quy-trinh.md", LINK_MD)
    write(root, "docs/hso/duyet/br.md", [
      "---", "id: HSO-BR-001", "kind: BR", "module: HSO",
      "traces:", "  derived_from: [LNK-012]", "---", "# HSO-BR-001",
    ].join("\n"))
    indexIncremental(root)
    const db = open(root)
    try {
      const n = db.prepare("SELECT COUNT(*) AS n FROM link WHERE rel = 'derived_from'").get().n
      assert.equal(n, 1)
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── _index.md (kind: doc-index) ──────────────────────────────────────────────

const DOC_INDEX_MD = [
  "---", "kind: doc-index", "title: Hướng dẫn sử dụng", "writer_default: business-analyst",
  "sections:",
  "  - file: 01-gioi-thieu.md", "    title: Giới thiệu", "    writer: project-manager",
  "    due: 2026-12-10", "    status: done        # todo | writing | done",
  "  - file: 02-dang-nhap.md", "    title: Đăng nhập", "    status: todo",
  "---", "",
].join("\n")

test("indexRebuild — _index.md lưu vào doc_index/doc_section, không thành artifact", () => {
  const root = tmp()
  try {
    write(root, "docs/_shared/guide/user-guide/_index.md", DOC_INDEX_MD)
    const r = indexRebuild(root)
    assert.equal(r.errors.length, 0)

    const db = open(root)
    try {
      const d = getDocIndex(db, "docs/_shared/guide/user-guide")
      assert.equal(d.title, "Hướng dẫn sử dụng")
      assert.equal(d.writer_default, "business-analyst")
      assert.equal(d.file_path, "docs/_shared/guide/user-guide/_index.md")
      const s = getDocSections(db, d.doc)
      assert.deepEqual(s.map(x => [x.seq, x.file, x.writer, x.due, x.status]), [
        [1, "01-gioi-thieu.md", "project-manager", "2026-12-10", "done"],
        [2, "02-dang-nhap.md", null, null, "todo"],
      ])
      const artifacts = db.prepare("SELECT COUNT(*) AS n FROM artifact").get().n
      assert.equal(artifacts, 0)
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("indexIncremental — sửa / xoá _index.md cập nhật doc_index", () => {
  const root = tmp()
  try {
    const rel = "docs/_shared/guide/user-guide/_index.md"
    write(root, rel, DOC_INDEX_MD)
    indexIncremental(root)

    write(root, rel, DOC_INDEX_MD.replace("    status: todo", "    status: writing"))
    indexIncremental(root)
    let db = open(root)
    try {
      assert.equal(getDocSections(db, "docs/_shared/guide/user-guide")[1].status, "writing")
    } finally {
      close(db)
    }

    unlinkSync(join(root, ...rel.split("/")))
    const r = indexIncremental(root)
    assert.equal(r.deleted, 1)
    db = open(root)
    try {
      assert.equal(getDocIndex(db, "docs/_shared/guide/user-guide"), null)
      assert.equal(getDocSections(db, "docs/_shared/guide/user-guide").length, 0)
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("indexSingleFile — _index.md bỏ kind doc-index → thôi là đầu mục", () => {
  const root = tmp()
  try {
    const rel = "docs/_shared/guide/user-guide/_index.md"
    write(root, rel, DOC_INDEX_MD)
    indexSingleFile(root, rel)
    write(root, rel, "# Ghi chú thường\n")
    indexSingleFile(root, rel)
    const db = open(root)
    try {
      assert.equal(getDocIndex(db, "docs/_shared/guide/user-guide"), null)
    } finally {
      close(db)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
