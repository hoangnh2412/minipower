import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, unlinkSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"

import { indexRebuild, indexIncremental, indexSingleFile } from "../lib/indexer.js"
import { open, close, getArtifact, getWorkflow, getSteps, getFileHash, listFiles } from "../lib/store.js"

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

test("indexRebuild — skips _template, _legacy, node_modules", () => {
  const root = tmp()
  try {
    write(root, "docs/_template/fr.md", mdWithFm("TPL-FR-001", "FR", "TPL", null))
    write(root, "docs/_legacy/old.md", mdWithFm("LEG-FR-001", "FR", "LEG", null))
    write(root, "docs/node_modules/pkg.md", mdWithFm("PKG-FR-001", "FR", "PKG", null))
    write(root, "docs/real.md", mdWithFm("OK-FR-001", "FR", "OK", null))

    const r = indexRebuild(root)
    assert.equal(r.indexed, 1)

    const db = open(root)
    try {
      assert.equal(getArtifact(db, "TPL-FR-001"), null)
      assert.equal(getArtifact(db, "LEG-FR-001"), null)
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
