/**
 * Golden test — skeleton dự án đích (ADR-020 QĐ-2 · ADR-035 · ADR-047 đợt 3).
 *
 * Cây dự án theo docgraph: `assets/{client,survey,meeting-note,links,archive}` · `workflows/`
 * · `docs/{_shared,_governance,_template}` · `delivery/` · `memory/agents/`. Cây cũ `00–06`, (nhắc tên cũ có chủ đích: test canh cây cũ đã gỡ)
 * `brainstorm/`, `assets/public|internal` đã bỏ. ADR-035: memory phẳng (không phase/),
 * không overview.md, không memory/tasks/.
 */

import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { CORE, ROOT } from "../lib/skill-catalog.js"
import { DOC_PATHS, DOC_SCOPE, PROJECT_SURFACES, ROLES, RULES } from "../lib/rules.js"

const PROJECT_SKELETON = join(CORE, "project-skeleton")
const DOCS_SKELETON = join(CORE, "docs-skeleton")
const SURFACE_SKELETON = join(CORE, "surface-skeleton")
const MEMORY = join(PROJECT_SKELETON, "memory")

const FORBIDDEN_PHASE_DIRS = [
  "discovery",
  "requirements",
  "architecture",
  "planning",
  "delivery",
  "change-control",
  "tasks",
]

/** Tài liệu dùng chung — mỗi tài liệu một folder có `_index.md` (nháp §0.12). */
const SHARED_WITH_INDEX = [
  "vision",
  "stakeholder",
  "brd",
  "nfr",
  "sad",
  "integration",
  "api",
  "db",
  "wbs",
  "project-plan",
  "deploy",
  "runbook",
  "guide/user-guide",
  "guide/admin-guide",
]
/** Mỗi mục một file — không cần `_index.md`, chỉ README ngắn. */
const SHARED_NO_INDEX = ["adr", "incidents", "changes", "presales"]
const FEATURE_FILES = ["br.md", "uc.md", "fr.md", "ac.md", "nfr.md", "sad.md", "tc.md"]
/** Khuôn file tầng module (`docs/{module}/`) — README + 6 file module-level (WRK-005 #46-B · #61). */
const MODULE_FILES = ["README.md", "api.md", "brd.md", "brq.md", "db.md", "nfr.md", "sad.md"]

/** Frontmatter thô giữa hai dòng `---`. */
const fmOf = (text) => (/^---\r?\n([\s\S]*?)\r?\n---/.exec(text) || [])[1] || ""

/**
 * Bỏ số mục ở đầu tiêu đề — kể cả mục tách bằng **hậu tố chữ** (`5a.`, `6a.` của BRD #44).
 * Áp cho cả hai phía khi so tiêu đề `## N.` của DOC template với `title` trong `_index.md`:
 * số mục đã nằm ở tên file `NN-slug.md`, không bắt `title` phải chép lại.
 */
const stripSectionNum = (s) => s.replace(/^\s*\d+[a-z]?\.\s*/, "").trim()

test("project-skeleton — đủ nhánh cây docgraph + FAQ (exit init §SKILL.md)", () => {
  for (const p of [
    "README.md",
    "FAQ.md",
    "INIT.md",
    "memory/agents/README.md",
    "workflows/README.md",
    "delivery/README.md",
    "assets/README.md",
  ]) {
    assert.ok(existsSync(join(PROJECT_SKELETON, p)), `thiếu project-skeleton/${p}`)
  }
})

test("ADR-047 — assets/ đúng 5 folder, mỗi folder một README; không còn public/internal", () => {
  const dirs = readdirSync(join(PROJECT_SKELETON, "assets"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
  assert.deepEqual(dirs, ["archive", "client", "links", "meeting-note", "survey"])
  for (const d of dirs) {
    assert.ok(existsSync(join(PROJECT_SKELETON, "assets", d, "README.md")), `thiếu assets/${d}/README.md`)
  }
})

// nhắc tên cũ có chủ đích: test canh cây cũ 00–06 và brainstorm/ đã gỡ
test("ADR-047 — cây cũ đã gỡ: không 00-governance…06-changes, brainstorm, assets/public|internal", () => {
  const docsDirs = readdirSync(DOCS_SKELETON, { withFileTypes: true }).filter((d) => d.isDirectory())
  assert.deepEqual(
    docsDirs.filter((d) => /^0[0-6]-/.test(d.name)).map((d) => d.name),
    [],
    "docs-skeleton còn folder cây cũ 00–06",
  )
  assert.ok(!existsSync(join(PROJECT_SKELETON, "brainstorm")), "project-skeleton còn brainstorm/") // nhắc tên cũ có chủ đích: canh folder đã gỡ
  for (const d of ["public", "internal"]) {
    assert.ok(!existsSync(join(PROJECT_SKELETON, "assets", d)), `project-skeleton còn assets/${d}/`)
  }
  for (const f of ["README.md", "INIT.md", "FAQ.md"]) {
    const text = readFileSync(join(PROJECT_SKELETON, f), "utf8")
    assert.doesNotMatch(text, /brainstorm\//, `${f} còn nhắc brainstorm/`) // nhắc tên cũ có chủ đích: canh lời cũ
    assert.doesNotMatch(text, /assets\/(?:public|internal)/, `${f} còn nhắc assets/public|internal`)
  }
})

test("ADR-047 — docs-skeleton đúng ba folder đặc biệt _shared · _governance · _template", () => {
  const dirs = readdirSync(DOCS_SKELETON, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
  assert.deepEqual(dirs, ["_governance", "_shared", "_template"], "cây docs/ lệch — không cắt folder theo cấu hình")
})

test("ADR-047 — _shared: tài liệu có _index.md theo khuôn TPL-doc-index; folder không index có README", () => {
  const roleIds = new Set(ROLES.map((r) => r.id))
  for (const doc of SHARED_WITH_INDEX) {
    const p = join(DOCS_SKELETON, "_shared", ...doc.split("/"), "_index.md")
    assert.ok(existsSync(p), `thiếu _shared/${doc}/_index.md`)
    const fm = fmOf(readFileSync(p, "utf8"))
    assert.match(fm, /^kind: doc-index$/m, `${doc}: kind phải là doc-index`)
    assert.match(fm, /^title: \S/m, `${doc}: thiếu title`)
    const writer = (/^writer_default: (\S+)/m.exec(fm) || [])[1]
    assert.ok(roleIds.has(writer), `${doc}: writer_default "${writer}" không phải id vai`)
    assert.match(fm, /^sections:/m, `${doc}: thiếu sections`)
    assert.doesNotMatch(fm, /^\s+due:/m, `${doc}: skeleton chưa có due`)
    for (const m of fm.matchAll(/^\s+status: (\S+)/gm)) {
      assert.equal(m[1], "todo", `${doc}: mục mới phải status todo`)
    }
  }
  for (const doc of SHARED_NO_INDEX) {
    assert.ok(existsSync(join(DOCS_SKELETON, "_shared", doc, "README.md")), `thiếu _shared/${doc}/README.md`)
    assert.ok(!existsSync(join(DOCS_SKELETON, "_shared", doc, "_index.md")), `_shared/${doc}/ không cần _index.md`)
  }
})

test("ADR-047 — _index.md: sections lấy đúng tiêu đề ## của DOC template tương ứng", () => {
  const pairs = { brd: "DOC-03-brd.md", sad: "DOC-08-sad.md", db: "DOC-11-data-model.md" }
  for (const [doc, tpl] of Object.entries(pairs)) {
    const want = readFileSync(join(CORE, "templates", tpl), "utf8")
      .split(/\r?\n/)
      .filter((l) => l.startsWith("## "))
      .map((l) => stripSectionNum(l.slice(3)))
    const fm = fmOf(readFileSync(join(DOCS_SKELETON, "_shared", doc, "_index.md"), "utf8"))
    const got = [...fm.matchAll(/^\s+title: (.+)$/gm)].map((m) => stripSectionNum(m[1]))
    assert.deepEqual(got, want, `${doc}: sections lệch tiêu đề ## của ${tpl}`)
  }
})

test("ADR-047 — writer_default của _index.md có trong writes của đúng vai (một nguồn, hai chỗ khớp nhau)", () => {
  for (const doc of SHARED_WITH_INDEX) {
    const fm = fmOf(readFileSync(join(DOCS_SKELETON, "_shared", ...doc.split("/"), "_index.md"), "utf8"))
    const writer = (/^writer_default: (\S+)/m.exec(fm) || [])[1]
    const role = ROLES.find((r) => r.id === writer)
    assert.ok(role, `${doc}: writer_default lạ`)
    assert.ok(
      role.writes.includes(`docs/_shared/${doc}/**`),
      `${doc}: vai ${writer} thiếu writes "docs/_shared/${doc}/**"`,
    )
  }
})

test("ADR-047 — _template/feature/ đủ 7 file, frontmatter theo convention docgraph", () => {
  for (const f of FEATURE_FILES) {
    const p = join(DOCS_SKELETON, "_template", "feature", f)
    assert.ok(existsSync(p), `thiếu _template/feature/${f}`)
    const fm = fmOf(readFileSync(p, "utf8"))
    for (const key of ["id", "kind", "module", "feature", "version", "status", "traces"]) {
      assert.match(fm, new RegExp(`^${key}:`, "m"), `${f}: frontmatter thiếu ${key}`)
    }
    const kind = (/^kind: (\S+)/m.exec(fm) || [])[1]
    assert.match(fm, new RegExp(`^id: "\\{MOD\\}-${kind}-NNN"$`, "m"), `${f}: id phải là {MOD}-${kind}-NNN`)
    assert.match(fm, /^status: draft$/m, `${f}: status khởi đầu là draft`)
  }
})

test("WRK-005 #46-B — _template/module/ đủ 5 file; README là cửa vào module, không chép nội dung", () => {
  const dir = join(DOCS_SKELETON, "_template", "module")
  assert.deepEqual(readdirSync(dir).sort(), MODULE_FILES, "_template/module/ phải đủ README + sad + db + api + nfr")
  const readme = readFileSync(join(dir, "README.md"), "utf8")
  assert.equal(fmOf(readme), "", "README module không khai frontmatter (không phải artifact truy vết)")
  assert.match(readme, /^## 2\. Sổ feature$/m, "README module phải có sổ feature — nguồn đối chiếu của thư mục feature")
  assert.match(readme, /doc-readme-copy/, "README module phải nhắc luật C6: README trỏ, không chép")
  assert.match(readme, /không chứa gì/, "README module phải nói rõ cái gì KHÔNG viết ở đây")
  for (const f of MODULE_FILES.filter((f) => f !== "README.md")) {
    assert.match(readme, new RegExp(`\`${f.replace(".", "\\.")}\``), `README module thiếu bản đồ tới \`${f}\``)
  }
})

test("WRK-005 #46-B — _template/module/sad.md khớp khung SAD 10 mục (rules.json → document_frames)", () => {
  const frame = RULES.document_frames.documents.sad
  const hs = readFileSync(join(DOCS_SKELETON, "_template", "module", "sad.md"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^#{2,3} /.test(l))
    // tách số mục khỏi tiêu đề đúng như `checker.js → headings()`: dấu `.` sau số là tuỳ chọn
    .map((l) => {
      const raw = l.replace(/^#+\s+/, "").replace(/\s*▸\s*full\s*$/i, "").trim()
      const m = /^(\d+(?:\.\d+)?[a-z]?)\s*[.)]?\s+(.*)$/.exec(raw)
      return m ? `${m[1]} ${m[2].trim()}` : raw
    })
  const want = frame.sections.flatMap((s) => [s, ...(s.subsections || [])]).map((s) => `${s.n} ${s.title}`)
  assert.deepEqual(hs, want, "khuôn module/sad.md lệch khung — luật doc-section-missing sẽ FAIL khi copy ra docs/{module}/")
  // nhắc khung cũ có chủ đích: canh tiêu đề mục tự chế không quay lại
  assert.doesNotMatch(
    readFileSync(join(DOCS_SKELETON, "_template", "module", "sad.md"), "utf8"),
    /^## \d+\. Các góc nhìn kiến trúc/m,
    "khuôn module/sad.md còn mục của khung cũ",
  )
})

test("WRK-005 #46-B · F7 — _template/project/section.md: khuôn một mục tầng dự án, không khai id", () => {
  const text = readFileSync(join(DOCS_SKELETON, "_template", "project", "section.md"), "utf8")
  const fm = fmOf(text)
  assert.ok(fm, "section.md phải có frontmatter tối thiểu")
  assert.doesNotMatch(fm, /^id:/m, "file mục không khai id — khai rồi thì ID khác loại trong bảng mất khỏi graph (#44 F7)")
  assert.doesNotMatch(fm, /^(writer|status|due|title):/m, "writer / status / due / title thuộc `_index.md`, không khai lại")
  assert.match(text, /^# NN — /m, "tiêu đề mục phải là `# NN — {Tiêu đề}`")
  assert.match(text, /_index\.md/, "phải nói rõ writer lấy từ `_index.md`")
  assert.match(text, /05a/, "phải nêu quy ước hậu tố chữ cho mục cần nhiều file")
  assert.match(text, /không thư mục con|không phải cấu trúc hợp lệ/, "phải cấm thư mục con dưới tài liệu dự án")
})

test("WRK-005 F3 — nfr.md module-level thuộc BA: rules.json · AGENTS.md § fan-out · docs-skeleton/README.md khớp nhau", () => {
  const owners = ROLES.filter((r) => r.writes.includes("docs/*/nfr.md")).map((r) => r.id)
  assert.deepEqual(owners, ["business-analyst"], "rules.json: docs/*/nfr.md phải thuộc đúng một vai — business-analyst")

  const bullet = readFileSync(join(ROOT, "AGENTS.md"), "utf8")
    .split(/\r?\n/)
    .find((l) => l.includes("**Theo module**"))
  assert.ok(bullet, "AGENTS.md: thiếu gạch đầu dòng fan-out «Theo module»")
  const saScope = (/SA chỉ sửa phần của SA \(([^)]*)\)/.exec(bullet) || [])[1]
  assert.ok(saScope, "AGENTS.md § fan-out: không đọc được vùng ghi của SA")
  assert.doesNotMatch(saScope, /nfr/i, "AGENTS.md § fan-out: nfr.md không thuộc vùng SA (owner là BA)")
  assert.match(bullet, /`nfr\.md` → \*\*BA\*\*/, "AGENTS.md § fan-out phải nêu owner nfr.md là BA")

  const row = readFileSync(join(DOCS_SKELETON, "README.md"), "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith("| `{module}/`"))
  assert.ok(row, "docs-skeleton/README.md: thiếu dòng bảng `{module}/`")
  assert.match(row, /BA \(nfr\)/, "docs-skeleton/README.md: owner nfr.md phải là BA")
  assert.doesNotMatch(row, /SA \([^)]*nfr/, "docs-skeleton/README.md: nfr.md không thuộc SA")
})

test("ADR-047 — doc_paths khớp cây skeleton (DOC dự án có folder, DOC module có file trong _template)", () => {
  assert.deepEqual(Object.keys(DOC_PATHS).sort(), Object.keys(DOC_SCOPE).sort(), "doc_paths phải phủ đúng các DOC của doc_scope")
  for (const [doc, pattern] of Object.entries(DOC_PATHS)) {
    const isModule = DOC_SCOPE[doc] === "module"
    assert.equal(pattern.includes("{module}"), isModule, `DOC-${doc}: có {module} ⇔ doc_scope = module`)
    if (!isModule) {
      assert.match(pattern, /^docs\/_shared\/[a-z-]+\/$/, `DOC-${doc}: DOC dự án phải ở docs/_shared/<tài liệu>/`)
      assert.ok(existsSync(join(DOCS_SKELETON, pattern.replace(/^docs\//, ""))), `DOC-${doc}: skeleton thiếu ${pattern}`)
    } else if (pattern.startsWith("docs/")) {
      const m = /^docs\/\{module\}\/\*\/([a-z]+\.md)$/.exec(pattern)
      assert.ok(m, `DOC-${doc}: mẫu module lạ "${pattern}"`)
      assert.ok(FEATURE_FILES.includes(m[1]), `DOC-${doc}: _template/feature/ thiếu ${m[1]}`)
    } else {
      const surface = pattern.split("/")[0]
      assert.ok(PROJECT_SURFACES.some((s) => s.path === surface), `DOC-${doc}: ${surface}/ không phải bề mặt khai`)
      assert.ok(existsSync(join(SURFACE_SKELETON, surface, "README.md")), `DOC-${doc}: thiếu surface-skeleton/${surface}/`)
    }
  }
})

test("ADR-047 — surface-skeleton có design/ · data/ · ops/ (ops có cây con nháp §11)", () => {
  for (const s of ["design", "data", "ops"]) {
    assert.ok(existsSync(join(SURFACE_SKELETON, s, "README.md")), `thiếu surface-skeleton/${s}/README.md`)
  }
  for (const sub of ["ci", "infra", "deploy", "env", "monitoring", "security", "backup", "db", "scripts"]) {
    assert.ok(existsSync(join(SURFACE_SKELETON, "ops", sub, "README.md")), `thiếu ops/${sub}/README.md`)
  }
})

test("ADR-035 — memory phẳng: decision-log + open-questions + memory.md.example", () => {
  assert.ok(existsSync(join(MEMORY, "decision-log.md")), "thiếu memory/decision-log.md")
  assert.ok(existsSync(join(MEMORY, "open-questions.md")), "thiếu memory/open-questions.md")
  assert.ok(existsSync(join(MEMORY, "memory.md.example")), "thiếu memory/memory.md.example")
  assert.ok(existsSync(join(MEMORY, "doc-debt.md")), "thiếu memory/doc-debt.md")
  assert.ok(existsSync(join(MEMORY, "profile.user.json.example")))
  const example = readFileSync(join(MEMORY, "memory.md.example"), "utf8")
  assert.match(example, /decision-log\.md/)
  assert.match(example, /open-questions\.md/)
  assert.match(example, /Nhắc việc/)
  assert.match(example, /Hiện trạng/)
  const gi = readFileSync(join(MEMORY, ".gitignore"), "utf8")
  assert.match(gi, /^memory\.md$/m)
  assert.doesNotMatch(gi, /agents/, "memory/agents/ phải được commit (bài học dùng chung cả đội)")
  // nhắc tên cũ có chủ đích: canh mẫu kho trace SQLite cũ (khái niệm đã bỏ — docgraph + workflows/ thay) không quay lại
  assert.doesNotMatch(gi, /trace/, "memory/.gitignore không còn mẫu kho trace cũ")
})

test("ADR-047 đợt 4 — .gitignore gốc dự án: dữ liệu theo máy (agent theo vai, .minipower/) không commit", () => {
  const gi = readFileSync(join(PROJECT_SKELETON, ".gitignore"), "utf8")
  const lines = gi.split(/\r?\n/)
  for (const p of [".agents/", ".minipower/", ".claude/agents/minipower-agent-*.md", ".opencode/agents/minipower-agent-*.md"]) {
    assert.ok(lines.includes(p), `thiếu mẫu ${p}`)
  }
  assert.match(gi, /^# .*theo máy/m, "comment nêu lý do")
  assert.ok(!lines.some((l) => /^(memory|docs|workflows|assets|delivery)\b/.test(l)), "không ignore cây tài liệu / memory đội")
})

test(".gitignore gốc dự án: link skill minipower-* của từng client (skillsRel trong cli/clients.json); settings hook không ignore", () => {
  const lines = readFileSync(join(PROJECT_SKELETON, ".gitignore"), "utf8").split(/\r?\n/)
  const clients = Object.values(JSON.parse(readFileSync(join(ROOT, "cli", "clients.json"), "utf8")))
  assert.ok(clients.length >= 3, "tiền đề: có đủ client trong cli/clients.json")
  for (const c of clients) {
    // không `/` cuối: link trên macOS / Linux là symlink — mẫu `…/` chỉ khớp thư mục thật
    assert.ok(lines.includes(`${c.skillsRel}/minipower-*`), `${c.id}: thiếu mẫu ${c.skillsRel}/minipower-*`)
  }
  for (const rel of [".claude/settings.json", ".cursor/hooks.json", ".claude", ".cursor"]) {
    assert.ok(!lines.some((l) => l === rel || l === `${rel}/`), `${rel} portable (lệnh hook tương đối .minipower/core) — không ignore`)
  }
})

test("ADR-035 — cấm memory/{phase}/, memory/tasks/, overview.md", () => {
  for (const name of FORBIDDEN_PHASE_DIRS) {
    assert.ok(!existsSync(join(MEMORY, name)), `không được còn memory/${name}/`)
  }
})

test("ADR-020 #6 — memory/doc-debt.md ở GỐC memory", () => {
  const p = join(MEMORY, "doc-debt.md")
  assert.ok(existsSync(p), "thiếu memory/doc-debt.md")
  const text = readFileSync(p, "utf8")
  assert.match(text, /[Đđ]iều kiện duyệt bước bàn giao/, "phải nêu điều kiện duyệt bước bàn giao")
})

test("ADR-020 #6 — assets/archive/ có README kèm cột độ tin cậy (Q5)", () => {
  const p = join(PROJECT_SKELETON, "assets", "archive", "README.md")
  assert.ok(existsSync(p), "thiếu assets/archive/README.md")
  const text = readFileSync(p, "utf8")
  for (const level of ["còn đúng", "nghi ngờ", "đã lỗi thời"]) {
    assert.match(text, new RegExp(level), `archive README thiếu mức tin cậy "${level}"`)
  }
  assert.match(text, /không phải artifact/i, "phải nói rõ archive KHÔNG phải artifact")
})

test("INIT.md — có README chuẩn cho folder chưa dùng (QĐ-2) + migrate ADR-035", () => {
  const text = readFileSync(join(PROJECT_SKELETON, "INIT.md"), "utf8")
  assert.match(text, /chưa điền/i, "INIT.md phải định nghĩa README cho folder rỗng")
  assert.match(text, /doc-debt/, "README folder rỗng phải trỏ về sổ nợ")
  assert.match(text, /không cắt theo cấu hình|không.*cắt folder/i, "INIT.md phải nói rõ copy đủ khung, không cắt folder")
  assert.match(text, /memory\.md\.example|decision-log\.md/, "INIT phải mô tả memory phẳng ADR-035")
})

test("ADR-044 · ADR-047 — docs-skeleton có _governance/lessons.md (sổ bài học retro, khuôn TPL-lesson)", () => {
  const p = join(DOCS_SKELETON, "_governance", "lessons.md")
  assert.ok(existsSync(p), "thiếu _governance/lessons.md")
  const text = readFileSync(p, "utf8")
  assert.match(text, /TPL-lesson/, "lessons.md phải trỏ khuôn TPL-lesson")
  assert.match(text, /^## LSN-NNN · YYYY-MM-DD · open$/m, "lessons.md thiếu khuôn tiêu đề mục")
  for (const k of ["Bối cảnh", "Sai", "Làm đúng", "Skill liên quan", "Đã đưa vào skill"]) {
    assert.match(text, new RegExp(`^- ${k}: `, "m"), `lessons.md thiếu dòng "${k}"`)
  }
  assert.match(text, /retired/, "lessons.md phải nêu vòng đời open → retired")
  for (const f of ["business-glossary.md", "doc-versioning.md"]) {
    assert.ok(existsSync(join(DOCS_SKELETON, "_governance", f)), `thiếu _governance/${f}`)
  }
  const readme = readFileSync(join(DOCS_SKELETON, "README.md"), "utf8")
  assert.match(readme, /lessons\.md/, "docs-skeleton/README.md phải trỏ tới lessons.md")
})

test("ADR-035 — DOC-06/14/15 không dùng làm task board; tasks=none → việc theo dõi ngoài DOC", () => {
  const srs = readFileSync(join(CORE, "templates", "DOC-06-srs.md"), "utf8")
  assert.match(srs, /Không.*task board|không dùng SRS làm task board/i)
  assert.match(srs, /tasks_provider|workflows\/|artifact/i)
  const wbs = readFileSync(join(CORE, "templates", "DOC-14-wbs-estimate.md"), "utf8")
  assert.match(wbs, /tasks_provider|workflows\/|artifact/i)
  const plan = readFileSync(join(CORE, "templates", "DOC-15-project-plan.md"), "utf8")
  assert.match(plan, /không.*board/i)
})
