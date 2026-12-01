import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"

import {
  extractFrontmatter, parseSimpleYaml, parseMarkdown, parseWorkflow,
  sha256, isDeclaration, guessTypeFromId, guessModuleFromId,
  isLinkId, parseDocIndex,
} from "../lib/parser.js"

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

// ── guessTypeFromId ──────────────────────────────────────────────────────────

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
    ['id: A\ntitle: "x', 2],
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
