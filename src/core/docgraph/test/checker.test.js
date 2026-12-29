import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync, unlinkSync } from "node:fs"
import { dirname, join } from "node:path"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"

import {
  check, formatReport, frameFindings, baselineKey, toBaseline, diffBaseline, parseBaseline,
} from "../lib/checker.js"
import { indexRebuild } from "../lib/indexer.js"
import { orphans } from "../lib/traverser.js"
import { RULES, stripDiacritics } from "../../hooks/lib/rules.js"

const HERE = dirname(fileURLToPath(import.meta.url))
const CHECK_BIN = join(HERE, "..", "bin", "check.js")
const CORE = join(HERE, "..", "..")
/** Khung SAD — SSOT `rules.json → document_frames` (WRK-005 F4). */
const SAD_FRAME = RULES.document_frames.documents.sad
/** Khung BRD module — SSOT `rules.json → document_frames` (#61). */
const BRD_MODULE_FRAME = RULES.document_frames.documents["brd-module"]
/** Khuôn feature thật của skeleton — test đọc thẳng, không chép. */
const FEATURE_TEMPLATE = join(HERE, "..", "..", "docs-skeleton", "_template", "feature")
/** Khuôn module thật của skeleton — test đọc thẳng, không chép. */
const MODULE_TEMPLATE = join(HERE, "..", "..", "docs-skeleton", "_template", "module")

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

// ── WARN doc-missing-file (brq.md) — #61 nghiệm thu 4 ────────────────────────

test("WARN doc-missing-file: module có brd.md mà thiếu brq.md → WARN, không FAIL", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", frameSad())
    write(root, "docs/ord/brd.md", "# BRD ord")
    const r = check(root)
    const warn = r.findings.find((f) => f.code === "doc-missing-file" && f.file === "docs/ord/brq.md")
    assert.ok(warn, "phải cảnh báo thiếu brq.md khi đã có brd.md")
    assert.equal(warn.level, "warn")
    assert.equal(r.stats.fails, 0, "WARN không được tính vào fails")
    assert.deepEqual(frameFindings(root).filter((f) => f.code === "doc-missing-file" && f.anchor === "brq.md"), [],
      "luật này KHÔNG qua luồng frame (F6 chỉ chấp nhận FAIL)")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("PASS doc-missing-file (brq.md): module có cả brd.md và brq.md → 0 WARN", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", frameSad())
    write(root, "docs/ord/brd.md", "# BRD ord")
    write(root, "docs/ord/brq.md", "# BRQ ord")
    const r = check(root)
    assert.deepEqual(r.findings.filter((f) => f.code === "doc-missing-file"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("PASS doc-missing-file (brq.md): module chưa có brd.md → không cảnh báo brq.md", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", frameSad())
    const r = check(root)
    assert.deepEqual(r.findings.filter((f) => f.code === "doc-missing-file"), [])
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

// ── WARN fr-no-uc ────────────────────────────────────────────────────────────

test("WARN fr-no-uc: FR without UC link", () => {
  const root = tmp()
  try {
    write(root, "docs/t/crud/fr.md", fm("T-FR-001", "FR", "T"))
    write(root, "docs/t/crud/uc.md", fm("T-UC-001", "UC", "T")) // UC exists but not linked
    indexRebuild(root)
    const r = check(root)
    const warn = r.findings.find(f => f.code === "fr-no-uc")
    assert.ok(warn, "should have fr-no-uc warning")
    assert.equal(warn.level, "warn")
    assert.match(warn.message, /T-FR-001/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("fr-no-uc: FR có UC refines tới → không warn", () => {
  const root = tmp()
  try {
    write(root, "docs/t/crud/uc.md", fm("T-UC-001", "UC", "T"))
    write(root, "docs/t/crud/fr.md", fm("T-FR-001", "FR", "T", { refines: ["T-UC-001"] }))
    indexRebuild(root)
    const r = check(root)
    assert.deepEqual(r.findings.filter(f => f.code === "fr-no-uc"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("không phạt FR thiếu UC khi chưa có UC nào trong corpus", () => {
  const root = tmp()
  try {
    write(root, "docs/t/crud/fr.md", fm("T-FR-001", "FR", "T"))
    // Không có UC nào trong toàn project
    indexRebuild(root)
    const r = check(root)
    assert.equal(r.findings.filter(f => f.code === "fr-no-uc").length, 0, "should not warn when no UC exists at all")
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

/**
 * SAD đúng khung 10 mục, sinh THẲNG từ `rules.json` — fixture không chép khung, nên đổi khung ở
 * rules.json là test theo ngay.
 */
function frameSad(extra = []) {
  const out = ["# SAD module demo", ""]
  for (const s of SAD_FRAME.sections) {
    out.push(`## ${s.n}. ${s.title}`, "", "_(điền)_", "")
    for (const sub of s.subsections || []) out.push(`### ${sub.n} ${sub.title}`, "", "_(điền)_", "")
  }
  return [...out, ...extra].join("\n")
}

/**
 * BRD module đúng khung 11 mục, sinh THẲNG từ `rules.json → document_frames.documents["brd-module"]`
 * (#61) — fixture không chép khung, đổi khung ở rules.json là test theo ngay.
 */
function frameBrd(extra = []) {
  const out = ["# BRD module demo", ""]
  for (const s of BRD_MODULE_FRAME.sections) out.push(`## ${s.n}. ${s.title}`, "", "_(điền)_", "")
  return [...out, ...extra].join("\n")
}

/** Dự án mẫu: FR → AC, tc.md khai 2 TC ở dòng bảng, mỗi dòng nhắc AC (cột `AC` catalog DOC-16). */
function demoProject(root) {
  // C1: module có tài liệu phải có README.md + sad.md — dự án mẫu theo đúng khung, 0 lệch khung
  write(root, "docs/demo/README.md", ["# Module demo", "", "## Sổ feature", "", "| Feature | Trạng thái |", "|---|---|", "| hello | đang làm |"].join("\n"))
  write(root, "docs/demo/sad.md", frameSad())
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
    assert.equal(r.stats.indexed, 5)
    assert.equal(r.stats.indexTotal, 5)
    assert.equal(r.stats.artifacts, 4)   // FR · AC · 2 TC (README + sad.md không khai ID)
    assert.equal(r.findings.length, 0)
    assert.deepEqual(r.frame, [], formatReport(r))
    assert.match(formatReport(r), /^\[docgraph:check\] OK — index 5\/5 file · 4 artifact/)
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
    assert.deepEqual(orphans(root).items.filter(a => a.type === "tc"), [])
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
    assert.equal(r.stats.indexTotal, 5)
    assert.deepEqual(orphans(root).items.filter(a => a.type === "tc"), [])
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
    assert.equal(r.stats.indexed, 5)
    assert.equal(r.stats.indexTotal, 6)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── FAIL duplicate-workflow-id (#37 F13) ─────────────────────────────────────

/** `workflow.yaml` tối thiểu đọc được — chỉ cần `id` để thử luật trùng id. */
const wfYaml = (id, title) => [`id: ${id}`, "type: feature", `title: "${title}"`, "status: draft"].join("\n")

test("FAIL duplicate-workflow-id: hai workflow.yaml khác folder cùng id → đúng một finding", () => {
  const root = tmp()
  try {
    demoProject(root)
    write(root, "workflows/WF-202612120930-mot/workflow.yaml", wfYaml("WF-202612120930", "việc một"))
    write(root, "workflows/WF-202612120930-hai/workflow.yaml", wfYaml("WF-202612120930", "việc hai"))
    const r = check(root)
    const dups = r.findings.filter(f => f.code === "duplicate-workflow-id")
    assert.equal(dups.length, 1, JSON.stringify(r.findings))
    assert.equal(dups[0].level, "fail")
    assert.equal(r.stats.fails, 1)
    assert.deepEqual(dups[0].locations.map(l => l.file), [
      "workflows/WF-202612120930-hai/workflow.yaml",
      "workflows/WF-202612120930-mot/workflow.yaml",
    ], "phải nêu CẢ HAI file — một trong hai đã bị ghi đè im lặng trong DB")
    // Bằng chứng vì sao DB không trả lời được: index khoá theo id, chỉ còn một hàng workflow.
    const index = indexRebuild(root)
    assert.equal(index.errors.length, 0, "hai file đều index được — không có cảnh báo nào từ index")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("không FAIL: hai workflow khác id (timestamp UTC khác phút)", () => {
  const root = tmp()
  try {
    demoProject(root)
    write(root, "workflows/WF-202612120930-mot/workflow.yaml", wfYaml("WF-202612120930", "việc một"))
    write(root, "workflows/WF-202612120931-hai/workflow.yaml", wfYaml("WF-202612120931", "việc hai"))
    const r = check(root)
    assert.deepEqual(r.findings.filter(f => f.code === "duplicate-workflow-id"), [])
    assert.equal(r.stats.fails, 0)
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
    assert.match(ok.stdout, /OK — index 5\/5 file · 4 artifact/)

    write(root, "docs/demo/hello/fr-copy.md", fm("DEM-FR-001", "FR", "DEM"))
    const dup = spawnSync(process.execPath, [CHECK_BIN, root], { encoding: "utf8" })
    assert.equal(dup.status, 1, dup.stdout + dup.stderr)
    assert.match(dup.stdout, /\[duplicate-id\] DEM-FR-001 khai ở 2 file/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ════════════════════════════════════════════════════════════════════════════
// Luật khung tài liệu — C1–C8 (#45 · WRK-005 task #14)
// Mỗi luật ≥ 1 ca FAIL + 1 ca PASS. Khung đọc từ `rules.json`, fixture không chép lại khung.
// ════════════════════════════════════════════════════════════════════════════

/** Mục khung của một code, rút gọn thành `file|anchor` để so bằng mắt được. */
const framesOf = (root, code) =>
  frameFindings(root).filter((f) => f.code === code).map((f) => `${f.file}|${f.anchor}`)

/** Mọi mục khung phải là FAIL + có anchor — baseline khoá theo anchor, thiếu anchor là nợ không gọi tên được. */
function assertShape(root) {
  for (const f of frameFindings(root)) {
    assert.equal(f.level, "fail", `${f.code}: luật khung phải FAIL (F6 — không chọn WARN)`)
    assert.equal(typeof f.anchor, "string", `${f.code}: thiếu anchor`)
    assert.ok(f.file, `${f.code}: thiếu file`)
  }
}

// ── C1 — doc-missing-file ───────────────────────────────────────────────────

test("C1 FAIL doc-missing-file: module có tài liệu feature mà thiếu README.md + sad.md", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/tao-don/fr.md", fm("ORD-FR-001", "FR", "ORD"))
    assert.deepEqual(framesOf(root, "doc-missing-file"), [
      "docs/ord/README.md|README.md",
      "docs/ord/sad.md|sad.md",
    ])
    assertShape(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("C1 PASS: module đủ README.md + sad.md → 0 doc-missing-file (`_shared` không phải module)", () => {
  const root = tmp()
  try {
    demoProject(root)
    write(root, "docs/_shared/brd.md", "# BRD")
    assert.deepEqual(framesOf(root, "doc-missing-file"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── C2 — doc-section-missing ────────────────────────────────────────────────

test("C2 FAIL doc-section-missing: SAD 8 mục kiểu cũ — thiếu mục, sai tên mục, thiếu tiểu mục", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", [
      "# SAD ord", "",
      "## 1. Giới thiệu", "## 2. Mục tiêu & Ràng buộc kiến trúc", "## 3. Stakeholder & Mối quan tâm",
      "## 4. Các góc nhìn kiến trúc", "## 5. Mối quan tâm xuyên suốt", "## 6. Tóm tắt quyết định kiến trúc",
      "## 7. Rủi ro & Nợ kỹ thuật", "## 8. Phê duyệt",
    ].join("\n"))
    const got = framesOf(root, "doc-section-missing")
    assert.ok(got.includes("docs/ord/sad.md|mục 9"), got.join("\n"))
    assert.ok(got.includes("docs/ord/sad.md|mục 10"))
    assert.ok(got.includes("docs/ord/sad.md|mục 1"))
    for (const sub of SAD_FRAME.sections.find((s) => s.n === "8").subsections) {
      assert.ok(got.includes(`docs/ord/sad.md|mục ${sub.n}`), `thiếu kiểm tiểu mục ${sub.n}`)
    }
    // 9 mục + 6 tiểu mục: mục 2 cũ («Mục tiêu & Ràng buộc kiến trúc») CHỨA tên khung
    // («Ràng buộc kiến trúc») nên không bị phạt — so tên theo kiểu "chứa", không đòi trùng khít
    assert.equal(got.length, 9 + 6, got.join("\n"))
    assert.ok(!got.includes("docs/ord/sad.md|mục 2"))
    assertShape(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("C2 FAIL: đủ 10 mục nhưng mục 8 thiếu tiểu mục 8.4 (giao dịch & nhất quán)", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", frameSad().split("\n").filter((l) => !l.startsWith("### 8.4")).join("\n"))
    assert.deepEqual(framesOf(root, "doc-section-missing"), ["docs/ord/sad.md|mục 8.4"])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("C2 PASS: SAD đúng khung 10 mục + 6 tiểu mục → 0 doc-section-missing", () => {
  const root = tmp()
  try {
    demoProject(root)
    assert.deepEqual(framesOf(root, "doc-section-missing"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── C2 — brd-module (#61 nghiệm thu 3) ───────────────────────────────────────

test("C2 FAIL doc-section-missing: BRD module thiếu mục (khung 11 mục của rules.json → brd-module)", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", frameSad())
    write(root, "docs/ord/brd.md", [
      "# BRD ord", "",
      "## 1. Mục tiêu nghiệp vụ", "## 2. Phạm vi", "## 3. Hiện trạng (AS-IS) — tóm tắt",
      // thiếu mục 4 trở đi
    ].join("\n"))
    const got = framesOf(root, "doc-section-missing").filter((f) => f.startsWith("docs/ord/brd.md"))
    for (const s of BRD_MODULE_FRAME.sections.slice(3)) {
      assert.ok(got.includes(`docs/ord/brd.md|mục ${s.n}`), `thiếu kiểm mục ${s.n}`)
    }
    assert.equal(got.length, BRD_MODULE_FRAME.sections.length - 3, got.join("\n"))
    assertShape(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("C2 PASS: BRD module đúng khung 11 mục → 0 doc-section-missing", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", frameSad())
    write(root, "docs/ord/brd.md", frameBrd())
    assert.deepEqual(framesOf(root, "doc-section-missing").filter((f) => f.startsWith("docs/ord/brd.md")), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("C7 FAIL doc-summary-too-long: ô bảng mục 7 (BRQ tham chiếu) của BRD module dài quá ngưỡng", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", frameSad())
    const body = ["# BRD module demo", ""]
    for (const s of BRD_MODULE_FRAME.sections) {
      body.push(`## ${s.n}. ${s.title}`, "")
      if (s.n === "7") body.push(`| ORD-BRQ-001 | ${"x".repeat(300)} |`, "")
      else body.push("_(điền)_", "")
    }
    write(root, "docs/ord/brd.md", body.join("\n"))
    assert.ok(
      framesOf(root, "doc-summary-too-long").includes("docs/ord/brd.md|ORD-BRQ-001"),
      "mục 7 phải chỉ tóm tắt — ô dài quá ngưỡng là chép chi tiết sang chỗ thứ hai",
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── C3 — doc-forbidden-section ──────────────────────────────────────────────

test("C3 FAIL doc-forbidden-section: mục kế hoạch chuyển đổi / migration / việc còn mở trong SAD", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", frameSad([
      "## 11. Kế hoạch chuyển đổi", "", "## 12. Migration Plan", "", "## 13. Việc còn mở", "",
    ]))
    assert.deepEqual(framesOf(root, "doc-forbidden-section"), [
      "docs/ord/sad.md|11. Kế hoạch chuyển đổi",
      "docs/ord/sad.md|12. Migration Plan",
      "docs/ord/sad.md|13. Việc còn mở",
    ])
    assertShape(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("C3 PASS: SAD đúng khung → 0 doc-forbidden-section", () => {
  const root = tmp()
  try {
    demoProject(root)
    assert.deepEqual(framesOf(root, "doc-forbidden-section"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── C4 — doc-expiring-info ──────────────────────────────────────────────────

test("C4 FAIL doc-expiring-info: ngày trong thân bài, ô đánh dấu tiến độ, câu 'tạm thời'", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", frameSad([
      "Chốt ngày 2026-12-01.", "- [ ] còn phải làm", "Hiện tạm thời fix cứng trong mã.",
    ]))
    assert.deepEqual(framesOf(root, "doc-expiring-info"), [
      "docs/ord/sad.md|2026-12-01",
      "docs/ord/sad.md|ô đánh dấu tiến độ",
      "docs/ord/sad.md|tạm thời",
    ])
    assertShape(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("C4 PASS: ngày ở frontmatter, ở mục lịch sử thay đổi, dòng có nhãn `shortcut:` → không phạt", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", [
      "---", "id: ORD-CMP-001", "kind: CMP", "module: ORD", "updated: 2026-12-01", "---",
      frameSad([
        "## Lịch sử thay đổi", "", "| 0.2 | 2026-12-01 | SA |", "",
        "## Giới hạn đã biết", "", "shortcut: chỉ một vùng, nâng khi có vùng thứ hai — 2026-12-01",
      ]),
    ].join("\n"))
    assert.deepEqual(framesOf(root, "doc-expiring-info"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── C5 — doc-no-owner ───────────────────────────────────────────────────────

test("C5 FAIL doc-no-owner: file trong docs/ không khớp `writes` của vai nào", () => {
  const root = tmp()
  try {
    demoProject(root)
    write(root, "docs/demo/ghi-chu.md", "# Ghi chú ngoài khuôn")
    write(root, "docs/demo/hello/ghi-chu.md", "# Ghi chú feature ngoài khuôn")
    assert.deepEqual(framesOf(root, "doc-no-owner"), [
      "docs/demo/ghi-chu.md|",
      "docs/demo/hello/ghi-chu.md|",
    ])
    assertShape(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("C5 PASS: mọi file dự án mẫu khớp ĐÚNG một vai (#3 đã khai owner cho 40 đường dẫn)", () => {
  const root = tmp()
  try {
    demoProject(root)
    write(root, "docs/README.md", "# docs")
    write(root, "docs/_governance/docs-convention.md", "# Quy ước")
    write(root, "docs/_shared/brd.md", "# BRD")
    write(root, "docs/demo/db.md", "# DB demo")
    write(root, "docs/demo/api.md", "# API demo")
    write(root, "docs/demo/nfr.md", "# NFR demo")
    assert.deepEqual(framesOf(root, "doc-no-owner"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── C6 — doc-readme-copy ────────────────────────────────────────────────────

test("C6 FAIL doc-readme-copy: heading README trùng heading sad.md cùng module", () => {
  const root = tmp()
  try {
    demoProject(root)
    write(root, "docs/demo/README.md", [
      "# Module demo", "", "## 4. Mô hình dữ liệu", "", "## Sổ feature",
    ].join("\n"))
    assert.deepEqual(framesOf(root, "doc-readme-copy"), ["docs/demo/README.md|4. Mô hình dữ liệu"])
    assertShape(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("C6 PASS: README chỉ có mục riêng của nó → 0 doc-readme-copy", () => {
  const root = tmp()
  try {
    demoProject(root)
    assert.deepEqual(framesOf(root, "doc-readme-copy"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── C7 — doc-summary-too-long ───────────────────────────────────────────────

/** BRD một file (dạng dự án đích đang dùng) — chỉ dựng mục cần cho C7. */
function brdWithRuleCell(cell, extra = []) {
  return [
    "# BRD", "",
    "## 8. Quy tắc nghiệp vụ (tham chiếu)", "",
    "| BR ID | Tóm tắt |", "|---|---|", `| ORD-BR-001 | ${cell} |`, "",
    "## 9. Ràng buộc", "", "_(điền)_", ...extra,
  ].join("\n")
}

test("C7 FAIL doc-summary-too-long: ô bảng mục 8 của BRD dài quá ngưỡng", () => {
  const root = tmp()
  try {
    write(root, "docs/_shared/brd.md", brdWithRuleCell("x".repeat(300)))
    assert.deepEqual(framesOf(root, "doc-summary-too-long"), ["docs/_shared/brd.md|ORD-BR-001"])
    assertShape(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("C7 PASS: ô mục 8 chỉ tóm tắt; ô dài ở mục KHÁC không bị phạt", () => {
  const root = tmp()
  try {
    write(root, "docs/_shared/brd.md", brdWithRuleCell("Đơn phải có ít nhất một dòng hàng.", [
      "", "## 7. Yêu cầu nghiệp vụ", "", `| ORD-BRQ-001 | ${"y".repeat(300)} |`,
    ]))
    assert.deepEqual(framesOf(root, "doc-summary-too-long"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── C8 — doc-business-tech-mix ──────────────────────────────────────────────

test("C8 FAIL doc-business-tech-mix: fr.md lẫn tên class, đường dẫn API, mã lỗi", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/tao-don/fr.md", [
      "---", "id: ORD-FR-001", "kind: FR", "module: ORD", "---",
      "# ORD-FR-001 — Tạo đơn",
      "`OrderService` gọi khi người dùng bấm tạo đơn.",
      "GET /api/v1/orders/{id} trả danh sách.",
      "Lỗi ORDER_NOT_FOUND khi đơn không tồn tại.",
    ].join("\n"))
    assert.deepEqual(framesOf(root, "doc-business-tech-mix"), [
      "docs/ord/tao-don/fr.md|OrderService",
      "docs/ord/tao-don/fr.md|GET /api/v1/orders/{id}",
      "docs/ord/tao-don/fr.md|ORDER_NOT_FOUND",
    ])
    assertShape(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("C8 PASS: tài liệu nghiệp vụ theo use case → 0 doc-business-tech-mix; sad.md / tc.md không bị soi", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/tao-don/fr.md", [
      "---", "id: ORD-FR-001", "kind: FR", "module: ORD", "---",
      "# ORD-FR-001 — Tạo đơn",
      "Hệ thống shall cho người bán tạo đơn hàng cho khách đã có hồ sơ.",
    ].join("\n"))
    write(root, "docs/ord/sad.md", frameSad(["`OrderService` giữ luồng tạo đơn; GET /api/v1/orders."]))
    write(root, "docs/ord/tao-don/tc.md", "# TC\n`OrderService` test ORDER_NOT_FOUND.")
    assert.deepEqual(framesOf(root, "doc-business-tech-mix"), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Baseline (F6) ───────────────────────────────────────────────────────────

test("baseline — khoá theo anchor, KHÔNG theo số dòng: thêm dòng ở đầu file không sinh lệch mới", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", frameSad(["## 11. Việc còn mở"]))
    const set = parseBaseline(toBaseline(check(root)))
    assert.ok(set.has("docs/ord/sad.md → [doc-forbidden-section] 11. Việc còn mở"), [...set].join("\n"))

    write(root, "docs/ord/sad.md", ["Một đoạn mở đầu mới.", "", frameSad(["## 11. Việc còn mở"])].join("\n"))
    assert.deepEqual(diffBaseline(check(root), set).fresh, [], "đổi số dòng không được thành lệch mới")

    write(root, "docs/ord/sad.md", frameSad(["## 11. Việc còn mở", "## 12. Lộ trình"]))
    const grown = diffBaseline(check(root), set)
    assert.deepEqual(grown.fresh.map(baselineKey), ["docs/ord/sad.md → [doc-forbidden-section] 12. Lộ trình"])
    assert.deepEqual(grown.resolved, [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("baseline — nợ đã lành lộ ra ở `resolved` để người cập nhật baseline", () => {
  const root = tmp()
  try {
    write(root, "docs/ord/README.md", "# Module ord")
    write(root, "docs/ord/sad.md", frameSad(["## 11. Việc còn mở"]))
    const set = parseBaseline(toBaseline(check(root)))
    write(root, "docs/ord/sad.md", frameSad())
    const d = diffBaseline(check(root), set)
    assert.deepEqual(d.fresh, [])
    assert.deepEqual(d.resolved, ["docs/ord/sad.md → [doc-forbidden-section] 11. Việc còn mở"])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("bin/check.js — lệch khung: đỏ khi chưa có baseline, xanh sau --update-baseline, đỏ lại khi có lệch MỚI", () => {
  const root = tmp()
  const baseline = join(root, "docgraph-frame.baseline.txt")
  try {
    demoProject(root)
    write(root, "docs/demo/sad.md", frameSad(["## 11. Việc còn mở"]))

    const bare = spawnSync(process.execPath, [CHECK_BIN, root], { encoding: "utf8" })
    assert.equal(bare.status, 1, bare.stdout + bare.stderr)
    assert.match(bare.stdout, /KHUNG TÀI LIỆU \(1\)/)
    assert.match(bare.stdout, /\[doc-forbidden-section\]/)

    const upd = spawnSync(process.execPath, [CHECK_BIN, root, "--update-baseline"], { encoding: "utf8" })
    assert.equal(upd.status, 0, upd.stdout + upd.stderr)
    assert.match(readFileSync(baseline, "utf8"), /docs\/demo\/sad\.md → \[doc-forbidden-section\] 11\. Việc còn mở/)

    const green = spawnSync(process.execPath, [CHECK_BIN, root], { encoding: "utf8" })
    assert.equal(green.status, 0, green.stdout + green.stderr)
    assert.match(green.stdout, /1 nợ khung trong baseline/)

    write(root, "docs/demo/sad.md", frameSad(["## 11. Việc còn mở", "## 12. Migration Plan"]))
    const red = spawnSync(process.execPath, [CHECK_BIN, root], { encoding: "utf8" })
    assert.equal(red.status, 1, red.stdout + red.stderr)
    assert.match(red.stdout, /1 LỆCH KHUNG MỚI/)
    assert.match(red.stdout, /12\. Migration Plan/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("bin/check.js — baseline KHÔNG che FAIL trace: khai trùng vẫn exit 1", () => {
  const root = tmp()
  try {
    demoProject(root)
    write(root, "docs/demo/sad.md", frameSad(["## 11. Việc còn mở"]))
    spawnSync(process.execPath, [CHECK_BIN, root, "--update-baseline"], { encoding: "utf8" })
    write(root, "docs/demo/hello/fr-copy.md", fm("DEM-FR-001", "FR", "DEM"))
    const r = spawnSync(process.execPath, [CHECK_BIN, root], { encoding: "utf8" })
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /\[duplicate-id\]/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Khung ↔ khuôn: một nguồn chân lý, ba chỗ khớp nhau ──────────────────────

test("khung SAD: `rules.json` ↔ `DOC-08-sad.md` ↔ `_shared/sad/_index.md` khai cùng 10 mục", () => {
  const tpl = readFileSync(join(CORE, "templates", "DOC-08-sad.md"), "utf8")
  const h2 = [...tpl.matchAll(/^## (\d+)\.\s+(.+?)\s*$/gm)].map((m) => [m[1], m[2].trim()])
  assert.deepEqual(h2, SAD_FRAME.sections.map((s) => [s.n, s.title]), "DOC-08-sad.md lệch khung rules.json")

  const subs = [...tpl.matchAll(/^### (8\.\d)\s+(.+?)\s*$/gm)].map((m) => [m[1], m[2].trim()])
  const want = SAD_FRAME.sections.find((s) => s.n === "8").subsections.map((s) => [s.n, s.title])
  assert.deepEqual(subs, want, "DOC-08-sad.md thiếu / lệch 6 tiểu mục cố định của mục 8")

  const idx = readFileSync(join(CORE, "docs-skeleton", "_shared", "sad", "_index.md"), "utf8")
  const titles = [...idx.matchAll(/^\s+title: (.+)$/gm)].map((m) => m[1].trim())
  assert.deepEqual(titles, SAD_FRAME.sections.map((s) => s.title), "_shared/sad/_index.md lệch khung")
})

test("khung BRD: `rules.json` phủ đúng 15 mục của `DOC-03-brd.md` (kể cả 5a · 6a)", () => {
  const frame = RULES.document_frames.documents.brd
  assert.equal(frame.sections.length, 15)
  const tpl = readFileSync(join(CORE, "templates", "DOC-03-brd.md"), "utf8")
  const h2 = new Map([...tpl.matchAll(/^## (\d+[a-z]?)\.\s+(.+?)\s*$/gm)].map((m) => [m[1], m[2].trim()]))
  for (const s of frame.sections) {
    const title = h2.get(s.n)
    assert.ok(title, `DOC-03-brd.md thiếu mục ${s.n}`)
    const plain = (x) => stripDiacritics(x).toLowerCase()
    assert.ok(plain(title).includes(plain(s.title)), `mục ${s.n}: khuôn «${title}» không chứa tên khung «${s.title}»`)
  }
})

test("khung BRD module: rules.json → brd-module phủ đúng 11 mục của _template/module/brd.md (#61)", () => {
  assert.equal(BRD_MODULE_FRAME.sections.length, 11)
  const tpl = readFileSync(join(MODULE_TEMPLATE, "brd.md"), "utf8")
  const h2 = new Map([...tpl.matchAll(/^## (\d+)\.\s+(.+?)\s*$/gm)].map((m) => [m[1], m[2].trim()]))
  for (const s of BRD_MODULE_FRAME.sections) {
    const title = h2.get(s.n)
    assert.ok(title, `_template/module/brd.md thiếu mục ${s.n}`)
    assert.ok(title.includes(s.title), `mục ${s.n}: khuôn «${title}» không chứa tên khung «${s.title}»`)
  }
  assert.ok(BRD_MODULE_FRAME.summary_sections["7"], "mục 7 (BRQ tham chiếu) phải có summary_sections")
  assert.ok(BRD_MODULE_FRAME.summary_sections["8"], "mục 8 (BR tham chiếu) phải có summary_sections")
})

test("khuôn module/brq.md tồn tại, frontmatter kind BRQ, id {MOD}-BRQ-NNN (#61)", () => {
  const text = readFileSync(join(MODULE_TEMPLATE, "brq.md"), "utf8")
  assert.match(text, /^id: "\{MOD\}-BRQ-NNN"$/m)
  assert.match(text, /^kind: BRQ$/m)
  assert.match(text, /^module: "\{MOD\}"$/m)
})
