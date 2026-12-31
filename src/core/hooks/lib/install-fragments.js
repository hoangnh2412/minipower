/**
 * Sinh fragment cài IDE từ INSTALL_HOOKS (rules.json). ADR-031 Confirm Q5 cách B.
 * File trỏ agent theo vai (ADR-047 QĐ-5, nháp §17): sinh từ `roles[]` + `role_common_writes` +
 * frontmatter `AGENT.md` — `install` ghi, `install --check` so từng byte.
 */

import { existsSync, readFileSync } from "node:fs"
import { dirname, join, posix, relative, resolve, sep } from "node:path"
import { parseSimpleYaml } from "../../docgraph/lib/parser.js"
import { rolePatterns } from "./role-write-guard.js"
import { AGENT_SHARED_PREFIXES, INSTALL_EXCLUDE_PREFIXES, INSTALL_HOOKS, PROVIDER_KEYS, RULES, optionalMatches } from "./rules.js"
import { CORE, ROOT, frontmatter } from "./skill-catalog.js"

/**
 * Shim hook nhìn từ gốc dự án: installer link `.minipower/core` → `src/core` ở mọi client. Lệnh hook
 * Claude (settings) và Cursor đều gọi đường dẫn tương đối này — không đường dẫn
 * tuyệt đối của máy nào, `.claude/settings.json` commit lên vẫn chạy ở máy khác.
 */
export const PROJECT_HOOK_BIN = ".minipower/core/hooks/bin"

function promptHooks() {
  return INSTALL_HOOKS.filter((h) => h.slot === "prompt")
}
/** Slot `pre_tool` (trước khi gọi tool) — Claude `PreToolUse` theo `matcher`; Cursor không có hook tương đương. */
function preToolHooks() {
  return INSTALL_HOOKS.filter((h) => h.slot === "pre_tool")
}
/**
 * Slot `subagent_stop` — Claude `SubagentStop`, chạy khi một subagent kết thúc. Không có `matcher`:
 * shim tự lọc theo `agent_type` (cùng cách `workflow-gate` tự lọc `subagent_type`), nên không phụ
 * thuộc cú pháp matcher của client. Cursor / OpenCode không có event tương đương → bỏ qua, hai client
 * đó dựa lớp kiểm chạy tay.
 * Dùng `SubagentStop` chứ KHÔNG dùng `PostToolUse`: `PostToolUse` không chặn được, nên gắn cổng vào
 * đó thì cổng chỉ in ra chứ không cưỡng chế.
 */
function subagentStopHooks() {
  return INSTALL_HOOKS.filter((h) => h.slot === "subagent_stop")
}
/** Slot là CỔNG — shim chỉ được trả 0 (cho) hoặc 2 (chặn); mã khác bị quy về 2. */
const GATE_SLOTS = new Set(["pre_tool", "subagent_stop"])

/** Cách sửa in ra khi hook cổng không chạy được — bản cài dự án / bản plugin. */
export const PROJECT_HOOK_FIX = "chạy \\`minipower install\\` trong dự án"
export const PLUGIN_HOOK_FIX = "cài lại plugin minipower"

/**
 * Lệnh hook Claude Code. Luôn `cd "$CLAUDE_PROJECT_DIR"` trước: phiên đã `cd` vào thư mục con thì
 * đường dẫn shim tương đối và gốc dự án (`projectRoot()` = cwd) vẫn đúng. Hook slot `pre_tool` là
 * CỔNG (`workflow-gate`, `role-write-guard`): shim chỉ trả 0 (cho) hoặc 2 (chặn); mã khác — thiếu
 * cài, `cd` hỏng, shim ném lỗi (Claude Code coi exit 1 là KHÔNG chặn) — thì in lý do và exit 2: cổng
 * không mở im lặng. Hook prompt giữ `cd … && node …`, không ép mã thoát.
 * @param {{shim:string, slot:string}} h
 * @param {string} script đường dẫn shim (đã quote nếu cần)
 * @param {string} fix cách sửa khi shim không chạy được
 */
export function claudeCommand(h, script, fix) {
  const run = `cd "$CLAUDE_PROJECT_DIR" && node ${script}${h.args?.length ? ` ${h.args.join(" ")}` : ""}`
  if (!GATE_SLOTS.has(h.slot)) return run
  const say = `echo "minipower: không chạy được hook ${h.shim} (mã $s) — ${fix}" >&2`
  return `${run}; s=$?; [ $s -eq 0 ] || [ $s -eq 2 ] || { ${say}; s=2; }; exit $s`
}

/** Khối `hooks` kiểu Claude Code; `command(h)` quyết lệnh (dự án hay gốc plugin). */
function claudeHooks(command) {
  const entry = (h) => ({ type: "command", command: command(h) })
  const hooks = { UserPromptSubmit: [{ hooks: promptHooks().map(entry) }] }
  const pre = preToolHooks()
  if (pre.length) hooks.PreToolUse = pre.map((h) => ({ matcher: h.matcher, hooks: [entry(h)] }))
  const stop = subagentStopHooks()
  if (stop.length) hooks.SubagentStop = [{ hooks: stop.map(entry) }]
  return hooks
}

/** `.claude/settings.json` của dự án — `install` merge nguyên văn, không thay chữ nào. */
export function claudeSettingsFragment() {
  return { hooks: claudeHooks((h) => claudeCommand(h, `${PROJECT_HOOK_BIN}/${h.shim}.js`, PROJECT_HOOK_FIX)) }
}

export function cursorHooksFragment() {
  return {
    version: 1,
    hooks: {
      beforeSubmitPrompt: promptHooks().map((h) => ({
        command: `node ${PROJECT_HOOK_BIN}/${h.shim}.js`,
        timeout: h.cursor_timeout,
      })),
    },
  }
}

/** Gốc plugin Claude Code = `src/` → hook ở `${CLAUDE_PLUGIN_ROOT}/core/hooks/bin/` (biến gốc plugin). */
export function pluginHooksJson() {
  return { hooks: claudeHooks((h) => claudeCommand(h, `"\${CLAUDE_PLUGIN_ROOT}/core/hooks/bin/${h.shim}.js"`, PLUGIN_HOOK_FIX)) }
}

export function jsonFile(obj) {
  return JSON.stringify(obj, null, 2) + "\n"
}

// ─── Plugin OpenCode sinh vào dự án ─────────────────────────────────────────

/** Nguồn plugin trong repo — import trong nguồn viết theo vị trí này (`../../../src/core/…`). */
export const OPENCODE_PLUGIN_SRC = join(ROOT, "cli", "opencode", "plugins")
/** Dòng đầu mọi file plugin sinh ra; `install` nhận ra bản do minipower sinh bằng tiền tố này. */
export const GENERATED_MARK = "// Sinh bởi `minipower install`"
const GENERATED_HEADER = `${GENERATED_MARK} — không sửa tay; \`install --check\` báo lệch. Nguồn: cli/opencode/plugins/ của repo minipower.`

/** File có phải bản do minipower sinh (dòng đầu mang `GENERATED_MARK`). */
export const isGeneratedPlugin = (text) => text.split(/\r?\n/, 1)[0].startsWith(GENERATED_MARK)

/** Import tương đối trong nguồn plugin: `from "./x"` · `import "./x"`. */
const RELATIVE_IMPORT = /(\b(?:from|import)\s*)(["'])(\.\.?\/[^"']+)\2/g
const inside = (dir, p) => {
  const r = relative(dir, p)
  return r !== "" && !r.startsWith("..") && !r.includes(":")
}
const toPosix = (p) => p.split(sep).join("/")

/**
 * File plugin OpenCode cài vào dự án: entry (`basename(pluginRel)`) + mọi file nó import, đệ quy,
 * trong `cli/opencode/plugins/`. Import trỏ `src/core/…` của repo được viết lại thành đường dẫn
 * tương đối từ vị trí file trong dự án tới `.minipower/core/…` (link installer dựng ở mọi client).
 * Import tương đối trỏ chỗ khác, hoặc tới file không có → ném lỗi (không đoán đích).
 * @param {string} pluginRel đường dẫn entry trong dự án, dấu `/` (cli/clients.json → opencode.pluginRel)
 * @returns {{rel:string, content:string}[]}
 */
export function opencodePluginFiles(pluginRel) {
  const destDir = posix.dirname(pluginRel)
  const out = []
  const seen = new Set()
  const visit = (srcFile) => {
    if (seen.has(srcFile)) return
    seen.add(srcFile)
    const destRel = posix.join(destDir, toPosix(relative(OPENCODE_PLUGIN_SRC, srcFile)))
    const deps = []
    const body = readFileSync(srcFile, "utf8").replace(RELATIVE_IMPORT, (m, kw, quote, spec) => {
      const target = resolve(dirname(srcFile), spec)
      if (!existsSync(target)) throw new Error(`${srcFile}: import ${spec} trỏ file không có (${target})`)
      if (inside(OPENCODE_PLUGIN_SRC, target)) {
        deps.push(target)
        return m
      }
      if (inside(CORE, target)) {
        const want = posix.join("/.minipower/core", toPosix(relative(CORE, target)))
        const rel = posix.relative(posix.join("/", posix.dirname(destRel)), want)
        return `${kw}${quote}${rel.startsWith("../") ? rel : `./${rel}`}${quote}`
      }
      throw new Error(`${srcFile}: import ${spec} trỏ ra ngoài cli/opencode/plugins/ và src/core/ — installer không có đích trong dự án`)
    })
    out.push({ rel: destRel, content: `${GENERATED_HEADER}\n${body}` })
    for (const d of deps) visit(d)
  }
  visit(join(OPENCODE_PLUGIN_SRC, posix.basename(pluginRel)))
  return out
}

// ─── File trỏ agent theo vai (ADR-047 đợt 4) ────────────────────────────────

/** Nơi sinh file trỏ, theo client. Cursor đọc chung `.claude/agents/` (không cần file riêng). */
export const AGENT_POINTER_DIRS = { claude: ".claude/agents", opencode: ".opencode/agents" }

/** Một nguồn của agent trong dự án: `.agents/{agent}/` link về `src/agents/{agent}/` của repo. */
export const AGENT_SOURCE_DIR = ".agents"

const isExcluded = (name) => INSTALL_EXCLUDE_PREFIXES.some((p) => name.startsWith(p))
const isShared = (name) => AGENT_SHARED_PREFIXES.some((p) => name.startsWith(p))

/**
 * Skill cài cho một agent: `roles[].skills` + phần tử `roles[].skills_optional` khớp provider của dự án
 * (ADR-047 QĐ-10 cách 2) + lá khớp `agent_shared_prefixes`, trừ `install_exclude_prefixes`. Thiếu
 * `providers` → ném lỗi: không cài hết, không bỏ hết lá tuỳ chọn.
 * @param {{id:string, skills:string[], skills_optional:{skill:string, when:Record<string,string>}[]}} role
 * @param {string[]} catalog tên mọi lá trong `src/skills/`
 * @param {Record<string,string>} providers từ `projectProviders` (`memory/profile.json` của dự án đích)
 */
export function agentSkills(role, catalog, providers) {
  if (!providers || typeof providers !== "object") {
    throw new Error(`agentSkills(${role.id}): thiếu provider của dự án (memory/profile.json) — skill tuỳ chọn cài theo provider`)
  }
  const shared = catalog.filter(isShared)
  const optional = role.skills_optional.filter((o) => optionalMatches(o, providers)).map((o) => o.skill)
  return [...new Set([...role.skills, ...optional, ...shared])].filter((n) => !isExcluded(n))
}

/**
 * Provider của dự án từ nội dung `memory/profile.json`: mỗi khoá `PROVIDER_KEYS` phải có và nằm trong enum
 * `profile_providers` của mặt đó — thiếu / lạ → lỗi (installer dừng, không đoán).
 * @param {unknown} profile
 * @returns {{providers: Record<string,string>, errors: string[]}}
 */
export function projectProviders(profile) {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) return { providers: {}, errors: ["không phải object"] }
  const providers = {}
  const errors = []
  for (const key of PROVIDER_KEYS) {
    const allowed = RULES.profile_providers[key.slice(0, -"_provider".length)]
    const v = /** @type {Record<string, unknown>} */ (profile)[key]
    if (typeof v !== "string" || !allowed.includes(v)) errors.push(`${key} = ${JSON.stringify(v)} — phải là một trong: ${allowed.join(", ")}`)
    else providers[key] = v
  }
  return { providers, errors }
}

/** `description` trong frontmatter `AGENT.md` — thiếu thì ném lỗi (file trỏ Claude bắt buộc có). */
export function agentDescription(agentMd) {
  const d = parseSimpleYaml(frontmatter(agentMd)).description
  if (typeof d !== "string" || !d.trim()) throw new Error(`${agentMd}: frontmatter thiếu description`)
  return d.trim()
}

function pointerBody(name) {
  return [
    "",
    `Trước mọi việc, đọc và làm theo \`${AGENT_SOURCE_DIR}/${name}/AGENT.md\`.`,
    "",
    "<!-- Sinh bởi `minipower install` — không sửa tay; `install --check` báo lệch. -->",
    "",
  ]
}

const q = (s) => JSON.stringify(s)

/**
 * `.claude/agents/{agent}.md` — Claude Code (Cursor đọc chung): `name`, `description`,
 * `disallowedTools: [Agent]` (agent vai không gọi agent khác; hook `workflow-gate` chặn thêm bằng máy).
 * Không có `skills` (chủ repo chốt, nhật ký 4.2): trường đó nạp toàn văn mọi skill mỗi lần gọi agent —
 * agent gọi skill khi cần qua tool `Skill`; skill vẫn chỉ cài theo vai (`agentSkills`).
 * Không có `hooks`: Claude Code 2.1.319 (chạy thật 2026-11-30) không chạy hook khai trong frontmatter
 * agent dự án — `role-write-guard` là hook `.claude/settings.json` (`install_hooks`), nhận vai qua `agent_type`.
 */
export function claudeAgentFile(role, description) {
  const lines = ["---", `name: ${role.name}`, `description: ${q(description)}`, "disallowedTools:", "  - Agent", "---"]
  return [...lines, ...pointerBody(role.name)].join("\n")
}

/**
 * `.opencode/agents/{agent}.md` — `description`, `mode: subagent`, `permission` (map, luật khớp cuối thắng):
 * chặn `edit` mọi nơi rồi mở từng mẫu vùng ghi tĩnh; chặn `task` (tool gọi agent khác).
 * Khoá số ít `permission:` — kiểm trên opencode 1.18.18 (`opencode debug agent`, 2026-11-30): khoá số nhiều
 * `permissions:` dạng danh sách bị đẩy vào `options`, quyền thực tế thành `* allow`.
 */
export function opencodeAgentFile(role, description, pathMap = null) {
  const lines = [
    "---",
    `description: ${q(description)}`,
    "mode: subagent",
    "# Vùng ghi tĩnh = rules.json → roles[].writes + role_common_writes. Mục docs/_shared/**/_index.md giao",
    "# cho vai thay đổi theo đầu mục, không biểu diễn tĩnh được — phần đó (kể cả _index.md và mục của vai",
    "# khác nằm trong một mẫu **) OpenCode dựa lớp kiểm sau bước: role-write-check của agent chính.",
    "permission:",
    "  edit:",
    '    "*": deny',
  ]
  for (const p of rolePatterns(role, undefined, pathMap)) lines.push(`    ${q(p)}: allow`)
  lines.push("  task:", '    "*": deny', "---", ...pointerBody(role.name))
  return lines.join("\n")
}

/**
 * Mọi file trỏ của một agent, đường dẫn tương đối gốc dự án — `install` ghi, `install --check` so.
 * @returns {{client:string, rel:string, content:string}[]}
 */
export function agentPointerFiles(role, agentMd, pathMap = null) {
  const description = agentDescription(agentMd)
  return [
    { client: "claude", rel: `${AGENT_POINTER_DIRS.claude}/${role.name}.md`, content: claudeAgentFile(role, description) },
    { client: "opencode", rel: `${AGENT_POINTER_DIRS.opencode}/${role.name}.md`, content: opencodeAgentFile(role, description, pathMap) },
  ]
}
