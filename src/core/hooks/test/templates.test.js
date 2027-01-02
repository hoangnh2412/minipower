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
import { ownersOf } from "../lib/role-write-guard.js"
import { parseWorkflow } from "../../docgraph/lib/parser.js"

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

test("ADR-047 — TPL-handover: bàn giao vai từ docgraph (§0.1), ghi id người, không ghi tên", () => {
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

// ─── WRK-005 #7 — TPL-workflow.yaml khai đủ trường (#39 criteria · #43 questions · #48 context/closure) ──
//
// Parse file rồi assert CẤU TRÚC — không đếm chuỗi bằng grep: đếm chuỗi pass giả (một dòng comment
// nhắc tên trường cũng làm `grep -c` xanh trong khi khuôn vẫn không khai trường đó).

const WF_TPL = join(TPL, "TPL-workflow.yaml")
/** Khoá cấp workflow — thay đổi ở đây là đổi hợp đồng, workflow:check phải đổi theo. */
const WORKFLOW_KEYS = ["approvals", "closure", "complexity", "context", "feature", "id", "module", "questions", "runs", "status", "steps", "title", "type"]
const CLOSURE_KEYS = ["carries_to", "closed_at", "closed_by", "evidence", "note", "verdict"]
const QUESTION_KEYS = ["answer", "answered_by", "layer", "recommendation", "scope", "text"]
const CRITERION_KEYS = ["expect", "owner", "text", "verify"]
const STEP_KEYS = ["approvals", "criteria", "evidence", "gate", "id", "inputs", "name", "owner", "skill", "status"]

const wfTpl = () => parseWorkflow(WF_TPL, WF_TPL).data
const keysOf = (o) => Object.keys(o).sort()
const isPlainObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v)
const isLine = (v) => typeof v === "string" && v.trim() !== "" && !v.includes("\n")

test("#7 — TPL-workflow.yaml: đúng danh sách khoá cấp workflow, không thừa không thiếu", () => {
  assert.deepEqual(keysOf(wfTpl()), WORKFLOW_KEYS)
})

test("#7 — context là DANH SÁCH DÒNG (không chuỗi nhiều dòng, không map)", () => {
  const { context } = wfTpl()
  assert.ok(Array.isArray(context), "context phải là danh sách")
  assert.ok(context.length >= 2, `context phải có ≥ 2 dòng mẫu, đang ${context.length}`)
  for (const [i, line] of context.entries()) assert.ok(isLine(line), `context[${i}] phải là chuỗi một dòng`)
})

test("#7 — closure là MỘT dạng: map giá trị đơn, không lồng danh sách / object", () => {
  const { closure } = wfTpl()
  assert.ok(isPlainObj(closure), "closure phải là map")
  assert.deepEqual(keysOf(closure), CLOSURE_KEYS)
  for (const [k, v] of Object.entries(closure)) assert.ok(isLine(v), `closure.${k} phải là giá trị đơn một dòng`)
  assert.match(closure.evidence, /^\d{2}-[a-z-]+\.md$/, "closure.evidence trỏ file bước")
})

test("#7 — questions[] đủ 6 trường kể cả recommendation (#43 tiêu chí 5)", () => {
  const { questions } = wfTpl()
  assert.ok(Array.isArray(questions) && questions.length >= 1, "questions phải là danh sách không rỗng")
  for (const [i, q] of questions.entries()) {
    assert.ok(isPlainObj(q), `questions[${i}] phải là object`)
    assert.deepEqual(keysOf(q), QUESTION_KEYS, `questions[${i}] lệch danh sách trường`)
    for (const [k, v] of Object.entries(q)) assert.ok(isLine(v), `questions[${i}].${k} phải là chuỗi một dòng`)
    assert.ok(["business", "technical"].includes(q.layer), `questions[${i}].layer ngoài business | technical`)
    assert.ok(["workflow", "step"].includes(q.scope), `questions[${i}].scope ngoài workflow | step`)
  }
})

test("#7 — steps[]: criteria dạng object + evidence ≡ <id>.md, không còn acceptance", () => {
  const { steps } = wfTpl()
  assert.ok(Array.isArray(steps) && steps.length >= 5)
  const seen = new Set()
  for (const s of steps) {
    assert.ok(isPlainObj(s))
    for (const k of keysOf(s)) {
      assert.ok(STEP_KEYS.includes(k), `steps "${s.id}": khoá lạ "${k}" — khuôn là danh sách khoá được phép`)
      seen.add(k)
    }
    assert.equal(s.acceptance, undefined, `steps "${s.id}": acceptance đã thay bằng criteria`)
    assert.equal(s.evidence, `${s.id}.md`, `steps "${s.id}": evidence phải bằng <id>.md (D5)`)
    assert.ok(Array.isArray(s.criteria) && s.criteria.length >= 1, `steps "${s.id}": criteria phải là danh sách không rỗng`)
    for (const [i, c] of s.criteria.entries()) {
      const at = `steps "${s.id}".criteria[${i}]`
      assert.ok(isPlainObj(c), `${at} phải là object, không phải chuỗi văn xuôi`)
      for (const k of keysOf(c)) assert.ok(CRITERION_KEYS.includes(k), `${at}: khoá lạ "${k}"`)
      for (const [k, v] of Object.entries(c)) assert.ok(isLine(v), `${at}.${k} phải là chuỗi một dòng`)
      assert.ok(isLine(c.text), `${at} thiếu text`)
      const measurable = isLine(c.verify) && isLine(c.expect)
      assert.ok(measurable || c.owner === "human", `${at}: thiếu verify + expect thì BẮT BUỘC owner: human (#39)`)
    }
  }
  assert.deepEqual([...seen].sort(), STEP_KEYS, "khuôn phải khai đủ mọi khoá bước ở ít nhất một bước mẫu")
  assert.ok(
    steps.some((s) => s.criteria.some((c) => isLine(c.verify) && isLine(c.expect))),
    "phải có ≥ 1 criteria mẫu có verify + expect",
  )
  assert.ok(steps.some((s) => s.criteria.some((c) => c.owner === "human")), "phải có ≥ 1 criteria mẫu owner: human")
})

test("#7 — không ký tự | > { } ở vị trí giá trị (C6: không mở rộng parser YAML)", () => {
  readFileSync(WF_TPL, "utf8")
    .split(/\r?\n/)
    .forEach((line, i) => {
      const t = line.trim()
      if (!t || t.startsWith("#")) return
      let v = t.startsWith("- ") ? t.slice(2).trim() : t
      const kv = /^[A-Za-z_][\w-]*:(?:\s+(.*))?$/.exec(v)
      if (kv) v = (kv[1] ?? "").trim()
      const quoted = /^".*"$/.test(v) || /^'.*'$/.test(v)
      if (!quoted) v = v.replace(/\s+#.*$/, "")
      if (!v) return
      const where = `dòng ${i + 1}: ${line.trim()}`
      assert.doesNotMatch(v, /^[|>][+-]?\d*$/, `${where} — chuỗi nhiều dòng, parser không đọc được`)
      assert.doesNotMatch(v, /[{}]/, `${where} — khối { } parser không đọc được; placeholder dùng ( )`)
    })
})

test("#7 — mỗi trường mới có comment giải thích (cùng dòng hoặc khối # ngay trên)", () => {
  const lines = readFileSync(WF_TPL, "utf8").split(/\r?\n/)
  for (const key of [...new Set([...WORKFLOW_KEYS, ...CLOSURE_KEYS, ...QUESTION_KEYS, ...CRITERION_KEYS, ...STEP_KEYS])]) {
    const re = new RegExp(`^\\s*(?:- )?${key}:`)
    const at = lines.findIndex((l) => re.test(l))
    assert.ok(at >= 0, `khuôn không khai trường ${key}`)
    const sameLine = /\s#\s*\S/.test(lines[at])
    const above = (lines[at - 1] ?? "").trim().startsWith("#")
    assert.ok(sameLine || above, `trường ${key} (dòng ${at + 1}) chưa có comment giải thích`)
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

// ─── #52 — khuôn giao bước cho vai nào thì vai đó phải GHI ĐƯỢC file bằng chứng của bước ──
//
// Lớp lỗi bắt được: `TPL-workflow.yaml` khai `owner: project-manager` cho `06-selfcheck` /
// `07-evident`, nhưng `roles[project-manager].writes` không có mẫu nào khớp hai file đó ⇒ giao bước
// cho vai thật thì `role-write-guard` chặn ghi chính file bằng chứng của bước (vai là chặn-mặc-định).
// Lối thoát duy nhất còn chạy được là agent chính tự ghi — đúng vùng mù gốc của #52.
// Test này canh MỌI bước của khuôn, nên bước thêm sau này cũng không lọt lại lớp lỗi đó.

test("#52 — mọi bước của TPL-workflow.yaml: owner ghi được file bằng chứng `<id>.md` của chính bước", () => {
  const steps = wfTpl().steps
  assert.ok(Array.isArray(steps) && steps.length >= 5, `khuôn phải có ≥ 5 bước, đang ${steps?.length}`)
  const sai = []
  for (const s of steps) {
    const owners = ownersOf(`workflows/WF-202601011200-x/${s.id}.md`)
    if (!owners.includes(s.owner)) {
      sai.push(`${s.id}.md: khuôn giao "${s.owner}" nhưng vùng ghi cho [${owners.join(", ") || "KHÔNG VAI NÀO"}]`)
    }
  }
  assert.deepEqual(sai, [], `khuôn giao bước cho vai không ghi nổi file bằng chứng của bước:\n  ${sai.join("\n  ")}`)
})
