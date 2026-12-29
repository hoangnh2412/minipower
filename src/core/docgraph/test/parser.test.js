import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readFileSync, readdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"

import {
  extractFrontmatter, parseSimpleYaml, parseMarkdown, parseWorkflow,
  sha256, isDeclaration, guessTypeFromId, guessModuleFromId,
  isLinkId, parseDocIndex, ID_RE,
} from "../lib/parser.js"

const HERE = dirname(fileURLToPath(import.meta.url))
const TEMPLATES = join(HERE, "..", "..", "templates")

function tmp() { return mkdtempSync(join(tmpdir(), "dg-parser-")) }

function writeFile(root, rel, text) {
  const p = join(root, ...rel.split("/"))
  mkdirSync(join(p, ".."), { recursive: true })
  writeFileSync(p, text, "utf8")
  return p
}

// ── extractFrontmatter ───────────────────────────────────────────────────────

test("extractFrontmatter — file có frontmatter", () => {
  const { frontmatter, bodyStart } = extractFrontmatter(
    "---\nid: TEN-FR-001\nkind: FR\n---\n# Content",
  )
  assert.ok(frontmatter)
  assert.equal(frontmatter.id, "TEN-FR-001")
  assert.equal(frontmatter.kind, "FR")
  assert.equal(bodyStart, 4)
})

test("extractFrontmatter — file không có frontmatter", () => {
  const { frontmatter } = extractFrontmatter("# Just a heading\nSome text")
  assert.equal(frontmatter, null)
})

test("extractFrontmatter — fence không đóng", () => {
  const { frontmatter } = extractFrontmatter("---\nid: X\nno closing fence")
  assert.equal(frontmatter, null)
})

// ── parseSimpleYaml ──────────────────────────────────────────────────────────

test("parseSimpleYaml — flat key:value", () => {
  const r = parseSimpleYaml("id: TEN-FR-001\nkind: FR\nversion: 1.0.0")
  assert.equal(r.id, "TEN-FR-001")
  assert.equal(r.kind, "FR")
  assert.equal(r.version, "1.0.0")
})

test("parseSimpleYaml — inline array", () => {
  const r = parseSimpleYaml("tags: [a, b, c]")
  assert.deepEqual(r.tags, ["a", "b", "c"])
})

test("parseSimpleYaml — nested object with array", () => {
  const r = parseSimpleYaml(
    "traces:\n  satisfies:\n    - TEN-AC-001\n    - TEN-AC-002\n  refines:\n    - TEN-UC-001",
  )
  assert.deepEqual(r.traces.satisfies, ["TEN-AC-001", "TEN-AC-002"])
  assert.deepEqual(r.traces.refines, ["TEN-UC-001"])
})

test("parseSimpleYaml — mục danh sách trong nháy bỏ nháy (khuôn skeleton ghi `- \"{MOD}-AC-NNN\"`)", () => {
  const r = parseSimpleYaml(
    "traces:\n  satisfies:\n    - \"TEN-AC-001\"\n    - 'TEN-AC-002'\n  derived_from: [\"LNK-012\", 'LNK-013']\nteams:\n  - \"ops\"\n  - 7",
  )
  assert.deepEqual(r.traces.satisfies, ["TEN-AC-001", "TEN-AC-002"])
  assert.deepEqual(r.traces.derived_from, ["LNK-012", "LNK-013"])
  assert.deepEqual(r.teams, ["ops", "7"], "chế độ thường: mục danh sách vẫn là chuỗi")
})

test("parseSimpleYaml — boolean, number, null", () => {
  const r = parseSimpleYaml("active: true\ncount: 42\nempty: null")
  assert.equal(r.active, true)
  assert.equal(r.count, 42)
  assert.equal(r.empty, null)
})

test("parseSimpleYaml — quoted string", () => {
  const r = parseSimpleYaml('title: "Hello World"')
  assert.equal(r.title, "Hello World")
})

test("parseSimpleYaml — comments and blank lines ignored", () => {
  const r = parseSimpleYaml("# comment\n\nid: X\n# another\nkind: FR")
  assert.equal(r.id, "X")
  assert.equal(r.kind, "FR")
})

// ── isDeclaration ────────────────────────────────────────────────────────────

test("isDeclaration — heading", () => {
  assert.ok(isDeclaration("## TEN-FR-001 — Create tenant", "TEN-FR-001"))
  assert.ok(isDeclaration("### TEN-AC-005", "TEN-AC-005"))
})

test("isDeclaration — table first cell", () => {
  assert.ok(isDeclaration("| TEN-FR-001 | Create tenant | draft |", "TEN-FR-001"))
  assert.ok(isDeclaration("| **TEN-FR-001** | Create tenant |", "TEN-FR-001"))
})

test("isDeclaration — reference in prose = false", () => {
  assert.equal(isDeclaration("See TEN-FR-001 for details", "TEN-FR-001"), false)
})

test("isDeclaration — ô đầu bọc backtick / nghiêng vẫn là khai; link markdown KHÔNG (#42)", () => {
  assert.ok(isDeclaration("| `ORD-BR-032` | Đơn hàng phải có khách |", "ORD-BR-032"))
  assert.ok(isDeclaration("| _ORD-BR-033_ | Không huỷ đơn đã giao |", "ORD-BR-033"))
  assert.ok(isDeclaration("| **`ORD-BR-034`** | Bọc cả hai |", "ORD-BR-034"))
  // Bảng tham chiếu trỏ file khác — tính là khai thì sinh `duplicate-id` giả
  assert.equal(isDeclaration("| [ORD-BR-035](../ord/br.md) | Nhắc |", "ORD-BR-035"), false)
  assert.equal(isDeclaration("| [ORD-BR-036](#orq) | Nhắc |", "ORD-BR-036"), false)
})

// ── guessTypeFromId ──────────────────────────────────────────────────────────

test("guessTypeFromId — BRQ / BPM không rơi về doc (#44)", () => {
  // Rơi về "doc" là lọt `duplicate-id`: DOC-NN được miễn xét trùng
  assert.equal(guessTypeFromId("BRQ-001"), "brq")
  assert.equal(guessTypeFromId("BRQ-0012"), "brq")
  assert.equal(guessTypeFromId("BPM-101"), "bpm")
  assert.equal(guessModuleFromId("BRQ-001"), null, "ID cấp dự án, không mang mã module")
  assert.equal(guessModuleFromId("BPM-001"), null)
})

test("guessTypeFromId", () => {
  assert.equal(guessTypeFromId("TEN-FR-001"), "fr")
  assert.equal(guessTypeFromId("TEN-AC-029"), "ac")
  assert.equal(guessTypeFromId("SYS-NFR-001"), "nfr")
  assert.equal(guessTypeFromId("TEN-CMP-001"), "cmp")
  assert.equal(guessTypeFromId("TEN-TC-001"), "tc")
  assert.equal(guessTypeFromId("ADR-001"), "adr")
  assert.equal(guessTypeFromId("DOC-03"), "doc")
})

// ── guessModuleFromId ────────────────────────────────────────────────────────

test("guessModuleFromId", () => {
  assert.equal(guessModuleFromId("TEN-FR-001"), "TEN")
  assert.equal(guessModuleFromId("ORG-AC-005"), "ORG")
  assert.equal(guessModuleFromId("ADR-001"), null)
  assert.equal(guessModuleFromId("DOC-03"), null)
})

test("guessModuleFromId — ORD-BRQ-001 trả ORD (#64, BRQ phạm vi module thiếu khi thi hành #61)", () => {
  assert.equal(guessModuleFromId("ORD-BRQ-001"), "ORD")
})

test("guessModuleFromId — không hồi quy các loại khác sau khi thêm BRQ (#64)", () => {
  assert.equal(guessModuleFromId("TEN-UC-001"), "TEN")
  assert.equal(guessModuleFromId("TEN-FR-001"), "TEN")
  assert.equal(guessModuleFromId("TEN-BR-001"), "TEN")
  assert.equal(guessModuleFromId("TEN-AC-001"), "TEN")
  assert.equal(guessModuleFromId("TEN-NFR-001"), "TEN")
  assert.equal(guessModuleFromId("TEN-TC-001"), "TEN")
  assert.equal(guessModuleFromId("TEN-CMP-001"), "TEN")
  assert.equal(guessModuleFromId("TEN-DEPLOY-001"), "TEN")
})

// ── sha256 ───────────────────────────────────────────────────────────────────

test("sha256 deterministic", () => {
  assert.equal(sha256("hello"), sha256("hello"))
  assert.notEqual(sha256("hello"), sha256("world"))
  assert.equal(sha256("hello").length, 64)
})

// ── parseMarkdown — frontmatter mode ─────────────────────────────────────────

test("parseMarkdown — frontmatter with traces", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "docs/tenant/crud/fr.md", [
      "---",
      "id: TEN-FR-001",
      "kind: FR",
      "module: TEN",
      "feature: tenant-crud",
      "version: 1.0.0",
      "status: draft",
      "traces:",
      "  satisfies:",
      "    - TEN-AC-001",
      "    - TEN-AC-002",
      "  refines:",
      "    - TEN-UC-001",
      "---",
      "# TEN-FR-001 — Create tenant",
      "As a user I want to create a tenant.",
    ].join("\n"))
    const r = parseMarkdown(abs, "docs/tenant/crud/fr.md")
    assert.equal(r.artifacts.length, 1)
    assert.equal(r.artifacts[0].id, "TEN-FR-001")
    assert.equal(r.artifacts[0].type, "fr")
    assert.equal(r.artifacts[0].module, "TEN")
    assert.equal(r.artifacts[0].feature, "tenant-crud")
    assert.equal(r.artifacts[0].version, "1.0.0")
    assert.equal(r.links.length, 3)
    assert.equal(r.links[0].from_id, "TEN-FR-001")
    assert.equal(r.links[0].to_id, "TEN-AC-001")
    assert.equal(r.links[0].rel, "satisfies")
    assert.equal(r.links[0].provenance, "explicit")
    assert.equal(r.links[0].confidence, 1.0)
    assert.equal(r.links[2].to_id, "TEN-UC-001")
    assert.equal(r.links[2].rel, "refines")
    assert.ok(r.hash)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── parseMarkdown — regex fallback mode ──────────────────────────────────────

test("parseMarkdown — no frontmatter, regex detects IDs + cofile links", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "docs/srs.md", [
      "# SRS",
      "",
      "## TEN-FR-001 — Create tenant",
      "Description...",
      "",
      "## TEN-FR-002 — Delete tenant",
      "Description...",
      "",
      "| TEN-AC-001 | Tenant created | pass |",
      "| TEN-AC-002 | Tenant deleted | pass |",
    ].join("\n"))
    const r = parseMarkdown(abs, "docs/srs.md")
    // declarations
    assert.equal(r.artifacts.length, 4)
    const ids = r.artifacts.map(a => a.id).sort()
    assert.deepEqual(ids, ["TEN-AC-001", "TEN-AC-002", "TEN-FR-001", "TEN-FR-002"])
    // cofile links: FR→AC
    assert.ok(r.links.length >= 4) // 2 FR × 2 AC
    const satisfies = r.links.filter(l => l.rel === "satisfies")
    assert.equal(satisfies.length, 4)
    assert.equal(satisfies[0].provenance, "cofile")
    assert.equal(satisfies[0].confidence, 0.8)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── parseMarkdown — placeholder ignored ──────────────────────────────────────

test("parseMarkdown — placeholder {MOD}-FR-001 ignored", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "docs/template.md", [
      "# Template",
      "Use {MOD}-FR-001 as pattern.",
      "Also {MOD}-AC-001.",
    ].join("\n"))
    const r = parseMarkdown(abs, "docs/template.md")
    assert.equal(r.artifacts.length, 0)
    assert.equal(r.links.length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── parseMarkdown — empty file ───────────────────────────────────────────────

test("parseMarkdown — empty file", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "docs/empty.md", "")
    const r = parseMarkdown(abs, "docs/empty.md")
    assert.equal(r.artifacts.length, 0)
    assert.equal(r.links.length, 0)
    assert.ok(r.hash)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── parseMarkdown — governance file ──────────────────────────────────────────

test("parseMarkdown — governance file with frontmatter", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "docs/_governance/dev-rules.md", [
      "---",
      "id: GOV-DEV-001",
      "kind: governance",
      "title: Development Rules",
      "---",
      "# Development Rules",
      "Rule 1: ...",
    ].join("\n"))
    const r = parseMarkdown(abs, "docs/_governance/dev-rules.md")
    assert.equal(r.artifacts.length, 1)
    assert.equal(r.artifacts[0].type, "governance")
    assert.equal(r.artifacts[0].title, "Development Rules")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── parseMarkdown — references tracked ───────────────────────────────────────

test("parseMarkdown — references (not declarations) tracked", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "docs/notes.md", [
      "# Notes",
      "See TEN-FR-001 and TEN-AC-005 for context.",
    ].join("\n"))
    const r = parseMarkdown(abs, "docs/notes.md")
    assert.equal(r.artifacts.length, 0)
    assert.deepEqual(r.references.sort(), ["TEN-AC-005", "TEN-FR-001"])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── parseWorkflow ────────────────────────────────────────────────────────────

test("parseWorkflow — full workflow.yaml", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "workflows/WF-001/workflow.yaml", [
      "id: WF-001",
      "title: CRUD tenant",
      "type: feature",
      "status: in-progress",
      "module: TEN",
      "feature: tenant-crud",
      "owner: hoangnh",
      "created_at: 2026-11-20",
      "steps:",
      "  - name: discovery",
      "    status: approved",
      "    approved_by: hoangnh",
      "  - name: requirements",
      "    status: in-progress",
      "  - name: design",
      "    status: pending",
      "  - name: plan",
      "    status: skipped",
      "    skip_reason: simple feature",
      "impacts:",
      "  - TEN-FR-001",
      "  - TEN-FR-002",
      "  - TEN-AC-001",
    ].join("\n"))
    const r = parseWorkflow(abs, "workflows/WF-001/workflow.yaml")

    // workflow
    assert.equal(r.workflow.id, "WF-001")
    assert.equal(r.workflow.title, "CRUD tenant")
    assert.equal(r.workflow.type, "feature")
    assert.equal(r.workflow.status, "in-progress")
    assert.equal(r.workflow.module, "TEN")
    assert.equal(r.workflow.owner, "hoangnh")

    // steps
    assert.equal(r.steps.length, 4)
    assert.equal(r.steps[0].name, "discovery")
    assert.equal(r.steps[0].status, "approved")
    assert.equal(r.steps[0].approved_by, "hoangnh")
    assert.equal(r.steps[0].seq, 1)
    assert.equal(r.steps[3].name, "plan")
    assert.equal(r.steps[3].status, "skipped")
    assert.equal(r.steps[3].skip_reason, "simple feature")

    // impacts
    assert.equal(r.impacts.length, 3)
    assert.equal(r.impacts[0].artifact_id, "TEN-FR-001")
    assert.equal(r.impacts[0].workflow_id, "WF-001")

    assert.ok(r.hash)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("parseWorkflow — minimal workflow.yaml", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "workflows/WF-002/workflow.yaml", [
      "id: WF-002",
      "title: Fix login",
      "type: bugfix",
    ].join("\n"))
    const r = parseWorkflow(abs, "workflows/WF-002/workflow.yaml")
    assert.equal(r.workflow.id, "WF-002")
    assert.equal(r.workflow.type, "bugfix")
    assert.equal(r.workflow.status, "draft")
    assert.equal(r.steps.length, 0)
    assert.equal(r.impacts.length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── workflow.yaml khuôn ADR-047: approvals lồng trong bước, runs, strict ────

const WF_NEW = [
  "id: WF-007",
  "type: feature",
  "status: stopped",
  'stop_reason: "khách huỷ: đổi phạm vi"',
  "approvals:",
  "  - approved_by: ou_AAA",
  "    approved_at: 2026-11-29T10:30:00+07:00",
  '    content: "Duyệt kế hoạch WF-007 v1.0: 2 bước"',
  "steps:",
  "  - id: 01-requirements",
  "    name: requirements",
  "    owner: business-analyst",
  '    inputs: ["brd, mục HSO", docs/_shared/vision/]',
  "    acceptance:",
  '      - "mỗi FR có ≥ 1 AC"',
  "      - docgraph:check 0 WARN",
  "    gate: none",
  "    status: done",
  "  - id: 02-review",
  "    name: review",
  "    owner: business-analyst",
  "    gate: review",
  "    approvals:",
  "      - approved_by: ou_CCC",
  "        approved_at: 2026-12-03T16:00:00+07:00",
  "      - approved_by: ou_DDD",
  "      - approved_by: ou_EEE",
  "        approved_at: 2026-12-04T16:00:00+07:00",
  "    status: done",
  "runs:",
  "  - step: 01-requirements",
  "    role: business-analyst",
  "    at: 2026-11-29T11:00:00+07:00",
].join("\n")

test("parseSimpleYaml — mảng object lồng trong mục (steps[].approvals[]), cả hai chế độ", () => {
  for (const strict of [false, true]) {
    const r = parseSimpleYaml(WF_NEW, { strict })
    assert.equal(r.steps.length, 2, `strict=${strict}`)
    assert.deepEqual(r.steps[1].approvals.map((a) => a.approved_by), ["ou_CCC", "ou_DDD", "ou_EEE"])
    assert.equal(r.steps[1].approvals[0].approved_at, "2026-12-03T16:00:00+07:00")
    assert.equal(r.steps[1].status, "done", "khoá sau mảng lồng trở về bước")
    assert.equal(r.runs[0].step, "01-requirements")
  }
  const strict = parseSimpleYaml(WF_NEW, { strict: true })
  assert.deepEqual(strict.steps[0].inputs, ["brd, mục HSO", "docs/_shared/vision/"], "strict: [ ] tách ngoài nháy")
  assert.deepEqual(strict.steps[0].acceptance, ["mỗi FR có ≥ 1 AC", "docgraph:check 0 WARN"], "strict: `a:b` là chuỗi")
})

test("parseSimpleYaml strict — YAML hỏng ném lỗi kèm số dòng; chế độ thường không ném", () => {
  for (const [bad, line] of [
    ["id: A\n\ttype: b", 2],
    ["id: A\nid: B", 2],
    ["id: A\nmô tả tự do", 2],
    ["id: A\nnote: |\n  dòng", 2],
    ["id: A\nx: {a: 1}", 2],
    ["id: A\nsteps:\n  - id: s\n  owner: x", 4],
    ["steps: []\n  - id: s", 2],
  ]) {
    assert.throws(() => parseSimpleYaml(bad, { strict: true }), new RegExp(`dòng ${line}:`), JSON.stringify(bad))
    assert.doesNotThrow(() => parseSimpleYaml(bad))
  }
})

// ── #47 — comment cuối dòng cắt SAU khi tách khoá/giá trị ────────────────────

/** Ca 5.1–5.5 của issue #47, gom vào một khối YAML. */
const YAML_HASH = [
  "criteria:",
  '  - text: "Nhắc issue #45 giữa câu"',                       // 5.1
  '  - text: "Nhắc url#fragment không khoảng trắng"',          // 5.2
  '  - text: "Dấu thăng cuối câu #"',                          // 5.3
  "  - id: 01   # ghi chú thật",                                // 5.4
  "used_by:",
  "  - HSO-BR-001   # ghi chú",                                 // 5.5
].join("\n")

test("parseSimpleYaml — `#` giữa chuỗi có nháy giữ nguyên văn, comment cuối dòng vẫn cắt — CẢ HAI chế độ (#47)", () => {
  for (const strict of [false, true]) {                         // 5.6 = 5.1 ở chế độ thường
    const r = parseSimpleYaml(YAML_HASH, { strict })
    const why = `strict=${strict}`
    assert.equal(r.criteria[0].text, "Nhắc issue #45 giữa câu", why)
    assert.equal(r.criteria[1].text, "Nhắc url#fragment không khoảng trắng", why)
    assert.equal(r.criteria[2].text, "Dấu thăng cuối câu #", why)
    assert.equal(r.criteria[3].id, 1, `${why}: comment cuối dòng vẫn bị cắt (01 → số 1 như cũ)`)
    assert.deepEqual(r.used_by, ["HSO-BR-001"], why)
  }
})

test("parseSimpleYaml — nháy hở ném lỗi có số dòng ở CẢ HAI chế độ, không trả giá trị cắt cụt (#47 C3)", () => {
  for (const strict of [false, true]) {
    const why = `strict=${strict}`
    for (const bad of [
      'id: A\ntitle: "thiếu nháy',
      'criteria:\n  - text: "Nhắc issue #45',       // mảnh sau khi tách khoá vẫn hở
      'used_by:\n  - "HSO-BR-001',                  // mục danh sách không khoá
    ]) {
      assert.throws(
        () => parseSimpleYaml(bad, { strict }),
        /YAML không đọc được ở dòng 2: thiếu dấu " đóng/,
        `${why}: ${JSON.stringify(bad)}`,
      )
    }
  }
})

test("parseWorkflow — criteria[].text giữ nguyên `#45` giữa câu (#47)", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "workflows/WF-009/workflow.yaml", [
      "id: WF-009",
      "title: Sửa parser",
      "type: bugfix",
      "criteria:",
      '  - text: "Đóng issue #45 sau khi merge"',
      "    verify: npm test",
      '  - text: "Không còn hồi quy #47"',
      "    verify: node --test test/parser.test.js",
    ].join("\n"))
    const r = parseWorkflow(abs, "workflows/WF-009/workflow.yaml")
    assert.deepEqual(r.data.criteria.map((c) => c.text), [
      "Đóng issue #45 sau khi merge",
      "Không còn hồi quy #47",
    ])
    assert.equal(r.data.criteria[0].verify, "npm test")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("parseWorkflow — khuôn mới: bước khoá theo id, duyệt lấy từ approvals đủ cuối, data giữ YAML gốc", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "workflows/WF-007-x/workflow.yaml", WF_NEW)
    const r = parseWorkflow(abs, "workflows/WF-007-x/workflow.yaml")
    assert.equal(r.workflow.stop_reason, "khách huỷ: đổi phạm vi")
    assert.deepEqual(r.steps.map((s) => s.name), ["01-requirements", "02-review"])
    assert.equal(r.steps[1].approved_by, "ou_EEE")
    assert.equal(r.steps[1].approved_at, "2026-12-04T16:00:00+07:00")
    assert.equal(r.steps[0].approved_by, null)
    assert.equal(r.data.steps[0].owner, "business-analyst")
    assert.equal(r.data.steps[1].gate, "review")
    assert.equal(r.data.approvals[0].content, "Duyệt kế hoạch WF-007 v1.0: 2 bước")
    assert.equal(r.data.runs[0].role, "business-analyst")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("parseWorkflow — YAML hỏng ném lỗi có số dòng, không parse một nửa", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "workflows/WF-008/workflow.yaml", "id: WF-008\ntype: feature\ntitle: \"thiếu nháy\n")
    assert.throws(() => parseWorkflow(abs, "workflows/WF-008/workflow.yaml"), /YAML không đọc được ở dòng 3/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Comment cuối dòng, ID LNK/MTG, frontmatterOnly, _index.md ───────────────

test("parseSimpleYaml — bỏ comment cuối dòng (khuôn TPL-link / TPL-doc-index)", () => {
  const r = parseSimpleYaml([
    "status: active               # active|outdated|revoked|archived",
    "url: https://docs.google.com/x#heading",
    'title: "Bug # 12"   # có ngoặc',
    "snapshot:   # tuỳ chọn",
    "teams: [team-a, team-b]   # đội",
    "used_by:",
    "  - HSO-BR-001   # ghi chú",
    "sections:",
    "  - file: 01-a.md",
    "    status: done        # todo | writing | done",
    "    writer:",
  ].join("\n"))
  assert.equal(r.status, "active")
  assert.equal(r.url, "https://docs.google.com/x#heading")
  assert.equal(r.title, "Bug # 12")
  assert.equal(r.snapshot, undefined)
  assert.deepEqual(r.teams, ["team-a", "team-b"])
  assert.deepEqual(r.used_by, ["HSO-BR-001"])
  assert.deepEqual(r.sections, [{ file: "01-a.md", status: "done", writer: null }])
})

test("guessTypeFromId / guessModuleFromId — LNK-NNN, MTG-YYYY-MM-DD-NN (không mã module)", () => {
  assert.equal(guessTypeFromId("LNK-012"), "link")
  assert.equal(guessTypeFromId("MTG-2026-11-29-01"), "meeting")
  assert.equal(guessModuleFromId("LNK-012"), null)
  assert.equal(guessModuleFromId("MTG-2026-11-29-01"), null)
  assert.equal(isLinkId("LNK-012"), true)
  assert.equal(isLinkId("LNK-12"), false)
})

test("parseMarkdown — frontmatterOnly bỏ quét thân bài; trả frontmatter", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "assets/meeting-note/m.md", [
      "---", "id: MTG-2026-11-29-01", "kind: meeting", "status: sent", "---",
      "## HSO-FR-003 thay đổi", "| HSO-AC-001 | x |",
    ].join("\n"))
    const r = parseMarkdown(abs, "assets/meeting-note/m.md", { frontmatterOnly: true })
    assert.deepEqual(r.artifacts.map(a => [a.id, a.type, a.status]), [["MTG-2026-11-29-01", "meeting", "sent"]])
    assert.equal(r.links.length, 0)
    assert.equal(r.frontmatter.kind, "meeting")

    const full = parseMarkdown(abs, "assets/meeting-note/m.md")
    // chế độ thường vẫn quét thân bài; file đã khai `id` chỉ khai thêm ID cùng loại → FR / AC ở đây là nhắc
    assert.ok(full.references.includes("HSO-FR-003"))
    assert.ok(!full.artifacts.some(a => a.id === "HSO-FR-003"))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("parseMarkdown — traces.derived_from inline → link rel derived_from", () => {
  const root = tmp()
  try {
    const abs = writeFile(root, "docs/hso/br.md", [
      "---", "id: HSO-BR-001", "kind: BR", "traces:", "  derived_from: [LNK-012, LNK-013]", "---", "# BR",
    ].join("\n"))
    const r = parseMarkdown(abs, "docs/hso/br.md")
    assert.deepEqual(r.links.map(l => [l.from_id, l.to_id, l.rel]), [
      ["HSO-BR-001", "LNK-012", "derived_from"],
      ["HSO-BR-001", "LNK-013", "derived_from"],
    ])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("parseDocIndex — kind doc-index → tài liệu + mục; không phải doc-index → null; mục thiếu file → lỗi", () => {
  const root = tmp()
  try {
    const rel = "docs/_shared/guide/user-guide/_index.md"
    const abs = writeFile(root, rel, [
      "---", "kind: doc-index", "title: Hướng dẫn sử dụng", "writer_default: business-analyst",
      "sections:",
      "  - file: 01-gioi-thieu.md", "    title: Giới thiệu", "    writer: project-manager",
      "    due: 2026-12-10", "    status: done",
      "---", "",
    ].join("\n"))
    const r = parseDocIndex(abs, rel)
    assert.deepEqual(r.index, {
      doc: "docs/_shared/guide/user-guide", title: "Hướng dẫn sử dụng",
      writer_default: "business-analyst", file_path: rel,
    })
    assert.deepEqual(r.sections, [{
      doc: "docs/_shared/guide/user-guide", seq: 1, file: "01-gioi-thieu.md", title: "Giới thiệu",
      writer: "project-manager", due: "2026-12-10", status: "done",
    }])

    const plain = writeFile(root, "docs/_shared/x/_index.md", "# không có frontmatter\n")
    assert.equal(parseDocIndex(plain, "docs/_shared/x/_index.md"), null)

    const bad = writeFile(root, "docs/_shared/y/_index.md", "---\nkind: doc-index\nsections:\n  - title: X\n---\n")
    assert.throws(() => parseDocIndex(bad, "docs/_shared/y/_index.md"), /sections\[0\] thiếu 'file'/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Dòng bảng khai TC → cạnh tests tới AC cùng dòng ──────────────────────────

test("parseMarkdown — dòng bảng khai TC nhắc AC → cạnh tests TC → AC; dòng không khai TC → không cạnh", () => {
  const root = tmp()
  try {
    const rel = "docs/hso/duyet/tc.md"
    const abs = writeFile(root, rel, [
      "---", "id: HSO-TC-001", "kind: TC", "module: HSO", "traces:", "  tests:", "    - HSO-AC-005", "---",
      "# HSO-TC-001 — Bộ test duyệt hồ sơ",
      "| TC ID | AC | Mô tả |",
      "|-------|----|-------|",
      "| HSO-TC-001 | HSO-AC-005 | Duyệt hồ sơ hợp lệ |",
      "| HSO-TC-002 | HSO-AC-005 | Người không có quyền duyệt |",
      "| HSO-TC-003 | HSO-AC-006, HSO-NFR-002 | Ký số |",
      "Ghi chú: HSO-TC-004 sẽ phủ HSO-AC-007.",
    ].join("\n"))
    const r = parseMarkdown(abs, rel)
    assert.deepEqual(r.artifacts.map(a => a.id), ["HSO-TC-001", "HSO-TC-002", "HSO-TC-003"])
    const tests = r.links.filter(l => l.rel === "tests").map(l => [l.from_id, l.to_id, l.provenance])
    assert.deepEqual(tests, [
      ["HSO-TC-001", "HSO-AC-005", "explicit"],   // frontmatter giữ nguyên, dòng bảng không ghi đè
      ["HSO-TC-002", "HSO-AC-005", "row"],
      ["HSO-TC-003", "HSO-AC-006", "row"],
    ])
    assert.equal(r.links.find(l => l.from_id === "HSO-TC-002").line, 13)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("parseMarkdown — declarations ghi MỌI chỗ khai (kể cả khai lại), mỗi dòng một lần", () => {
  const root = tmp()
  try {
    const rel = "docs/hso/duyet/fr.md"
    const abs = writeFile(root, rel, [
      "---", "id: HSO-FR-001", "kind: FR", "module: HSO", "---",
      "# HSO-FR-001 — Duyệt hồ sơ (HSO-FR-001)",
      "| HSO-FR-001 | Hệ thống shall duyệt |",
      "Xem HSO-FR-001.",
    ].join("\n"))
    const r = parseMarkdown(abs, rel)
    assert.deepEqual(r.declarations.map(d => [d.line, d.via]), [[1, "frontmatter"], [6, "h1"], [7, "table"]])
    assert.equal(r.artifacts.length, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── #42 end-to-end: bảng bọc backtick trong file đã khai `id` ────────────────

test("parseMarkdown — br.md kind BR, bảng ID bọc backtick ⇒ artifacts có ID loại br (#42)", () => {
  const root = tmp()
  try {
    const rel = "docs/ord/br.md"
    const abs = writeFile(root, rel, [
      "---", "id: ORD-BR-001", "kind: BR", "module: ORD", "---",
      "# ORD-BR-001 — Luật đơn hàng",
      "| ID | Luật |",
      "|----|------|",
      "| `ORD-BR-032` | Đơn phải có khách |",
      "| _ORD-BR-033_ | Không huỷ đơn đã giao |",
      "| `ORD-AC-010` | Khác loại — vẫn chỉ là nhắc (cửa fileType) |",
      "| [ORD-BR-040](../ord2/br.md) | Bảng tham chiếu — không khai lại |",
    ].join("\n"))
    const r = parseMarkdown(abs, rel)
    assert.deepEqual(
      r.artifacts.map((a) => [a.id, a.type]),
      [["ORD-BR-001", "br"], ["ORD-BR-032", "br"], ["ORD-BR-033", "br"]],
    )
    assert.ok(r.references.includes("ORD-AC-010"), "ID khác loại trong file đã khai id = nhắc")
    assert.ok(r.references.includes("ORD-BR-040"), "ô đầu là link markdown = nhắc, không phải khai")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── #44 — BRQ / BPM: khai trong mục BRD, 4 cạnh trace mới ────────────────────

test("parseMarkdown — bảng BRQ / sơ đồ BPM trong mục BRD (mục KHÔNG khai id) ⇒ artifact brq / bpm (#44 F7)", () => {
  const root = tmp()
  try {
    const rel = "docs/_shared/brd/07-yeu-cau-nghiep-vu.md"
    const abs = writeFile(root, rel, [
      "# 7. Yêu cầu nghiệp vụ",
      "| ID | Yêu cầu | Nguồn |",
      "|----|---------|-------|",
      "| BRQ-001 | Gộp hai bước duyệt | MTG-2026-12-17-01 |",
      "| `BRQ-002` | Cảnh báo tồn kho | LNK-012 |",
      "| BRQ-1 | Dãy số 1 chữ số — không phải ID |  |",
      "### BPM-001 — Luồng bán hàng hiện tại",
    ].join("\n"))
    const r = parseMarkdown(abs, rel)
    assert.deepEqual(r.artifacts.map((a) => [a.id, a.type]), [
      ["BRQ-001", "brq"], ["BRQ-002", "brq"], ["BPM-001", "bpm"],
    ])
    assert.equal(r.artifacts[0].module, null, "BRQ là ID cấp dự án")

    // Cửa thứ hai (parser.js fileType): mục khai `id` thì bảng BRQ KHÔNG còn là khai
    const rel2 = "docs/_shared/brd/07-khai-id.md"
    const abs2 = writeFile(root, rel2, ["---", "id: DOC-03", "---", "| BRQ-001 | x | y |"].join("\n"))
    const r2 = parseMarkdown(abs2, rel2)
    assert.deepEqual(r2.artifacts.map((a) => a.id), ["DOC-03"])
    assert.ok(r2.references.includes("BRQ-001"), "vì sao F7 chốt: mục NN-slug.md không khai `id`")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("parseMarkdown — 4 cạnh trace mới của #44 parse được (traces: nhận mọi tên rel)", () => {
  const root = tmp()
  try {
    // 1) BRQ → MTG/LNK derived_from · 4) BRQ → BPM refines
    const brq = writeFile(root, "docs/_shared/brd/brq-001.md", [
      "---", "id: BRQ-001", "kind: BRQ", "traces:",
      "  derived_from: [MTG-2026-12-17-01, LNK-012]", "  refines: [BPM-001]",
      "---", "# BRQ-001",
    ].join("\n"))
    assert.deepEqual(
      parseMarkdown(brq, "docs/_shared/brd/brq-001.md").links.map((l) => [l.from_id, l.to_id, l.rel]),
      [
        ["BRQ-001", "MTG-2026-12-17-01", "derived_from"],
        ["BRQ-001", "LNK-012", "derived_from"],
        ["BRQ-001", "BPM-001", "refines"],
      ],
    )

    // 3) BPM → MTG/LNK derived_from
    const bpm = writeFile(root, "docs/_shared/brd/bpm-001.md", [
      "---", "id: BPM-001", "kind: BPM", "traces:", "  derived_from: [MTG-2026-12-17-01]",
      "---", "# BPM-001",
    ].join("\n"))
    const rb = parseMarkdown(bpm, "docs/_shared/brd/bpm-001.md")
    assert.equal(rb.artifacts[0].type, "bpm")
    assert.deepEqual(rb.links.map((l) => [l.from_id, l.to_id, l.rel]),
      [["BPM-001", "MTG-2026-12-17-01", "derived_from"]])

    // 2) BR/UC → BRQ derived_from
    for (const [id, kind] of [["ORD-BR-001", "BR"], ["ORD-UC-001", "UC"]]) {
      const p = writeFile(root, `docs/ord/${kind.toLowerCase()}.md`, [
        "---", `id: ${id}`, `kind: ${kind}`, "traces:", "  derived_from: [BRQ-001]",
        "---", `# ${id}`,
      ].join("\n"))
      assert.deepEqual(
        parseMarkdown(p, `docs/ord/${kind.toLowerCase()}.md`).links.map((l) => [l.from_id, l.to_id, l.rel]),
        [[id, "BRQ-001", "derived_from"]],
      )
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── #61 — BRQ phạm vi MỘT module: `{MOD}-BRQ-NNN` vào ID_RE ──────────────────

test("parseMarkdown — ORD-BRQ-001 khai trong {module}/brq.md ⇒ artifact loại brq (#61 nghiệm thu 1)", () => {
  const root = tmp()
  try {
    const rel = "docs/ord/brq.md"
    const abs = writeFile(root, rel, [
      "---", "id: ORD-BRQ-001", "kind: BRQ", "module: ORD", "---",
      "# ORD-BRQ-001 — Khách tự tra cứu đơn",
      "",
      "| ID | Yêu cầu | Nguồn |",
      "|----|---------|-------|",
      "| ORD-BRQ-001 | Khách tự tra cứu đơn | MTG-2026-12-20-01 |",
      "| ORD-BRQ-002 | Thông báo trạng thái | MTG-2026-12-20-01 |",
    ].join("\n"))
    const r = parseMarkdown(abs, rel)
    assert.deepEqual(r.artifacts.map((a) => [a.id, a.type]), [
      ["ORD-BRQ-001", "brq"], ["ORD-BRQ-002", "brq"],
    ])
    assert.equal(r.artifacts[0].module, "ORD", "frontmatter khai module tường minh")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("parseMarkdown — brq.md có 3 BRQ (1 frontmatter + 2 heading) → cả 3 artifact có module đúng (#64 nghiệm thu 9)", () => {
  const root = tmp()
  try {
    const rel = "docs/ord/brq.md"
    const abs = writeFile(root, rel, [
      "---", "id: ORD-BRQ-001", "kind: BRQ", "module: ORD", "---",
      "# ORD-BRQ-001 — Khách tự tra cứu đơn",
      "",
      "### ORD-BRQ-002 — Thông báo trạng thái",
      "",
      "### ORD-BRQ-003 — Khách huỷ đơn",
    ].join("\n"))
    const r = parseMarkdown(abs, rel)
    assert.deepEqual(r.artifacts.map((a) => [a.id, a.type, a.module]), [
      ["ORD-BRQ-001", "brq", "ORD"],
      ["ORD-BRQ-002", "brq", "ORD"],
      ["ORD-BRQ-003", "brq", "ORD"],
    ])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("parseMarkdown — BRQ-001 trần vẫn sinh artifact loại brq, không hồi quy #44 (#61 nghiệm thu 2)", () => {
  const root = tmp()
  try {
    const rel = "docs/_shared/brd/07a-danh-muc-brq.md"
    const abs = writeFile(root, rel, [
      "# 07a — Danh mục yêu cầu nghiệp vụ (BRQ)",
      "| ID | Yêu cầu | Nguồn |",
      "|----|---------|-------|",
      "| BRQ-001 | Gộp hai bước duyệt | MTG-2026-12-17-01 |",
    ].join("\n"))
    const r = parseMarkdown(abs, rel)
    assert.deepEqual(r.artifacts.map((a) => [a.id, a.type]), [["BRQ-001", "brq"]])
    assert.equal(r.artifacts[0].module, null, "BRQ trần vẫn là ID xuyên module, không mang mã module")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("ID_RE — không ràng buộc thứ tự BR / BRQ trong nhóm loại (#61 §5.2)", () => {
  assert.deepEqual([..."ORD-BRQ-001 ORD-BR-012".matchAll(ID_RE)].map((m) => m[0]),
    ["ORD-BRQ-001", "ORD-BR-012"])
})

// ── Canh khuôn: ID trong templates/ phải thuộc một họ parser nhận ────────────

/**
 * Token dạng ID trong khuôn: `[{MOD}|MOD-]KIND-NNN`. `KIND` ≥ 2 chữ hoa — ID một chữ
 * (`A-001` giả định, `G-001` mục tiêu) là nhãn trong một bảng, không phải họ ID.
 */
const TPL_ID_RE = /(?<![A-Za-z0-9-])(?:(?:\{MOD\}|[A-Z][A-Z0-9]{1,5})-)?([A-Z][A-Z0-9]{1,5})-(\d{2,4})(?![0-9-])/g

/**
 * Họ ID cố ý **không** đưa vào parser — thêm một dòng ở đây là một quyết định, không phải
 * cách lách test. Thêm họ mới vào khuôn mà không thuộc hai nhóm này ⇒ test đỏ.
 */
const LOCAL_ONLY = {
  // Nhãn cục bộ trong MỘT tài liệu, không truy vết qua tài liệu khác
  BO: "DOC-03 mục tiêu nghiệp vụ", SH: "DOC-02 stakeholder", ACT: "DOC-05 actor",
  AG: "DOC-08 aggregate", INT: "DOC-10 điểm tích hợp", US: "DOC-14 user story",
  EP: "DOC-14 epic", FE: "DOC-14 feature", RK: "DOC-15 rủi ro",
  CR: "DOC-18 change request", SCR: "DOC-19 màn hình",
  // Họ ID của repo minipower / sổ riêng — docgraph dự án đích không index
  LSN: "TPL-lesson — bài học", PG: "TPL-platform-gap — thiếu sót platform",
  WF: "workflow khoá theo workflow.id, không qua bảng artifact",
  REQ: "đoạn giữa của DEC-{PHASE}-NNN", PLN: "đoạn giữa của DEC-{PHASE}-NNN",
  // Không phải ID
  AES: "AES-256 — tên thuật toán",
}

test("khuôn templates/*.md — mọi ID thuộc một họ parser nhận (hoặc khai là nhãn cục bộ)", () => {
  const unknown = new Map()
  for (const f of readdirSync(TEMPLATES).filter((x) => x.endsWith(".md"))) {
    for (const m of readFileSync(join(TEMPLATES, f), "utf8").matchAll(TPL_ID_RE)) {
      const kind = m[1]
      // `guessTypeFromId` rơi về "doc" khi KIND_MAP không có họ đó — đúng cái bẫy
      // làm `BRQ-001` lọt `duplicate-id` (DOC-NN được miễn xét trùng).
      if (kind === "DOC" || guessTypeFromId(`${kind}-001`) !== "doc") continue
      if (Object.hasOwn(LOCAL_ONLY, kind)) continue
      if (!unknown.has(kind)) unknown.set(kind, `${f}: ${m[0]}`)
    }
  }
  assert.deepEqual(
    [...unknown.keys()], [],
    `khuôn trace tới họ ID parser không đọc được (${[...unknown.values()].join(" · ")})`
      + " — thêm vào KIND_MAP + regex quét, hoặc khai LOCAL_ONLY kèm lý do",
  )
})

test("parseMarkdown — ID test case một tên {MOD}-TC-NNN: loại TEST cũ không còn nhận", () => {
  const root = tmp()
  try {
    // nhắc tên cũ có chủ đích: canh parser từ chối ID test case cũ (một tên duy nhất `{MOD}-TC-NNN`)
    const old = "| ORD-TEST-001 | ORD-AC-001 | ca cũ |"
    const abs = writeFile(root, "docs/ord/tc.md", ["# TC", old, "| ORD-TC-001 | ORD-AC-001 | ca mới |"].join("\n"))
    const r = parseMarkdown(abs, "docs/ord/tc.md")
    assert.deepEqual(r.artifacts.map(a => [a.id, a.type]), [["ORD-TC-001", "tc"]])
    assert.ok(!r.references.some(id => id.includes("TEST")))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
