/**
 * Golden test — templates (ADR-020 §8 #8 · ADR-037 E3 · ADR-047 đợt 3).
 */

import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync, existsSync } from "node:fs"
import { join } from "node:path"

import { DOC_PATHS, DOC_SCOPE } from "../lib/rules.js"
import { PROFILE_VERSION } from "../lib/profile-guard.js"
import { CORE } from "../lib/skill-catalog.js"

/** Mọi template DOC + TPL ở `src/core/templates/` (ADR-047). */
const TPL = join(CORE, "templates")

function docFile(fname) {
  assert.match(fname, /^DOC-\d{2}/)
  const p = join(TPL, fname)
  assert.ok(existsSync(p), `thiếu templates/${fname}`)
  return p
}

function readDoc(fname) {
  return readFileSync(docFile(fname), "utf8")
}

const TWO_LEVEL = [
  "DOC-06-srs.md",
  "DOC-08-sad.md",
  "DOC-13-nfr.md",
  "DOC-15-project-plan.md",
  "DOC-16-test-strategy.md",
  "DOC-17-deployment-guide.md",
]

test("#8 — 6 DOC nặng có nhãn「lõi ▸ full」", () => {
  for (const f of TWO_LEVEL) {
    const text = readDoc(f)
    assert.match(text, /lõi\s*[▸►]\s*full|「lõi/, `${f}: thiếu nhãn 2 mức`)
  }
})

test("#8 — DOC-17 mục lõi không phải ▸ full", () => {
  const text = readDoc("DOC-17-deployment-guide.md")
  for (const must of ["Rollback", "Prerequisite"]) {
    const re = new RegExp(must, "i")
    assert.match(text, re, `DOC-17: phải có "${must}"`)
  }
  assert.match(text, /[Hh]ealth/, 'DOC-17: phải có health check')
})

test("#8 — DOC-19 có chỗ đứng theo module: design/{module}/ (doc_scope = module)", () => {
  assert.equal(DOC_SCOPE["19"], "module", "tiền đề: DOC-19 là DOC theo module")
  assert.equal(DOC_PATHS["19"], "design/{module}/")
  assert.ok(existsSync(join(CORE, "surface-skeleton", "design", "README.md")), "thiếu surface design/")
})

test("#8 — mọi DOC scope=module có chỗ sống trong cây module (file feature hoặc folder module)", () => {
  const moduleDocs = Object.entries(DOC_SCOPE)
    .filter(([, s]) => s === "module")
    .map(([d]) => d)
  for (const d of moduleDocs) {
    const p = DOC_PATHS[d]
    const m = /^docs\/\{module\}\/\*\/([a-z]+\.md)$/.exec(p)
    if (m) {
      assert.ok(existsSync(join(CORE, "docs-skeleton", "_template", "feature", m[1])), `_template/feature/ thiếu ${m[1]} (DOC-${d})`)
    } else {
      assert.match(p, /^[a-z]+\/\{module\}\/$/, `DOC-${d}: mẫu module lạ "${p}"`)
    }
  }
})

// ─── ADR-047 đợt 3 — 6 template mới, khuôn đúng nháp §0.1 · §0.6–§0.9 · §0.12 ──

const fmOf = (text) => (/^---\r?\n([\s\S]*?)\r?\n---/.exec(text) || [])[1] || ""
const fmKeys = (fm) => [...fm.matchAll(/^([a-z_]+):/gm)].map((m) => m[1])
const readTpl = (f) => readFileSync(join(TPL, f), "utf8")

test("ADR-047 — 6 template mới tồn tại; TPL-meeting-minutes đã thay bằng TPL-meeting-note", () => {
  for (const f of [
    "TPL-doc-index.md",
    "TPL-link.md",
    "TPL-meeting-note.md",
    "TPL-lesson.md",
    "TPL-platform-gap.md",
    "TPL-handover.md",
  ]) {
    assert.ok(existsSync(join(TPL, f)), `thiếu templates/${f}`)
    assert.doesNotMatch(readTpl(f), /\[(?:OK|REVIEW)\]/, `${f}: còn tag nháp`)
  }
  assert.ok(!existsSync(join(TPL, "TPL-meeting-minutes.md")), "TPL-meeting-minutes phải đã xoá")
})

test("ADR-047 — TPL-doc-index: khuôn đầu mục (§0.12)", () => {
  const fm = fmOf(readTpl("TPL-doc-index.md"))
  assert.deepEqual(fmKeys(fm), ["kind", "title", "writer_default", "sections"])
  assert.match(fm, /^kind: doc-index$/m)
  for (const k of ["file", "title", "writer", "due", "status"]) {
    assert.match(fm, new RegExp(`^\\s+(?:- )?${k}: \\S`, "m"), `sections[] thiếu ${k}`)
  }
  assert.match(fm, /todo \| writing \| done/, "phải khai ba trạng thái mục")
})

test("ADR-047 — TPL-link: đủ trường sổ link (§0.7), có nhật ký thay đổi", () => {
  const text = readTpl("TPL-link.md")
  assert.deepEqual(fmKeys(fmOf(text)), [
    "id",
    "kind",
    "title",
    "url",
    "provider",
    "received_from",
    "owner_external",
    "teams",
    "access",
    "module",
    "feature",
    "used_by",
    "status",
    "added_by",
    "added_at",
    "last_checked",
    "snapshot",
  ])
  assert.match(fmOf(text), /^id: LNK-\d{3}$/m)
  assert.match(fmOf(text), /^kind: link$/m)
  assert.match(text, /^## Nhật ký thay đổi$/m)
})

test("ADR-047 — TPL-meeting-note: frontmatter + 8 mục (§0.6), có visibility (§16)", () => {
  const text = readTpl("TPL-meeting-note.md")
  assert.deepEqual(fmKeys(fmOf(text)), [
    "id",
    "kind",
    "type",
    "chair",
    "date",
    "duration_min",
    "teams",
    "visibility",
    "module",
    "workflow",
    "status",
  ])
  assert.match(fmOf(text), /^id: MTG-\d{4}-\d{2}-\d{2}-\d{2}\s/m)
  assert.match(fmOf(text), /^kind: meeting$/m)
  assert.match(fmOf(text), /internal\|client/)
  const heads = [...text.matchAll(/^## (\d+)\. /gm)].map((m) => Number(m[1]))
  assert.deepEqual(heads, [1, 2, 3, 4, 5, 6, 7, 8])
})

test("ADR-047 — TPL-lesson / TPL-platform-gap: khối một mục đúng khuôn (§0.8, §0.9)", () => {
  const lesson = readTpl("TPL-lesson.md")
  assert.match(lesson, /^## LSN-\d{3} · \d{4}-\d{2}-\d{2} · open$/m)
  for (const k of ["Bối cảnh", "Sai", "Làm đúng", "Skill liên quan", "Đã đưa vào skill"]) {
    assert.match(lesson, new RegExp(`^- ${k}: `, "m"), `TPL-lesson thiếu dòng "${k}"`)
  }
  assert.match(lesson, /retired/, "phải nêu vòng đời open → retired")
  const gap = readTpl("TPL-platform-gap.md")
  assert.match(gap, /^## PG-\d{3} · \d{4}-\d{2}-\d{2} · open$/m)
  for (const k of ["Cần", "Platform", "Đã tự viết", "Đề xuất cho platform", "Trạng thái"]) {
    assert.match(gap, new RegExp(`^- ${k}: `, "m"), `TPL-platform-gap thiếu dòng "${k}"`)
  }
})

test("ADR-047 — TPL-handover: bàn giao vai từ doc-graph (§0.1), ghi id người, không ghi tên", () => {
  const text = readTpl("TPL-handover.md")
  const fm = fmOf(text)
  assert.deepEqual(fmKeys(fm), ["kind", "role", "from", "to", "effective_from", "decision", "status"])
  assert.match(fm, /^kind: handover$/m)
  assert.match(fm, /^from: ou_/m, "from là id người trong members.json")
  assert.match(fm, /^decision: DEC-/m)
  for (const h of ["Bước workflow đang mở", "Câu hỏi còn mở", "Link", "Bài học `open`"]) {
    assert.match(text, new RegExp(`^## \\d+\\. ${h}`, "m"), `thiếu mục "${h}"`)
  }
})

test("#8 — mọi file TPL-* đều được liệt kê trong templates/README.md", () => {
  const readme = readFileSync(join(TPL, "README.md"), "utf8")
  const tplFiles = readdirSync(TPL).filter((f) => f.startsWith("TPL-") && f.endsWith(".md"))
  assert.ok(tplFiles.length >= 4, "phải có ít nhất vài TPL để test có nghĩa")
  for (const f of tplFiles) {
    assert.match(readme, new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `README thiếu ${f}`)
  }
})

test("#8 — TPL-agent-profile khai đúng schema hiện hành", () => {
  const text = readFileSync(join(TPL, "TPL-agent-profile.md"), "utf8")
  assert.match(text, new RegExp(`schema v${PROFILE_VERSION}`), "tiêu đề schema lệch code")
  assert.match(text, /"version": 3/, "ví dụ JSON phải là v3")
  assert.match(text, /"docs_provider"/)
  assert.match(text, /"tasks_provider"/)
  assert.match(text, /"chat_provider"/)
  assert.match(text, /"code_provider"/)
  assert.match(text, /profile\.user\.json/, "tách identity local")
})

test("#8 — khuôn AGENTS.md là khung; mẫu đã điền tách file; file render không trỏ hai file nguồn", () => {
  const text = readFileSync(join(TPL, "TPL-agent-profile.md"), "utf8")
  assert.match(text, /SAMPLE-agents\.md/)
  const raw = text.split("<!-- BEGIN template: agents-md -->")[1]?.split("<!-- END template: agents-md -->")[0]
  assert.ok(raw, "thiếu marker template: agents-md")
  const body = raw.replace(/^\n*````markdown\n/, "").replace(/\n````\s*$/, "")
  assert.ok(!body.includes("SAMPLE-agents"), "khối render không được trỏ file mẫu")
  assert.ok(!body.includes("TPL-agent-profile"), "khối render không được trỏ file khuôn")
  assert.match(body, /\{project_name\}/)
  assert.match(body, /\{surfaces\}/)
  assert.match(body, /Bề mặt đang có: `\{surfaces\}`/)
  assert.match(body, /backend\/src\//)
  const blanks = body.split("_(điền)_").length - 1
  assert.ok(blanks > 0 && blanks <= 20, `ô _(điền)_ = ${blanks}, init phải để lại nội dung đã viết`)
  const bodyLines = body.split("\n")
  assert.ok(bodyLines.length >= 200 && bodyLines.length <= 300, `khối render ${bodyLines.length} dòng`)
  const sample = readFileSync(join(TPL, "SAMPLE-agents.md"), "utf8")
  const lines = sample.split("\n")
  assert.ok(lines.length >= 200 && lines.length <= 300, `mẫu ${lines.length} dòng, cần 200–300`)
  assert.ok(!sample.includes("SAMPLE-agents"))
  assert.ok(!sample.includes("TPL-agent-profile"))
  assert.ok(!sample.includes("{project_name}"))
  assert.match(sample, /Bề mặt đang có: `docs, backend`/)
  for (const h of [
    "## 0. Metadata",
    "## 1. Tổng quan",
    "## 2. Bắt đầu làm việc từ đâu",
    "## 3. Quy tắc",
    "## 4. Nguyên tắc",
    "## 5. Quy ước",
    "## 6. Cổng quyết định",
    "## 7. Bảo mật",
    "## 8. Definition of Done",
  ]) {
    assert.ok(body.includes(h), `khuôn thiếu ${h}`)
    assert.ok(sample.includes(h), `mẫu thiếu ${h}`)
  }
})
