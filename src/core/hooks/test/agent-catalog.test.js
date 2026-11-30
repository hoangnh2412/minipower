/**
 * Catalog agent theo vai (ADR-047 QĐ-2, QĐ-3 — đợt 4): `src/agents/minipower-agent-{vai}/`.
 *
 * Luật agent nằm trong `agentProblems()` — hàm thuần trên một thư mục agents + tập tên vai, nên
 * chứng minh được nó FAIL thật bằng thư mục tạm có agent giả (test cuối file), không chỉ "xanh
 * trên repo thật". Phần cứng của vai (skill, vùng ghi…) canh ở roles.test.js; đồng bộ vùng
 * generated với rules.json / `_common.md` canh ở `npm run gen:check`.
 */

import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { ROLES } from "../lib/rules.js"
import { AGENTS_DIR, listAgents, frontmatter, fmName, fmHasDescription, fmVersion } from "../lib/skill-catalog.js"

/** 12 mục chuẩn của mọi AGENT.md — tiêu đề `##` đúng chữ (nháp 12 vai, task 4.1). */
const SECTIONS = [
  "Sứ mệnh",
  "Phạm vi",
  "Đầu ra",
  "Bắt đầu khi",
  "Skill",
  "Lăng kính",
  "Câu hỏi trước khi làm",
  "Dừng và leo thang",
  "Giao việc",
  "Review",
  "Tự kiểm",
  "Memory",
]

/** Vùng generated bắt buộc ở mọi agent: phần cứng (rules.json) + luật chung (`_common.md`). */
const REGIONS = ["agent-hard", "agent-common"]

/** `description` dùng làm description của file trỏ client (task 4.2) — một câu, có trần. */
const DESCRIPTION_MAX = 300

const hasRegion = (text, id) =>
  text.includes(`<!-- BEGIN generated: ${id} `) && text.includes(`<!-- END generated: ${id} -->`)

/**
 * Mọi vi phạm luật agent, mỗi vi phạm một chuỗi `<tên>: <lỗi>`.
 * @param {string} agentsDir thư mục chứa `minipower-agent-*`
 * @param {Set<string>} roleNames `rules.json → roles[].name`
 */
function agentProblems(agentsDir, roleNames) {
  const out = []
  const agents = listAgents(agentsDir)
  const dirs = new Set(agents.map((a) => a.name))
  for (const name of roleNames) if (!dirs.has(name)) out.push(`${name}: có trong rules.json → roles nhưng thiếu thư mục agent`)
  for (const a of agents) {
    const bad = (msg) => out.push(`${a.name}: ${msg}`)
    if (!roleNames.has(a.name)) bad("thư mục thừa — không có vai nào trong rules.json → roles mang tên này")
    const dir = join(agentsDir, a.name)
    if (!existsSync(join(dir, "README.md"))) bad("thiếu README.md")
    if (!existsSync(a.path)) {
      bad("thiếu AGENT.md")
      continue
    }
    const fm = frontmatter(a.path)
    if (fmName(fm) !== a.name) bad(`name "${fmName(fm)}" lệch thư mục`)
    if (!fmHasDescription(fm)) bad("thiếu description")
    const desc = (fm.match(/^description:\s*(.*)$/m) || [])[1] || ""
    if (desc.length > DESCRIPTION_MAX) bad(`description ${desc.length} ký tự — vượt ${DESCRIPTION_MAX}`)
    const version = fmVersion(fm) || ""
    if (!/^\d+\.\d+\.\d+$/.test(version)) bad("metadata.version thiếu hoặc không phải semver")
    const text = readFileSync(a.path, "utf8")
    const headings = new Set(text.split(/\r?\n/).filter((l) => l.startsWith("## ")).map((l) => l.slice(3).trim()))
    for (const s of SECTIONS) if (!headings.has(s)) bad(`thiếu mục "## ${s}"`)
    for (const id of REGIONS) if (!hasRegion(text, id)) bad(`thiếu vùng generated ${id}`)
    const changelog = join(dir, "CHANGELOG.md")
    if (!existsSync(changelog)) bad("thiếu CHANGELOG.md")
    else if (version && !readFileSync(changelog, "utf8").split(/\r?\n/).some((l) => l.startsWith(`## ${version} `))) {
      bad(`CHANGELOG.md thiếu heading "## ${version} …" của version hiện tại`)
    }
  }
  return out
}

/** Mọi file dưới `dir` (đệ quy). */
function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? walk(p) : [p]
  })
}

const roleNames = new Set(ROLES.map((r) => r.name))

test("agents: thư mục src/agents/minipower-agent-* ≡ rules.json → roles[].name; mỗi agent đúng luật (frontmatter · 12 mục · vùng generated · README · CHANGELOG)", () => {
  assert.equal(listAgents().length, ROLES.length)
  assert.deepEqual(agentProblems(AGENTS_DIR, roleNames), [])
})

test("agents: không còn tag duyệt nháp [OK] / [REVIEW] trong src/agents", () => {
  const hits = walk(AGENTS_DIR).filter((f) => /\[OK\]|\[REVIEW\]/.test(readFileSync(f, "utf8")))
  assert.deepEqual(hits, [])
})

test("agents: vùng agent-engineer (platform trước, nháp 12 vai §0.9) có đúng ở vai DEV / engineer", () => {
  // khoá có chủ đích: §0.9 chốt danh sách vai áp luật platform trước — thêm / bớt vai là đổi quyết định
  const ENGINEER = [
    "minipower-agent-backend-developer",
    "minipower-agent-data-engineer",
    "minipower-agent-devsecops",
    "minipower-agent-frontend-developer",
    "minipower-agent-mobile-developer",
    "minipower-agent-quality-control",
  ]
  const withRegion = listAgents()
    .filter((a) => hasRegion(readFileSync(a.path, "utf8"), "agent-engineer"))
    .map((a) => a.name)
  assert.deepEqual(withRegion, ENGINEER)
})

test("agents: luật agent FAIL thật — agent giả thiếu mục / thiếu vùng / thư mục thừa / vai thiếu thư mục bị bắt", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-agent-catalog-"))
  const agent = (name, { drop = [], version = "1.0.0", changelog = version } = {}) => {
    mkdirSync(join(dir, name), { recursive: true })
    const body = [
      "---",
      `name: ${name}`,
      "description: d",
      "metadata:",
      `  version: ${version}`,
      "---",
      "",
      `# ${name}`,
      ...REGIONS.filter((id) => !drop.includes(id)).flatMap((id) => [
        `<!-- BEGIN generated: ${id} (nguồn: x) -->`,
        `<!-- END generated: ${id} -->`,
      ]),
      ...SECTIONS.filter((s) => !drop.includes(s)).map((s) => `## ${s}\n`),
    ].join("\n")
    writeFileSync(join(dir, name, "AGENT.md"), body)
    writeFileSync(join(dir, name, "README.md"), "# r\n")
    writeFileSync(join(dir, name, "CHANGELOG.md"), `# c\n\n## ${changelog} · 2026-11-30\n`)
  }
  try {
    agent("minipower-agent-dung")
    agent("minipower-agent-thieu-muc", { drop: ["Memory", "agent-common"] })
    agent("minipower-agent-lech-changelog", { version: "1.1.0", changelog: "1.0.0" })
    agent("minipower-agent-thua")
    const names = new Set([
      "minipower-agent-dung",
      "minipower-agent-thieu-muc",
      "minipower-agent-lech-changelog",
      "minipower-agent-khong-co-thu-muc",
    ])
    const problems = agentProblems(dir, names)
    const has = (re) => problems.some((p) => re.test(p))
    assert.ok(has(/^minipower-agent-thieu-muc: thiếu mục "## Memory"/), JSON.stringify(problems))
    assert.ok(has(/^minipower-agent-thieu-muc: thiếu vùng generated agent-common/), "phải bắt thiếu vùng generated")
    assert.ok(has(/^minipower-agent-lech-changelog: CHANGELOG\.md thiếu heading "## 1\.1\.0/), "phải bắt CHANGELOG lệch version")
    assert.ok(has(/^minipower-agent-thua: thư mục thừa/), "phải bắt thư mục không có vai")
    assert.ok(has(/^minipower-agent-khong-co-thu-muc: .*thiếu thư mục agent/), "phải bắt vai thiếu thư mục")
    assert.ok(!has(/^minipower-agent-dung:/), "agent đúng luật không bị báo oan")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("ADR-047 task 4.5 — bảng Phần cứng của mọi AGENT.md có dòng vùng ghi chung (role_common_writes, {role} đã thay)", async () => {
  const { ROLE_COMMON_WRITES } = await import("../lib/rules.js")
  for (const r of ROLES) {
    const text = readFileSync(join(AGENTS_DIR, r.name, "AGENT.md"), "utf8")
    const row = text.split(/\r?\n/).find((l) => l.startsWith("| Vùng ghi chung mọi vai (`role_common_writes`) |"))
    assert.ok(row, `${r.name}: thiếu dòng vùng ghi chung`)
    for (const p of ROLE_COMMON_WRITES) assert.ok(row.includes(`\`${p.split("{role}").join(r.id)}\``), `${r.name}: thiếu ${p}`)
    assert.ok(!row.includes("{role}"), `${r.name}: còn {role} chưa thay`)
  }
})
