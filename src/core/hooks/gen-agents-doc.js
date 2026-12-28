#!/usr/bin/env node
/**
 * Minipower — sinh các bảng "rules-as-data" từ rules.json (R3 + N1/N2/N3/N4).
 *
 * Mỗi target = 1 file có cặp marker HTML comment; generator thay phần GIỮA marker,
 * mọi thứ ngoài marker do người viết tay. Nhờ đó "thêm DOC-19 / intent / role = sửa
 * rules.json" — chạy `npm run gen` là mọi doc tự cập nhật.
 *
 *   node gen-agents-doc.js          # ghi lại mọi target
 *   node gen-agents-doc.js --check  # CI: exit 1 nếu bất kỳ target lệch rules.json
 *
 * Target (đường dẫn tính từ gốc repo):
 *   src/skills/minipower-router-readiness/SKILL.md — bảng tiền đề theo intent (N1)
 *   src/skills/minipower-router/SKILL.md — bảng lá → agent (`router-agents`, từ roles[].skills + skills_optional)
 *   src/agents/README.md            — chỉ mục 12 vai: id · chức danh · agent (ADR-047 QĐ-3)
 *   src/agents/minipower-agent-{vai}/AGENT.md — các vùng của mỗi agent (ADR-047 đợt 4):
 *     agent-hard     phần cứng của vai, từ rules.json → roles[] (skill · vùng ghi · đọc · giao việc · review · MCP)
 *                    + role_common_writes (vùng ghi chung, `{role}` đã thay)
 *     agent-common   luật chung mọi vai, chép nguyên văn src/agents/_common.md
 *     agent-engineer luật "platform trước" (nháp 12 vai §0.9), chép nguyên văn src/agents/_engineer.md —
 *                    chỉ sinh ở AGENT.md nào tự đặt marker của vùng này (vai DEV / engineer)
 *   contracts/doc-mode.md           — DOC × loại việc (tiền tố skill)
 *   src/core/hooks/hooks.json, cli/claude/settings.fragment.json,
 *   cli/cursor/hooks/hooks.fragment.json — wiring hook (SSOT: rules.json install_hooks)
 *   src/core/hooks/lib/facts.json + marker `<!--f:…-->` trong markdown — số liệu suy ra từ cây repo
 *
 * Không sinh bốn file agent đã bỏ (ADR-039 QĐ-2/QĐ-5). phase_meta vẫn trong rules.json — hook đọc.
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { fileURLToPath } from "node:url"
import {
  ROLES,
  AGENT_SHARED_PREFIXES,
  INSTALL_EXCLUDE_PREFIXES,
  PREREQ_BY_INTENT,
  ROLE_COMMON_WRITES,
  agentForSkill,
  docLabel,
  docScope,
  PHASE_BY_DOC,
  roleSkillNames,
  skillsOptionalProblems,
  whenLabel,
} from "./lib/rules.js"
import {
  claudeSettingsFragment,
  cursorHooksFragment,
  pluginHooksJson,
  jsonFile,
} from "./lib/install-fragments.js"
import { scanFacts, markdownFiles, injectInto } from "./lib/facts.js"
import { AGENTS_DIR, ROOT, SKILLS_DIR, listAgents, listLeafSkills } from "./lib/skill-catalog.js"
import { join, relative, sep } from "node:path"

const rel = (p) => fileURLToPath(new URL(p, import.meta.url))
/** Tên in ra = đường dẫn tính từ gốc repo, dấu `/` trên mọi OS. */
const shown = (file) => relative(ROOT, file).split(sep).join("/")

const RULES_SRC = "hooks/lib/rules.json"
const marker = (id, src = RULES_SRC) =>
  `<!-- BEGIN generated: ${id} (nguồn: ${src} — chạy \`npm run gen\`) -->`
const END = (id) => `<!-- END generated: ${id} -->`

function prereqTable() {
  const rows = [
    "| Intent | Tiền đề cần có | Kiểm ở đâu |",
    "|--------|----------------|------------|",
  ]
  for (const it of PREREQ_BY_INTENT) {
    const reqs = it.requires.map(docLabel).join(" · ")
    const scopes = new Set(it.requires.map(docScope))
    const where = scopes.has("module")
      ? scopes.has("project")
        ? "module + dự án"
        : "theo module"
      : "cấp dự án"
    rows.push(`| **${it.label}** | ${reqs} | ${where} |`)
  }
  return rows.join("\n")
}

function docModeTable() {
  const leavesByPhase = {
    discovery: "`minipower-discovery-*`",
    requirements: "`minipower-analyze-*`",
    architecture: "`minipower-architecture-*`",
    planning: "`minipower-plan-*`",
    "change-control": "`minipower-analyze-cr` + `minipower-plan-cr-track` + `minipower-doc-registry`",
  }
  const leavesByDoc = {
    "16": "`minipower-test-*`",
    "17": "`minipower-ops-*`",
  }
  const rows = [
    "| DOC | Phase (`rules.json`) | Loại việc (tiền tố skill) |",
    "|-----|----------------------|---------------------------|",
  ]
  for (const [num, phase] of Object.entries(PHASE_BY_DOC)) {
    rows.push(`| DOC-${num} | \`${phase}\` | ${leavesByDoc[num] || leavesByPhase[phase] || "—"} |`)
  }
  return rows.join("\n")
}


function rolesTable() {
  const rows = ["| Vai | Chức danh | Agent |", "|-----|-----------|-------|"]
  for (const r of ROLES) {
    rows.push(`| **${r.id}** | ${r.title} | [${r.name}](${r.name}/AGENT.md) · [README](${r.name}/README.md) |`)
  }
  return rows.join("\n")
}

// ── Agent theo vai (ADR-047 đợt 4) ──────────────────────────────────────────

/** Ô bảng markdown: `|` trong giá trị phải thoát, không thì bảng vỡ cột. */
const cell = (s) => String(s).replace(/\|/g, "\\|")
const codeList = (list) => list.map((x) => `\`${cell(x)}\``).join(" · ")
const textList = (list) => list.map(cell).join(" · ")
/** `review_consumes` gọn: mỗi phần tử một dòng trong ô — `` `id` — check · `glob`, `glob` ``. */
const consumesList = (list) =>
  list.map((c) => `\`${cell(c.id)}\` — ${cell(c.check)} · ${c.artifact.map((g) => `\`${cell(g)}\``).join(", ")}`).join("<br>")
const excludedFromInstall = (skill) => INSTALL_EXCLUDE_PREFIXES.some((p) => skill.startsWith(p))
/**
 * `must_read` → link tương đối từ `src/agents/{name}/AGENT.md` (sâu 3 tầng so với gốc repo).
 * Mỗi mục là `<đường dẫn tính từ gốc repo>#<anchor>`; `test/rules.test.js` canh cả hai nửa.
 */
const mustReadList = (list) => list.map((m) => `[${cell(m)}](../../../${m})`).join("<br>")

/**
 * Bảng phần cứng của một vai — mọi giá trị đọc từ `rules.json → roles[]`. Skill khớp
 * `install_exclude_prefixes` tách riêng thành "chưa cài": `install` không đưa lá đó vào dự án.
 * Skill tuỳ chọn (`skills_optional`, ADR-047 QĐ-10) in kèm điều kiện cài.
 */
function agentHard(role) {
  const notInstalled = role.skills.filter(excludedFromInstall)
  const installed = role.skills.filter((s) => !excludedFromInstall(s))
  const rows = [
    "| Mục | Giá trị |",
    "|-----|---------|",
    `| Id vai | \`${role.id}\` |`,
    `| Chức danh | ${cell(role.title)} |`,
    `| Skill | ${installed.length ? codeList(installed) : "chưa có skill chuyên môn — chủ repo bổ sung"} |`,
  ]
  if (notInstalled.length) {
    const marked = notInstalled.map((s) => `\`${s}\` (chưa cài — \`install_exclude_prefixes\`)`)
    rows.push(`| Skill chưa cài | ${marked.join(" · ")} |`)
  }
  const optional = role.skills_optional.map((o) => `\`${cell(o.skill)}\` — khi \`${cell(whenLabel(o.when))}\``)
  const planned = role.skills_planned.map((s) => `\`${cell(s)}\` (chưa có)`)
  rows.push(
    `| Skill tuỳ chọn — chỉ cài khi \`memory/profile.json\` khớp | ${optional.length ? optional.join(" · ") : "—"} |`,
    `| Skill dự kiến | ${planned.length ? planned.join(" · ") : "—"} |`,
    `| Quy ước phải đọc trước khi ghi (\`must_read\`) — luật mềm, không hook nào kiểm | ${mustReadList(role.must_read)} |`,
    `| Ghi (\`writes\`) — chỉ ghi ở đây | ${codeList(role.writes)} |`,
    `| Vùng ghi chung mọi vai (\`role_common_writes\`) | ${codeList(ROLE_COMMON_WRITES.map((p) => p.split("{role}").join(role.id)))} |`,
    `| Đọc (\`reads\`) | ${codeList(role.reads)} |`,
    `| Đầu vào (\`inputs\`) | ${textList(role.inputs)} |`,
    `| Giao cho (\`hands_to\`) | ${codeList(role.hands_to)} |`,
    `| Review — vai chủ (\`review_owns\`) | ${codeList(role.review_owns)} |`,
    `| Review — vai tiêu thụ (\`review_consumes\`) | ${consumesList(role.review_consumes)} |`,
    `| MCP | ${codeList(role.mcp)} |`,
  )
  return rows.join("\n")
}

/**
 * Bảng lá → agent của dispatcher (`minipower-router`): mỗi vai một dòng, từ `rules.json → roles[].skills`
 * + `skills_optional` (`roleSkillNames`, `agentForSkill`). Lá nhiều vai tách cột riêng; vai không có skill
 * → agent khung; dòng cuối = agent chính.
 */
function routerAgentsTable() {
  const leaf = (s) => `\`${s}\`${excludedFromInstall(s) ? " (chưa cài)" : ""}`
  const rows = ["| Agent | Lá riêng của vai | Lá nhiều vai (chọn theo vai người / hỏi) |", "|-------|------------------|------------------------------------------|"]
  for (const r of ROLES) {
    const names = roleSkillNames(r)
    const own = names.filter((s) => agentForSkill(s).agents.length === 1)
    const shared = names.filter((s) => agentForSkill(s).agents.length > 1)
    const first = names.length ? (own.length ? own.map(leaf).join(" · ") : "—") : "chưa có skill — agent khung"
    rows.push(`| \`${r.name}\` | ${first} | ${shared.length ? shared.map(leaf).join(" · ") : "—"} |`)
  }
  rows.push(`| agent chính | ${AGENT_SHARED_PREFIXES.map((p) => `\`${p}*\``).join(" · ")} — dùng chung, không gọi agent vai | — |`)
  return rows.join("\n")
}

/** File nguồn luật `src/agents/_*.md`, chép nguyên văn vào vùng generated. */
const fragment = (name) => () => readFileSync(join(AGENTS_DIR, name), "utf8").trim()
const ENGINEER_BEGIN = "<!-- BEGIN generated: agent-engineer "

/**
 * Vùng generated của mọi `AGENT.md`. Thư mục agent ≡ `roles[].name` hai chiều — thiếu bên nào
 * cũng dừng, không bỏ qua im lặng. `agent-engineer` chỉ sinh ở AGENT.md tự đặt marker của nó.
 */
function agentTargets() {
  const agents = listAgents()
  const roleOf = new Map(ROLES.map((r) => [r.name, r]))
  const dirs = new Set(agents.map((a) => a.name))
  for (const a of agents) {
    if (!roleOf.has(a.name)) throw new Error(`${shown(a.path)}: không có vai nào trong rules.json → roles mang name "${a.name}"`)
  }
  for (const r of ROLES) {
    if (!dirs.has(r.name)) throw new Error(`rules.json → roles có "${r.name}" nhưng thiếu thư mục src/agents/${r.name}/`)
  }
  return agents.flatMap((a) => [
    { file: a.path, id: "agent-hard", build: () => agentHard(roleOf.get(a.name)) },
    { file: a.path, id: "agent-common", src: "agents/_common.md", build: fragment("_common.md") },
    ...(readFileSync(a.path, "utf8").includes(ENGINEER_BEGIN)
      ? [{ file: a.path, id: "agent-engineer", src: "agents/_engineer.md", build: fragment("_engineer.md") }]
      : []),
  ])
}

// rules.js chỉ soát dạng skills_optional khi nạp (hook có thể chạy từ lõi chép, không có catalog) — ở đây
// có cây src/skills/: lá tuỳ chọn trỏ tên không có thật thì dừng, không sinh bảng sai
const OPTIONAL_PROBLEMS = skillsOptionalProblems(ROLES, listLeafSkills().map((s) => s.name))
if (OPTIONAL_PROBLEMS.length) throw new Error(`rules.json → roles[].skills_optional:\n  ${OPTIONAL_PROBLEMS.join("\n  ")}`)

const TARGETS = [
  { file: join(SKILLS_DIR, "minipower-router-readiness", "SKILL.md"), id: "prereq-by-intent", build: prereqTable },
  { file: join(SKILLS_DIR, "minipower-router", "SKILL.md"), id: "router-agents", build: routerAgentsTable },
  { file: join(AGENTS_DIR, "README.md"), id: "roles-index", build: rolesTable },
  { file: rel("../../../contracts/doc-mode.md"), id: "doc-mode", build: docModeTable },
  ...agentTargets(),
]

function escape(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function render(target) {
  const current = readFileSync(target.file, "utf8")
  const begin = marker(target.id, target.src)
  const end = END(target.id)
  const block = `${begin}\n\n${target.build()}\n\n${end}`
  const re = new RegExp(`${escape(begin)}[\\s\\S]*?${escape(end)}`)
  if (!re.test(current)) {
    throw new Error(`Không tìm thấy marker "${target.id}" trong ${target.file}. Thêm cặp:\n${begin}\n${end}`)
  }
  // hàm thay thế: văn bản tự do (`_common.md`) có `$&` / `$1` thì không bị hiểu là mẫu thay thế
  return { current, next: current.replace(re, () => block) }
}

const check = process.argv.includes("--check")
let drift = false

for (const target of TARGETS) {
  const { current, next } = render(target)
  const name = `${shown(target.file)} (${target.id})`
  const src = target.src || RULES_SRC
  if (check) {
    if (next !== current) {
      drift = true
      process.stderr.write(`${name} lệch ${src}. Chạy \`npm run gen\` rồi commit.\n`)
    }
  } else if (next !== current) {
    writeFileSync(target.file, next)
    process.stdout.write(`Đã cập nhật ${name} từ ${src}.\n`)
  } else {
    process.stdout.write(`${name} đã đồng bộ — không đổi.\n`)
  }
}

const PLUGIN_HOOKS = rel("hooks.json")

function writeJsonTarget(file, next, src = "rules.json install_hooks") {
  const name = shown(file)
  const current = existsSync(file) ? readFileSync(file, "utf8") : ""
  if (check) {
    if (next !== current) {
      drift = true
      process.stderr.write(`${name} lệch ${src}. Chạy \`npm run gen\` rồi commit.\n`)
    }
  } else if (next !== current) {
    writeFileSync(file, next)
    process.stdout.write(`Đã cập nhật ${name} từ ${src}.\n`)
  } else {
    process.stdout.write(`${name} đã đồng bộ — không đổi.\n`)
  }
}

writeJsonTarget(rel("../../../cli/claude/settings.fragment.json"), jsonFile(claudeSettingsFragment()))
writeJsonTarget(rel("../../../cli/cursor/hooks/hooks.fragment.json"), jsonFile(cursorHooksFragment()))
writeJsonTarget(PLUGIN_HOOKS, jsonFile(pluginHooksJson()))

// ── Số liệu suy ra được: facts.json + tiêm vào marker trong markdown ────────
const FACTS = scanFacts()
writeJsonTarget(rel("lib/facts.json"), jsonFile(FACTS), "cây repo")

const REPO = rel("../../../")
let injected = 0
for (const file of markdownFiles(REPO)) {
  const current = readFileSync(file, "utf8")
  if (!current.includes("<!--f:")) continue
  const { next, bad } = injectInto(current, FACTS)
  const name = file.slice(REPO.length)
  if (bad.length) {
    drift = true
    process.stderr.write(`${name}: marker trỏ fact không có — ${[...new Set(bad)].join(", ")}\n`)
  }
  if (next === current) continue
  if (check) {
    drift = true
    process.stderr.write(`${name} lệch số liệu. Chạy \`npm run gen\` rồi commit.\n`)
  } else {
    writeFileSync(file, next)
    injected++
    process.stdout.write(`Đã tiêm số liệu vào ${name}.\n`)
  }
}
if (!check && injected === 0) process.stdout.write("Số liệu trong markdown đã đồng bộ — không đổi.\n")

if (check) {
  if (drift) process.exit(1)
  process.stdout.write("Mọi bảng generated đồng bộ với rules.json.\n")
}
