import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync, unlinkSync } from "node:fs"
import { dirname, join } from "node:path"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"

import { check, formatReport } from "../lib/checker.js"
import { indexRebuild } from "../lib/indexer.js"
import { orphans } from "../lib/traverser.js"

const HERE = dirname(fileURLToPath(import.meta.url))
const CHECK_BIN = join(HERE, "..", "bin", "check.js")
/** Khuôn feature thật của skeleton — test đọc thẳng, không chép. */
const FEATURE_TEMPLATE = join(HERE, "..", "..", "docs-skeleton", "_template", "feature")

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
    // Chiều trace (convention.md): FR khai satisfies AC, TC khai tests AC — from_id = khai, to_id = target
    write(root, "docs/t/crud/fr.md", fm("T-FR-001", "FR", "T", { satisfies: ["T-AC-001"] }))
    write(root, "docs/t/crud/ac.md", fm("T-AC-001", "AC", "T"))
    write(root, "docs/t/crud/tc.md", fm("T-TC-001", "TC", "T", { tests: ["T-AC-001"] }))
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

/** Khuôn `_template/feature/{file}` của skeleton, điền module DEM / feature hello / số 001. */
function fromTemplate(file) {
  return readFileSync(join(FEATURE_TEMPLATE, file), "utf8")
    .replaceAll("{MOD}", "DEM").replaceAll("{feature-slug}", "hello").replaceAll("NNN", "001")
}

test("fr-no-ac: khuôn fr.md + ac.md đúng như skeleton → 0 fr-no-ac", () => {
  const root = tmp()
  try {
    write(root, "docs/dem/hello/fr.md", fromTemplate("fr.md"))
    write(root, "docs/dem/hello/ac.md", fromTemplate("ac.md"))
    const r = check(root)
    assert.equal(r.stats.fails, 0, formatReport(r))
    assert.deepEqual(r.findings.filter(f => f.code === "fr-no-ac"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("fr-no-ac: chỉ một phía khai — FR → AC, hoặc AC → FR — đều đủ; tên rel không quyết", () => {
  const cases = {
    "chỉ ac.md của skeleton khai (AC → FR satisfies)": [fm("DEM-FR-001", "FR", "DEM"), fromTemplate("ac.md")],
    "chỉ fr.md khai (FR → AC satisfies)": [fm("DEM-FR-001", "FR", "DEM", { satisfies: ["DEM-AC-001"] }), fm("DEM-AC-001", "AC", "DEM")],
    "AC khai rel khác (refines cũ)": [fm("DEM-FR-001", "FR", "DEM"), fm("DEM-AC-001", "AC", "DEM", { refines: ["DEM-FR-001"] })],
  }
  for (const [name, [frMd, acMd]] of Object.entries(cases)) {
    const root = tmp()
    try {
      write(root, "docs/dem/hello/fr.md", frMd)
      write(root, "docs/dem/hello/ac.md", acMd)
      const r = check(root)
      assert.deepEqual(r.findings.filter(f => f.code === "fr-no-ac"), [], name)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
})

test("WARN fr-no-ac: FR không có cạnh tới AC nào (chỉ nối UC) dù corpus có AC", () => {
  const root = tmp()
  try {
    write(root, "docs/dem/hello/fr.md", fromTemplate("fr.md"))
    write(root, "docs/dem/hello/ac.md", fromTemplate("ac.md"))
    write(root, "docs/dem/bye/uc.md", fm("DEM-UC-002", "UC", "DEM"))
    write(root, "docs/dem/bye/fr.md", fm("DEM-FR-002", "FR", "DEM", { refines: ["DEM-UC-002"] }))
    const r = check(root)
    assert.deepEqual(r.findings.filter(f => f.code === "fr-no-ac").map(f => f.message), ["DEM-FR-002 chưa thấy AC nào nối vào"])
    assert.equal(r.stats.fails, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── WARN uc-no-fr ────────────────────────────────────────────────────────────

test("WARN uc-no-fr: UC without FR link", () => {
  const root = tmp()
  try {
    write(root, "docs/t/crud/uc.md", fm("T-UC-001", "UC", "T"))
    write(root, "docs/t/crud/fr.md", fm("T-FR-001", "FR", "T")) // FR exists but not linked to UC
    indexRebuild(root)
    const r = check(root)
    const warn = r.findings.find(f => f.code === "uc-no-fr")
    assert.ok(warn, "should have uc-no-fr warning")
    assert.equal(warn.level, "warn")
    assert.match(warn.message, /T-UC-001/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("uc-no-fr: UC có FR refines tới → không warn", () => {
  const root = tmp()
  try {
    write(root, "docs/t/crud/uc.md", fm("T-UC-001", "UC", "T"))
    write(root, "docs/t/crud/fr.md", fm("T-FR-001", "FR", "T", { refines: ["T-UC-001"] }))
    indexRebuild(root)
    const r = check(root)
    assert.deepEqual(r.findings.filter(f => f.code === "uc-no-fr"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("không phạt UC thiếu FR khi chưa có FR nào trong corpus", () => {
  const root = tmp()
  try {
    write(root, "docs/t/crud/uc.md", fm("T-UC-001", "UC", "T"))
    // Không có FR nào trong toàn project
    indexRebuild(root)
    const r = check(root)
    assert.equal(r.findings.filter(f => f.code === "uc-no-fr").length, 0, "should not warn when no FR exists at all")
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
    stats: { indexed: 5, indexTotal: 5, artifacts: 10, links: 8, files: 5, fails: 0, warns: 0 },
  })
  assert.match(report, /OK/)
  assert.match(report, /10 artifact/)
  assert.match(report, /index 5\/5 file/)
})

test("formatReport — with warnings", () => {
  const report = formatReport({
    findings: [{ level: "warn", code: "fr-no-ac", message: "T-FR-001 chưa thấy AC", file: "a.md", line: 5 }],
    stats: { indexed: 5, indexTotal: 5, artifacts: 10, links: 8, files: 5, fails: 0, warns: 1 },
  })
  assert.match(report, /WARN/)
  assert.match(report, /fr-no-ac/)
  assert.match(report, /a\.md:5/)
})

test("formatReport — with fails", () => {
  const report = formatReport({
    findings: [{ level: "fail", code: "duplicate-id", message: "X-FR-001 khai 2 nơi" }],
    stats: { indexed: 5, indexTotal: 5, artifacts: 10, links: 8, files: 5, fails: 1, warns: 0 },
  })
  assert.match(report, /FAIL/)
  assert.match(report, /duplicate-id/)
})

// ── docgraph:check tự index (không đọc DB cũ / rỗng) ─────────────────────────────

/** Dự án mẫu: FR → AC, tc.md khai 2 TC ở dòng bảng, mỗi dòng nhắc AC (cột `AC` catalog DOC-16). */
function demoProject(root) {
  write(root, "docs/demo/hello/fr.md", fm("DEM-FR-001", "FR", "DEM", { satisfies: ["DEM-AC-001"] }))
  write(root, "docs/demo/hello/ac.md", fm("DEM-AC-001", "AC", "DEM", { satisfies: ["DEM-FR-001"] }))
  write(root, "docs/demo/hello/tc.md", [
    "---", "id: DEM-TC-001", "kind: TC", "module: DEM", "---",
    "# DEM-TC-001 — Bộ test chào",
    "",
    "| TC ID | AC | Mô tả | Kết quả mong muốn | Layer | Path | Priority | Test tự động | Trạng thái |",
    "|-------|----|-------|-------------------|-------|------|----------|--------------|------------|",
    "| DEM-TC-001 | DEM-AC-001 | Chào đúng tên | 200, có tên | BE/API | Happy | Must | `autotest/api/hello.spec.ts#DEM-TC-001` | |",
    "| DEM-TC-002 | DEM-AC-001 | Tên rỗng | 400 | BE/API | Validation | Must | `autotest/api/hello.spec.ts#DEM-TC-002` | |",
  ].join("\n"))
}

test("check — không chạy docgraph:index trước vẫn index rồi kiểm: thấy đủ artifact, in số file đã index", () => {
  const root = tmp()
  try {
    demoProject(root)
    const r = check(root)
    assert.equal(r.stats.indexed, 3)
    assert.equal(r.stats.indexTotal, 3)
    assert.equal(r.stats.artifacts, 4)   // FR · AC · 2 TC
    assert.equal(r.findings.length, 0)
    assert.match(formatReport(r), /^\[docgraph:check\] OK — index 3\/3 file · 4 artifact/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("check — tc.md 2 dòng TC nhắc AC: cạnh tests TC → AC, 0 TC mồ côi, 0 ac-no-test", () => {
  const root = tmp()
  try {
    demoProject(root)
    const r = check(root)
    assert.equal(r.findings.filter(f => f.code === "ac-no-test").length, 0)
    assert.deepEqual(orphans(root).filter(a => a.type === "tc"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("check — kết quả không phụ thuộc lịch sử DB: DB cũ còn bản khai trùng của file đã xoá → không FAIL", () => {
  const root = tmp()
  try {
    demoProject(root)
    write(root, "docs/demo/hello/fr-copy.md", fm("DEM-FR-001", "FR", "DEM"))
    indexRebuild(root)
    unlinkSync(join(root, "docs", "demo", "hello", "fr-copy.md"))

    const r = check(root)
    assert.equal(r.findings.length, 0, formatReport(r))
    assert.equal(r.stats.indexTotal, 3)
    assert.deepEqual(orphans(root).filter(a => a.type === "tc"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── FAIL duplicate-id ────────────────────────────────────────────────────────

test("FAIL duplicate-id: hai file cùng khai ORD-FR-001 — nêu đủ các chỗ", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/tao-don/fr.md", fm("ORD-FR-001", "FR", "ORD"))
    write(root, "docs/ord/srs.md", ["# SRS", "", "## ORD-FR-001 — Tạo đơn (bản khác)", "Mô tả."].join("\n"))
    const r = check(root)
    const fail = r.findings.find(f => f.code === "duplicate-id")
    assert.ok(fail, "phải FAIL khai trùng")
    assert.equal(fail.level, "fail")
    assert.match(fail.message, /ORD-FR-001 khai ở 2 file/)
    const files = fail.locations.map(l => l.file)
    assert.ok(files.includes("docs/ord/tao-don/fr.md"))
    assert.ok(files.includes("docs/ord/srs.md"))
    assert.equal(r.stats.fails, 1)
    const report = formatReport(r)
    assert.match(report, /docs\/ord\/tao-don\/fr\.md:1 \(frontmatter `id`\)/)
    assert.match(report, /docs\/ord\/srs\.md:3 \(heading ##\)/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("không FAIL: khai một lần + nhắc nhiều lần (bảng ở cột sau, câu văn, file khác)", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/tao-don/fr.md", fm("ORD-FR-001", "FR", "ORD"))
    write(root, "docs/ord/tao-don/ac.md", [
      "---", "id: ORD-AC-001", "kind: AC", "module: ORD", "---",
      "# ORD-AC-001 — Tạo đơn hợp lệ",
      "| AC ID | FR ID | Mô tả |",
      "|-------|-------|-------|",
      "| ORD-AC-001 | ORD-FR-001 | Đơn hợp lệ được tạo |",
      "Xem ORD-FR-001 để biết luồng chính.",
    ].join("\n"))
    write(root, "docs/ord/notes.md", ["# Ghi chú", "ORD-FR-001 cần làm rõ trường hạn mức."].join("\n"))
    const r = check(root)
    assert.equal(r.findings.filter(f => f.code === "duplicate-id").length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("cùng file: hai dòng bảng khai cùng TC → FAIL; frontmatter + heading tiêu đề + dòng bảng + mục ### → một lần", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/tao-don/fr.md", [
      "---", "id: ORD-FR-001", "kind: FR", "module: ORD", "---",
      "# ORD-FR-001 — Tạo đơn",
      "| FR ID | Mô tả |",
      "|-------|-------|",
      "| ORD-FR-001 | Hệ thống shall tạo đơn |",
      "| ORD-FR-002 | Hệ thống shall huỷ đơn |",
      "### ORD-FR-001 — Tạo đơn",
      "### ORD-FR-002 — Huỷ đơn",
    ].join("\n"))
    write(root, "docs/ord/tao-don/tc.md", [
      "---", "id: ORD-TC-001", "kind: TC", "module: ORD", "---",
      "# ORD-TC-001 — Bộ test tạo đơn",
      "| ORD-TC-001 | ORD-AC-001 | a |",
      "| ORD-TC-003 | ORD-AC-001 | b |",
      "| ORD-TC-003 | ORD-AC-001 | c — chép dòng, quên đổi số |",
    ].join("\n"))
    const r = check(root)
    const dups = r.findings.filter(f => f.code === "duplicate-id")
    assert.deepEqual(dups.map(f => f.message), ["ORD-TC-003 khai 2 lần trong cùng file"])
    assert.deepEqual(dups[0].locations.map(l => l.line), [8, 9])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("không FAIL: DOC-NN lặp trong heading (mã loại tài liệu, vd business-glossary)", () => {
  const root = tmp()
  try {
    write(root, "docs/_governance/business-glossary.md", [
      "# Business Glossary",
      "## 2. DOC-16 — Trạng thái thực thi TC",
      "## 5. DOC-16 — Cột catalog",
      "## 6. DOC-16 — Layer, Path, Priority",
    ].join("\n"))
    write(root, "docs/_shared/sad/01-tong-quan.md", ["# Tổng quan", "## DOC-16 — xem chiến lược test"].join("\n"))
    const r = check(root)
    assert.equal(r.findings.filter(f => f.code === "duplicate-id").length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("không FAIL: file đã khai kind chỉ khai ID cùng loại — bảng ADR trong sad.md, heading FR trong ac.md là nhắc", () => {
  const root = tmp()
  try {
    write(root, "docs/_shared/adr/ADR-005-postgres.md", fm("ADR-005", "ADR", "ORD"))
    write(root, "docs/ord/tao-don/sad.md", [
      "---", "id: ORD-CMP-001", "kind: CMP", "module: ORD", "---",
      "# ORD-CMP-001 — Thiết kế tạo đơn",
      "## 6. Tóm tắt quyết định kiến trúc",
      "| ADR-005 | Chọn PostgreSQL |",
    ].join("\n"))
    write(root, "docs/ord/tao-don/fr.md", fm("ORD-FR-001", "FR", "ORD"))
    write(root, "docs/ord/tao-don/ac.md", [
      "---", "id: ORD-AC-001", "kind: AC", "module: ORD", "---",
      "# ORD-AC-001 — Tiêu chí tạo đơn",
      "### ORD-FR-001 — Tạo đơn",
      "| ORD-AC-001 | Đơn hợp lệ được tạo |",
    ].join("\n"))
    const r = check(root)
    assert.equal(r.findings.filter(f => f.code === "duplicate-id").length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("không FAIL: file bước workflows/ (bảng «TC đỏ» trong NN-test.md) không khai lại TC của docs/", () => {
  const root = tmp()
  try {
    demoProject(root)
    write(root, "workflows/WF-001-hello/05-test.md", [
      "## TC đỏ",
      "| TC ID | Test | Lỗi | Vai nhận |",
      "|-------|------|-----|----------|",
      "| DEM-TC-002 | autotest/api/hello.spec.ts#DEM-TC-002 | trả 200, mong 400 | backend-developer |",
    ].join("\n"))
    const r = check(root)
    assert.equal(r.findings.length, 0)
    assert.equal(r.stats.artifacts, 4)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── FAIL index-error ─────────────────────────────────────────────────────────

test("FAIL index-error: file không index được thì không được kiểm — không lặng lẽ bỏ qua", () => {
  const root = tmp()
  try {
    demoProject(root)
    write(root, "workflows/WF-009/workflow.yaml", [
      "id: WF-009", "type: feature", "steps:", "  - id: 01-a", "\towner: business-analyst",
    ].join("\n"))
    const r = check(root)
    const fail = r.findings.find(f => f.code === "index-error")
    assert.ok(fail)
    assert.match(fail.message, /^workflows\/WF-009\/workflow\.yaml: YAML không đọc được ở dòng 5/)
    assert.equal(r.stats.indexed, 3)
    assert.equal(r.stats.indexTotal, 4)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── bin/check.js ─────────────────────────────────────────────────────────────

test("bin/check.js — exit 0 khi sạch (tự index); exit 1 khi khai trùng", () => {
  const root = tmp()
  try {
    demoProject(root)
    const ok = spawnSync(process.execPath, [CHECK_BIN, root], { encoding: "utf8" })
    assert.equal(ok.status, 0, ok.stdout + ok.stderr)
    assert.match(ok.stdout, /OK — index 3\/3 file · 4 artifact/)

    write(root, "docs/demo/hello/fr-copy.md", fm("DEM-FR-001", "FR", "DEM"))
    const dup = spawnSync(process.execPath, [CHECK_BIN, root], { encoding: "utf8" })
    assert.equal(dup.status, 1, dup.stdout + dup.stderr)
    assert.match(dup.stdout, /\[duplicate-id\] DEM-FR-001 khai ở 2 file/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
