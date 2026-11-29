import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"

import { check, formatReport } from "../lib/checker.js"
import { indexRebuild } from "../lib/indexer.js"

function tmp() { return mkdtempSync(join(tmpdir(), "dg-checker-")) }

function write(root, rel, text) {
  const p = join(root, ...rel.split("/"))
  mkdirSync(join(p, ".."), { recursive: true })
  writeFileSync(p, text, "utf8")
}

function fm(id, kind, module, traces) {
  const lines = ["---", `id: ${id}`, `kind: ${kind}`, `module: ${module}`]
  if (traces) {
    lines.push("traces:")
    for (const [rel, targets] of Object.entries(traces)) {
      lines.push(`  ${rel}:`)
      for (const t of targets) lines.push(`    - ${t}`)
    }
  }
  lines.push("---", `# ${id}`, "Content.")
  return lines.join("\n")
}

// ── Golden path ──────────────────────────────────────────────────────────────

test("clean trace: FR→AC→TC = 0 findings", () => {
  const root = tmp()
  try {
    // FR khai satisfies AC, AC khai tests TC — hướng: from_id = khai, to_id = target
    write(root, "docs/t/crud/fr.md", fm("T-FR-001", "FR", "T", { satisfies: ["T-AC-001"] }))
    write(root, "docs/t/crud/ac.md", fm("T-AC-001", "AC", "T", { tests: ["T-TC-001"] }))
    write(root, "docs/t/crud/tc.md", fm("T-TC-001", "TC", "T"))
    indexRebuild(root)
    const r = check(root)
    assert.equal(r.findings.length, 0)
    assert.equal(r.stats.artifacts, 3)
    assert.equal(r.stats.links, 2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── WARN fr-no-ac ────────────────────────────────────────────────────────────

test("WARN fr-no-ac: FR without AC link", () => {
  const root = tmp()
  try {
    write(root, "docs/t/crud/fr.md", fm("T-FR-001", "FR", "T"))
    write(root, "docs/t/crud/ac.md", fm("T-AC-001", "AC", "T")) // AC exists but not linked
    indexRebuild(root)
    const r = check(root)
    const warn = r.findings.find(f => f.code === "fr-no-ac")
    assert.ok(warn, "should have fr-no-ac warning")
    assert.equal(warn.level, "warn")
    assert.match(warn.message, /T-FR-001/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── WARN ac-no-test ──────────────────────────────────────────────────────────

test("WARN ac-no-test: AC without TC link", () => {
  const root = tmp()
  try {
    write(root, "docs/t/crud/ac.md", fm("T-AC-001", "AC", "T"))
    write(root, "docs/t/crud/tc.md", fm("T-TC-001", "TC", "T")) // TC exists but not linked
    indexRebuild(root)
    const r = check(root)
    const warn = r.findings.find(f => f.code === "ac-no-test")
    assert.ok(warn, "should have ac-no-test warning")
    assert.equal(warn.level, "warn")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Không phạt vì chưa viết ─────────────────────────────────────────────────

test("không phạt FR thiếu AC khi chưa có AC nào trong corpus", () => {
  const root = tmp()
  try {
    write(root, "docs/t/crud/fr.md", fm("T-FR-001", "FR", "T"))
    // Không có AC nào trong toàn project
    indexRebuild(root)
    const r = check(root)
    assert.equal(r.findings.length, 0, "should not warn when no AC exists at all")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("không phạt AC thiếu TC khi chưa có TC nào", () => {
  const root = tmp()
  try {
    write(root, "docs/t/crud/ac.md", fm("T-AC-001", "AC", "T"))
    indexRebuild(root)
    const r = check(root)
    assert.equal(r.findings.length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Empty project ────────────────────────────────────────────────────────────

test("empty project — 0 findings", () => {
  const root = tmp()
  try {
    indexRebuild(root)
    const r = check(root)
    assert.equal(r.findings.length, 0)
    assert.equal(r.stats.artifacts, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── formatReport ─────────────────────────────────────────────────────────────

test("formatReport — clean", () => {
  const report = formatReport({
    findings: [],
    stats: { artifacts: 10, links: 8, files: 5, fails: 0, warns: 0 },
  })
  assert.match(report, /OK/)
  assert.match(report, /10 artifact/)
})

test("formatReport — with warnings", () => {
  const report = formatReport({
    findings: [{ level: "warn", code: "fr-no-ac", message: "T-FR-001 chưa thấy AC", file: "a.md", line: 5 }],
    stats: { artifacts: 10, links: 8, files: 5, fails: 0, warns: 1 },
  })
  assert.match(report, /WARN/)
  assert.match(report, /fr-no-ac/)
  assert.match(report, /a\.md:5/)
})

test("formatReport — with fails", () => {
  const report = formatReport({
    findings: [{ level: "fail", code: "duplicate-id", message: "X-FR-001 khai 2 nơi" }],
    stats: { artifacts: 10, links: 8, files: 5, fails: 1, warns: 0 },
  })
  assert.match(report, /FAIL/)
  assert.match(report, /duplicate-id/)
})
