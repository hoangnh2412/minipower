#!/usr/bin/env node
/**
 * Minipower CLI — install (wire IDE) · init (cây dự án + .minipower/) · migrate (cây cũ → cây docgraph).
 * ADR-031 · ADR-034 · ADR-047. Node ≥ 22, không dependency.
 *
 *   node cli/minipower.mjs install [--agents id,…|all]
 *   node cli/minipower.mjs init
 *   node cli/minipower.mjs migrate [--apply]
 *   (flag --client / --answers chỉ cho CI)
 */

import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  renameSync,
  rmdirSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs"
import { spawnSync } from "node:child_process"
import { homedir, userInfo } from "node:os"
import { basename, dirname, join, relative, resolve, sep } from "node:path"
import { stdin, stdout } from "node:process"
import * as readline from "node:readline/promises"
import { fileURLToPath } from "node:url"

let DatabaseSync = null
try {
  ;({ DatabaseSync } = await import("node:sqlite"))
} catch {
  DatabaseSync = null
}

import {
  AGENT_POINTER_DIRS,
  AGENT_SOURCE_DIR,
  GENERATED_MARK,
  agentPointerFiles,
  agentSkills,
  claudeSettingsFragment,
  isGeneratedPlugin,
  jsonFile,
  opencodePluginFiles,
  projectProviders,
} from "../src/core/hooks/lib/install-fragments.js"
import { readPathMap, resolveSurfaces, validateProfile, validateUserProfile } from "../src/core/hooks/lib/profile-guard.js"
import {
  AGENT_SHARED_PREFIXES,
  DOC_PATHS,
  INSTALL_EXCLUDE_PREFIXES,
  INSTALL_HOOKS,
  PROVIDER_KEYS,
  RULES,
  optionalMatches,
  skillsOptionalProblems,
  whenLabel,
} from "../src/core/hooks/lib/rules.js"
import { listAgents, listLeafSkills } from "../src/core/hooks/lib/skill-catalog.js"

const CLIENT_ORDER = ["cursor", "claude", "opencode"]
const FACES = ["docs", "tasks", "chat", "code"]
const NO_MCP = new Set(["local", "none"])

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, "..")
/** Runtime + skeleton + templates (ADR-047). */
const CORE = join(REPO, "src", "core")
const CLIENTS = JSON.parse(readFileSync(join(HERE, "clients.json"), "utf8"))

/**
 * Cây docgraph mà `init` dựng và `init --check` soát (ADR-047 đợt 3, nháp §16).
 * Nhóm `docs` chỉ khi có bề mặt docs; `memory/agents/` có ở mọi dự án (bài học theo vai, có commit).
 */
const NEW_TREE_DOCS = [
  "assets/client",
  "assets/survey",
  "assets/meeting-note",
  "assets/links",
  "assets/archive",
  "workflows",
  "docs/_shared",
  "docs/_governance",
  "delivery",
]
const NEW_TREE_ALWAYS = ["memory/agents"]

/**
 * Nhánh cây cũ (trước ADR-047): đúng 7 folder dưới `docs/` + 3 folder nháp / đầu vào cũ — kê đúng tên,
 * KHÔNG theo mẫu số (`docs/01-auth/` là module của cây mới). So không phân biệt hoa thường.
 */
// nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
const OLD_DOCS_BRANCHES = ["00-governance", "01-project", "02-baseline", "03-modules", "04-platform", "05-traceability", "06-changes"]
// nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
const OLD_TOP = ["brainstorm", "assets/public", "assets/internal"]
const OLD_ENTRIES = [...OLD_DOCS_BRANCHES.map((b) => `docs/${b}`), ...OLD_TOP]

function die(msg, code = 1) {
  process.stderr.write(msg + "\n")
  process.exit(code)
}

function parseArgs(argv) {
  const flags = {}
  const rest = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith("--")) {
      const key = a.slice(2)
      const next = argv[i + 1]
      if (!next || next.startsWith("--")) flags[key] = true
      else {
        flags[key] = next
        i++
      }
    } else rest.push(a)
  }
  return { cmd: rest[0], flags, rest: rest.slice(1) }
}

/**
 * Lệnh ghi đĩa (`init`, `migrate`, `install`): không đối số vị trí, không flag lạ, đúng kiểu — gõ sai
 * (`migrate <dir> --apply`, `--targte`) thì dừng trước khi ghi, không chạy nhầm vào thư mục đang đứng.
 */
function strictArgs(cmd, flags, rest, spec) {
  if (rest.length) die(`${cmd}: không nhận đối số vị trí (${rest.join(" ")}) — thư mục dự án truyền bằng --target DIR`)
  for (const [k, v] of Object.entries(flags)) {
    if (!Object.hasOwn(spec, k)) die(`${cmd}: flag lạ --${k} — chỉ nhận ${Object.keys(spec).map((f) => `--${f}`).join(", ")}`)
    if (spec[k] === "bool" && v !== true) die(`${cmd}: --${k} không nhận giá trị (gặp "${v}")`)
    if (spec[k] === "string" && v === true) die(`${cmd}: --${k} cần giá trị`)
  }
}

function osUser() {
  try {
    return userInfo().username || process.env.USER || process.env.USERNAME || ""
  } catch {
    return process.env.USER || process.env.USERNAME || ""
  }
}

function copyTree(src, dest) {
  if (!existsSync(src)) return
  mkdirSync(dest, { recursive: true })
  for (const e of readdirSync(src, { withFileTypes: true })) {
    if (e.name === ".DS_Store") continue
    const s = join(src, e.name)
    const d = join(dest, e.name)
    if (e.isDirectory()) copyTree(s, d)
    else if (!existsSync(d)) copyFileSync(s, d)
  }
}

/** Danh sách path thật của một surface (pathMap cho phép chuỗi hoặc mảng). */
function surfacePaths(spec, pathMap) {
  const raw = pathMap?.[spec.id]
  if (!raw) return [spec.path]
  return Array.isArray(raw) ? raw : [raw]
}

function applyLayout(target, surfaces, pathMap) {
  const picked = new Set(surfaces)
  if (picked.has("docs")) {
    copyTree(join(CORE, "project-skeleton"), target)
    copyTree(join(CORE, "docs-skeleton"), join(target, "docs"))
  } else {
    copyTree(join(CORE, "project-skeleton", "memory"), join(target, "memory"))
  }
  for (const spec of RULES.project_surfaces) {
    if (spec.id === "docs" || !picked.has(spec.id)) continue
    const src = join(CORE, "surface-skeleton", spec.id)
    if (!existsSync(src)) continue
    for (const destPath of surfacePaths(spec, pathMap)) copyTree(src, join(target, destPath))
  }
}

function writeSurfaceIndex(target, surfaces, pathMap) {
  const code = RULES.project_surfaces.filter((s) => s.id !== "docs" && surfaces.includes(s.id))
  const readme = join(target, "README.md")
  if (!code.length || !existsSync(readme)) return
  const rows = code.map((s) => {
    const paths = surfacePaths(s, pathMap)
    const col = paths.map((p) => `\`${p}/\``).join(" · ")
    return `| ${col} | ${s.role} |`
  }).join("\n")
  const block = [
    "## Code",
    "",
    "<!-- surfaces:start -->",
    "| Thư mục | Vai trò |",
    "|---------|---------|",
    rows,
    "<!-- surfaces:end -->",
    "",
  ].join("\n")
  const text = readFileSync(readme, "utf8")
  const re = /## Code\n\n<!-- surfaces:start -->[\s\S]*?<!-- surfaces:end -->\n?/
  const next = re.test(text) ? text.replace(re, block) : `${text.replace(/\s*$/, "\n\n")}${block}`
  writeFileSync(readme, next)
}

/**
 * Link gãy `dest` có phải bản cài minipower cũ không: đích của nó kết thúc bằng cùng đoạn tương đối
 * gốc repo với `abs` (`src/core`, `src/skills/<lá>`, `src/agents/<agent>`) — repo minipower đã dời chỗ.
 */
function isOldMinipowerLink(dest, abs) {
  const t = linkTarget(dest)
  const tail = relative(REPO, abs).split(sep).join("/")
  const norm = (p) => (process.platform === "win32" ? p.split(sep).join("/").toLowerCase() : p.split(sep).join("/"))
  return Boolean(t) && !tail.startsWith("..") && norm(t).endsWith(`/${norm(tail)}`)
}

function linkPath(src, dest) {
  const abs = resolve(src)
  mkdirSync(dirname(dest), { recursive: true })
  const isDir = lstatSync(abs).isDirectory()
  const st = lstatSync(dest, { throwIfNoEntry: false })
  if (st) {
    if (!st.isSymbolicLink()) return "exists"
    // link (cả junction): còn sống → thay bằng link về repo này; gãy mà là bản minipower cũ → thay;
    // gãy mà trỏ chỗ khác → dừng (không đoán của ai)
    if (!existsSync(dest) && !isOldMinipowerLink(dest, abs)) {
      die(`${dest}: link gãy trỏ ${linkTarget(dest)} — không phải bản cài minipower cũ (đích không kết thúc bằng ${relative(REPO, abs).split(sep).join("/")}); gỡ tay link này rồi chạy lại minipower install`)
    }
    unlinkSync(dest)
  }
  try {
    if (isDir) symlinkSync(abs, dest, process.platform === "win32" ? "junction" : "dir")
    else symlinkSync(abs, dest)
    return "symlink"
  } catch {
    if (isDir) cpSync(abs, dest, { recursive: true })
    else copyFileSync(abs, dest)
    return "copy"
  }
}

function isOurs(cmd) {
  const s = String(cmd || "")
  // Lệnh hiện hành: `node .minipower/core/hooks/bin/…` (mọi client). Bản cài trước ghi đường dẫn tuyệt
  // đối tới `src/core` rồi nối `/hooks/bin/` → trên Windows là `…\src\core/hooks/bin/…`: mẫu `core/hooks/bin`
  // viết `/` để nhận ra và dọn khi cài lại (bản `join` dấu `\` không khớp → hook nhân đôi).
  const current = [".minipower/core", "minipower/src/core/hooks", join("core", "hooks", "bin"), "core/hooks/bin"]
  const legacy = [
    "minipower-sdlc",
    "minipower-router",
    join("sdlc", "hooks", "bin"),
    join("router", "hooks", "bin"),
    // nhắc tên cũ có chủ đích: dọn hook của bản cài cũ khi cài lại
    "minipower/sdlc/hooks",
    "minipower/src/router/hooks", // nhắc tên cũ có chủ đích: dọn hook của bản cài cũ khi cài lại
  ]
  return [...current, ...legacy].some((p) => s.includes(p))
}

// Gỡ hook của minipower ở MỌI sự kiện đang có (kể cả sự kiện fragment mới không còn dùng),
// rồi thêm lại đúng những gì fragment khai. Sự kiện chỉ còn hook của minipower → bỏ hẳn khoá.
function mergeClaude(cur, frag) {
  const next = { ...cur, hooks: {} }
  const events = new Set([...Object.keys(cur.hooks || {}), ...Object.keys(frag.hooks || {})])
  for (const event of events) {
    const groups = Array.isArray((cur.hooks || {})[event]) ? (cur.hooks || {})[event] : []
    const kept = groups
      .map((g) => ({ ...g, hooks: (g.hooks || []).filter((h) => !isOurs(h.command)) }))
      .filter((g) => (g.hooks || []).length)
    const merged = [...kept, ...((frag.hooks || {})[event] || [])]
    if (merged.length) next.hooks[event] = merged
  }
  return next
}

function mergeCursor(cur, frag) {
  const next = { version: cur.version || frag.version || 1, hooks: {} }
  const events = new Set([...Object.keys(cur.hooks || {}), ...Object.keys(frag.hooks || {})])
  for (const event of events) {
    const prev = Array.isArray((cur.hooks || {})[event]) ? (cur.hooks || {})[event] : []
    const kept = prev.filter((h) => !isOurs(h.command))
    const merged = [...kept, ...((frag.hooks || {})[event] || [])]
    if (merged.length) next.hooks[event] = merged
  }
  return next
}

function writeJson(path, obj) {
  mkdirSync(dirname(path), { recursive: true })
  if (existsSync(path)) copyFileSync(path, path + ".bak")
  writeFileSync(path, JSON.stringify(obj, null, 2) + "\n")
}

/** Đích thật của một link (symlink / junction), bỏ tiền tố `\\?\` của Windows; không phải link → null. */
function linkTarget(p) {
  const st = lstatSync(p, { throwIfNoEntry: false })
  if (!st || !st.isSymbolicLink()) return null
  return resolve(dirname(p), readlinkSync(p).replace(/^\\\\\?\\/, ""))
}

function insideRepo(p) {
  const a = resolve(p)
  const r = REPO
  return process.platform === "win32" ? a.toLowerCase().startsWith(r.toLowerCase()) : a.startsWith(r)
}

/**
 * Cài lại phải sạch: link `minipower-*` trỏ vào repo này mà tên **không còn trong catalog** (lá đã đổi
 * tên / bỏ) thì gỡ. Lá còn trong catalog nhưng không thuộc agent nào đang chọn → không gỡ ở đây, chỉ
 * đề xuất (`proposeRemovals`). Thư mục thật (người dùng tự tạo hoặc bản copy) không đụng — chỉ cảnh báo.
 */
function pruneStaleSkills(destRoot, catalog) {
  if (!existsSync(destRoot)) return []
  const notes = []
  for (const name of readdirSync(destRoot)) {
    if (!name.startsWith("minipower-") || catalog.has(name)) continue
    const p = join(destRoot, name)
    const t = linkTarget(p)
    if (t && insideRepo(t)) {
      unlinkSync(p)
      notes.push(`${name}:pruned`)
    } else if (!t) {
      process.stderr.write(`[minipower] ${p} không còn trong catalog nhưng không phải link của minipower — để nguyên, xoá tay nếu không dùng.\n`)
    }
  }
  return notes
}

/** Link đúng các lá `selected` vào thư mục skill của client. */
function installSkills(target, skillsRel, selected) {
  const destRoot = join(target, skillsRel)
  const leaves = new Map(listLeafSkills().map((s) => [s.name, s]))
  const notes = pruneStaleSkills(destRoot, new Set(leaves.keys()))
  for (const name of selected) {
    notes.push(`${name}:${linkPath(dirname(leaves.get(name).skillMd), join(destRoot, name))}`)
  }
  return notes
}

function cursorUserRulesDir() {
  const home = process.env.MINIPOWER_CURSOR_HOME || homedir()
  return join(home, ".cursor", "rules")
}

function cursorRulesSourceDir() {
  return join(HERE, "cursor", "rules")
}

function listCursorRuleFiles() {
  const rulesDir = cursorRulesSourceDir()
  if (!existsSync(rulesDir)) return []
  return readdirSync(rulesDir)
    .filter((f) => f.endsWith(".mdc"))
    .sort()
}

function installCursorUserRules() {
  const rulesDir = cursorRulesSourceDir()
  if (!existsSync(rulesDir)) die(`Thiếu ${rulesDir}`)
  const files = listCursorRuleFiles()
  if (!files.length) die(`Không có .mdc trong ${rulesDir}`)
  mkdirSync(cursorUserRulesDir(), { recursive: true })
  for (const f of files) {
    const src = join(rulesDir, f)
    const dest = join(cursorUserRulesDir(), f)
    if (existsSync(dest)) {
      try {
        unlinkSync(dest)
      } catch (e) {
        process.stderr.write(`[minipower] không xoá được ${dest}: ${e.message}\n`)
      }
    }
    const how = linkPath(src, dest)
    process.stdout.write(`✓ cursor user-rule ${dest} (${how})\n`)
  }
}

function installClient(id, target, dry, opts) {
  const spec = CLIENTS[id]
  if (!spec) die(`Client không hỗ trợ: ${id}. Có: ${Object.keys(CLIENTS).join(", ")}`)
  if (dry) {
    process.stdout.write(`[dry-run] ${id} → ${target} · ${opts.skills.length} skill vào ${spec.skillsRel}/\n`)
    if (id === "cursor" && opts.userRules !== false) {
      for (const f of listCursorRuleFiles()) {
        process.stdout.write(`[dry-run] cursor user-rule ${join(cursorUserRulesDir(), f)}\n`)
      }
    }
    return
  }

  if (spec.kind === "claude-settings") {
    // lệnh hook gọi `node .minipower/core/hooks/bin/<shim>.js` từ gốc dự án (link dựng ở installAgents)
    const frag = claudeSettingsFragment()
    const settings = join(target, spec.settingsRel)
    mkdirSync(dirname(settings), { recursive: true })
    const cur = existsSync(settings) ? JSON.parse(readFileSync(settings, "utf8")) : {}
    writeJson(settings, mergeClaude(cur, frag))
    process.stdout.write(`✓ ${id} settings ${settings}\n`)
  }

  if (spec.kind === "cursor-hooks") {
    const frag = JSON.parse(
      readFileSync(join(HERE, "cursor", "hooks", "hooks.fragment.json"), "utf8"),
    )
    const hooksPath = join(target, spec.hooksRel)
    mkdirSync(dirname(hooksPath), { recursive: true })
    const cur = existsSync(hooksPath) ? JSON.parse(readFileSync(hooksPath, "utf8")) : {}
    writeJson(hooksPath, mergeCursor(cur, frag))
    // lệnh hook Cursor chạy `node .minipower/core/hooks/bin/<shim>.js` từ gốc dự án
    const coreLink = join(minipowerDir(target), "core")
    process.stdout.write(`✓ cursor hooks; core ${coreLink} (${linkPath(CORE, coreLink)})\n`)
    const rulesDir = join(HERE, "cursor", "rules")
    if (existsSync(rulesDir)) {
      mkdirSync(join(target, spec.rulesRel), { recursive: true })
      for (const f of readdirSync(rulesDir)) {
        if (!f.endsWith(".mdc")) continue
        const dest = join(target, spec.rulesRel, f)
        linkPath(join(rulesDir, f), dest)
      }
    }
    if (opts.userRules !== false) installCursorUserRules()
  }

  if (spec.kind === "opencode") {
    const frag = JSON.parse(readFileSync(join(HERE, "opencode", "opencode.fragment.json"), "utf8"))
    const cfg = join(target, spec.configRel)
    const cur = existsSync(cfg) ? JSON.parse(readFileSync(cfg, "utf8")) : {}
    const instructions = [...new Set([...(cur.instructions || []), ...(frag.instructions || [])])]
    writeJson(cfg, { ...cur, ...frag, instructions })
    // Plugin sinh lại mỗi lần cài (ghi đè bản minipower sinh; bản người dùng tự viết đã chặn ở
    // opencodePluginConflicts trước khi ghi gì). Hook chạy qua `.minipower/core` (link dựng ở installAgents).
    const plugin = opencodePluginFiles(spec.pluginRel)
    for (const f of plugin) {
      const p = join(target, ...f.rel.split("/"))
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, f.content)
    }
    process.stdout.write(`✓ opencode plugin ${plugin.map((f) => f.rel).join(" · ")}\n`)
    const rulesSrc = join(HERE, "opencode", "rules")
    if (existsSync(rulesSrc)) {
      mkdirSync(join(target, spec.rulesRel), { recursive: true })
      for (const f of readdirSync(rulesSrc)) {
        copyFileSync(join(rulesSrc, f), join(target, spec.rulesRel, f))
      }
    }
    process.stdout.write(`✓ opencode config ${cfg}\n`)
  }

  const notes = installSkills(target, spec.skillsRel, opts.skills)
  const pruned = notes.filter((n) => n.endsWith(":pruned")).length
  process.stdout.write(
    `✓ ${id} skills ${notes.length - pruned} (${notes.filter((n) => n.endsWith(":copy")).length} copy${pruned ? `, gỡ ${pruned} link tên cũ` : ""})\n`,
  )
}

function parseCsv(raw) {
  return String(raw || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
}

async function cmdInstall(flags, rest) {
  if (flags.with || flags["list-modules"]) {
    die("--with / --list-modules đã bỏ (ADR-047): install cài theo agent — --agents <id,…|all> hoặc vai trong memory/profile.user.json.")
  }
  strictArgs("install", flags, rest, INSTALL_FLAGS)

  if (flags["print-user-rules"]) {
    const files = listCursorRuleFiles()
    if (!files.length) die(`Không có .mdc trong ${cursorRulesSourceDir()}`)
    const parts = files.map((f) => readFileSync(join(cursorRulesSourceDir(), f), "utf8"))
    process.stdout.write(parts.join("\n\n"))
    return
  }

  if (flags.check && !flags["dry-run"]) {
    let n = 0
    for (const { shim } of INSTALL_HOOKS) {
      if (!existsSync(join(CORE, "hooks", "bin", `${shim}.js`))) die(`Thiếu shim ${shim}.js`)
      n++
    }
    const target = resolve(flags.target || process.cwd())
    const checkPathMap = readPathMap(target)
    const { names, errors } = checkAgents(target, checkPathMap)
    const clients = recordedClients(target)
    const opencode = opencodeInstalled(target)
    if (names.length || clients.length || opencode) {
      errors.push(...checkCoreLink(target))
      errors.push(...checkVersionFile(target))
    }
    if (clients.includes("claude")) errors.push(...checkClaudeSettings(target))
    errors.push(...checkProfileAgents(target, names))
    const optional = checkOptionalSkills(target, names, clients)
    errors.push(...optional.errors)
    if (opencode) errors.push(...checkOpencodePlugin(target))
    if (errors.length) die(errors.map((e) => `FAIL ${e}`).join("\n"))
    process.stdout.write(
      `(--check) ${n} shim có mặt · ${names.length} agent: link .agents/ đúng, file trỏ khớp từng byte${names.length || clients.length || opencode ? ` · VERSION ${toolkitVersion()}` : ""}${clients.includes("claude") ? " · .claude/settings.json đủ hook" : ""}${optional.checked ? " · skill tuỳ chọn khớp provider" : ""}${opencode ? " · plugin OpenCode khớp từng byte" : ""}. Không ghi.\n`,
    )
    return
  }

  const flagged = Boolean(flags.client)
  let target = resolve(flags.target || process.cwd())
  let clients = flagged ? parseCsv(flags.client) : []
  let userRules = flags["no-user-rules"] !== true

  if (flags.print) {
    if (!clients.length) die(" --print cần --client claude (hoặc chạy install không flag để hỏi).")
    if (clients.includes("claude")) process.stdout.write(jsonFile(claudeSettingsFragment()))
    return
  }

  if (!flagged) {
    const asked = await promptInstall()
    target = asked.target
    clients = asked.clients
    userRules = asked.userRules
  }

  if (!clients.length) die("Thiếu client (cursor / claude / opencode).")
  for (const id of clients) if (!CLIENTS[id]) die(`Client không hỗ trợ: ${id}. Có: ${Object.keys(CLIENTS).join(", ")}`)

  const roles = resolveAgents(flags.agents, target)
  const catalog = listLeafSkills().map((s) => s.name)
  const optionalProblems = skillsOptionalProblems(RULES.roles, catalog)
  if (optionalProblems.length) die(`rules.json → roles[].skills_optional:\n  ${optionalProblems.join("\n  ")}`)
  const providers = readProviders(target)
  const skills = [...new Set(roles.flatMap((r) => agentSkills(r, catalog, providers)))].sort()
  const dry = flags["dry-run"] === true

  process.stdout.write(
    [
      `Repo: ${REPO}`,
      `Target: ${target}`,
      `Client: ${clients.join(", ")}`,
      `Agent: ${roles.map((r) => r.id).join(", ")}${flags.agents ? "" : " (vai trong memory/profile.user.json)"}`,
      `Provider (memory/profile.json): ${PROVIDER_KEYS.map((k) => `${k} = ${providers[k]}`).join(" · ")}`,
      `Skills: ${skills.length} lá — skill của vai + skill tuỳ chọn khớp provider + dùng chung (${AGENT_SHARED_PREFIXES.map((p) => `${p}*`).join(", ")}), trừ ${INSTALL_EXCLUDE_PREFIXES.map((p) => `${p}*`).join(", ")}`,
      "",
    ].join("\n"),
  )

  if (!dry && clients.includes("opencode")) {
    const own = opencodePluginConflicts(target)
    if (own.length) {
      die(
        [
          `install: ${own.join(" · ")} đã có và không phải bản do minipower sinh (dòng đầu thiếu "${GENERATED_MARK}") — dừng, chưa ghi gì.`,
          "  File bạn tự viết: đổi tên / dời đi rồi cài lại. Bản cài cũ của minipower (chép trước khi có dòng này) hoặc link tay tới repo: xoá rồi cài lại.",
        ].join("\n"),
      )
    }
  }

  const pathMap = readPathMap(target)
  for (const id of clients) installClient(id, target, dry, { userRules, skills })
  installAgents(target, roles, dry, pathMap)
  proposeRemovals(target, roles, skills, clients, catalog, providers)
  if (!dry) recordInstalledClients(target, clients)
}

/**
 * Provider của dự án đích: skill tuỳ chọn của vai (`roles[].skills_optional`, ADR-047 QĐ-10) cài theo
 * `memory/profile.json`. Chưa có file / provider thiếu hoặc lạ → dừng, chưa ghi gì: không cài hết lá
 * tuỳ chọn, cũng không bỏ hết.
 */
function readProviders(target) {
  const p = join(target, "memory", "profile.json")
  if (!existsSync(p)) {
    die(`install: chưa biết provider của dự án — ${p} chưa có: chạy \`minipower init\` trước (skill kênh tasks / chat / docs / vcs cài theo ${PROVIDER_KEYS.join(" · ")} khai ở đó)`)
  }
  const { providers, errors } = projectProviders(readJsonOrDie(p))
  if (errors.length) die(`install: ${p} — ${errors.join("; ")}`)
  return providers
}

const INSTALL_FLAGS = {
  client: "string",
  target: "string",
  agents: "string",
  check: "bool",
  "dry-run": "bool",
  print: "bool",
  "print-user-rules": "bool",
  "no-user-rules": "bool",
}

const AGENT_PREFIX = "minipower-agent-"

/** `minipower-agent-{id}` hoặc `{id}` → vai; lạ → null. */
function roleByToken(token) {
  const id = token.startsWith(AGENT_PREFIX) ? token.slice(AGENT_PREFIX.length) : token
  return RULES.roles.find((r) => r.id === id) || null
}

/**
 * Agent cần cài: `--agents` (id vai / `minipower-agent-{id}` / `all`), không có cờ → `roles` trong
 * `memory/profile.user.json` của dự án đích. Không có cả hai, hoặc id lạ → dừng, không cài mặc định.
 */
function resolveAgents(raw, target) {
  let tokens
  let from
  if (raw) {
    tokens = parseCsv(raw)
    from = "--agents"
  } else {
    const p = join(target, "memory", "profile.user.json")
    if (!existsSync(p)) {
      die(`install: chưa biết vai — ${p} chưa có: chạy \`minipower init\` hoặc truyền --agents <id,…|all> (id: ${RULES.roles.map((r) => r.id).join(", ")})`)
    }
    const roles = readJsonOrDie(p).roles
    if (!Array.isArray(roles) || !roles.length) {
      die(`install: chưa biết vai — ${p} không có roles: chạy \`minipower init\` hoặc truyền --agents <id,…|all>`)
    }
    tokens = roles.map(String)
    from = p
  }
  const unknown = tokens.filter((t) => t !== "all" && !roleByToken(t))
  if (unknown.length) die(`install: vai lạ trong ${from}: ${unknown.join(", ")} — chỉ nhận: all, ${RULES.roles.map((r) => r.id).join(", ")}`)
  if (!tokens.length) die("install: --agents rỗng")
  if (tokens.includes("all")) return [...RULES.roles]
  const ids = new Set(tokens.map((t) => roleByToken(t).id))
  return RULES.roles.filter((r) => ids.has(r.id))
}

/** Nguồn agent trong repo: `src/agents/{name}/AGENT.md` — thiếu thì dừng (catalog lệch rules.json). */
function agentSource(role) {
  const a = listAgents().find((x) => x.name === role.name)
  if (!a || !existsSync(a.path)) die(`Thiếu ${join(REPO, "src", "agents", role.name, "AGENT.md")} — rules.json → roles lệch src/agents/`)
  return a
}

/**
 * Mỗi agent: link `.agents/{agent}/` → `src/agents/{agent}/` (cùng cơ chế `linkPath` của skill) và
 * ghi hai file trỏ (Claude Code + Cursor dùng chung · OpenCode) — luôn cả hai, client nào cũng vậy.
 * Link `.minipower/core` → `src/core` để hook `.claude/settings.json` (gồm `role-write-guard`,
 * `workflow-gate`) và lệnh kiểm của agent chính chạy được.
 */
function installAgents(target, roles, dry, pathMap = null) {
  const files = roles.flatMap((r) => agentPointerFiles(r, agentSource(r).path, pathMap))
  if (dry) {
    for (const r of roles) process.stdout.write(`[dry-run] ${AGENT_SOURCE_DIR}/${r.name} → src/agents/${r.name}\n`)
    for (const f of files) process.stdout.write(`[dry-run] ${f.rel}\n`)
    return
  }
  const coreLink = join(minipowerDir(target), "core")
  const coreHow = linkPath(CORE, coreLink)
  if (coreHow === "exists") {
    process.stderr.write(
      `[minipower] ${coreLink} đã có và KHÔNG phải link tới ${CORE} (thư mục thật / bản chép cũ) — để nguyên: hook và lệnh kiểm đang chạy bản đó, không phải repo này; install --check FAIL tới khi gỡ tay thư mục đó rồi cài lại.\n`,
    )
  }
  process.stdout.write(`✓ core ${coreLink} (${coreHow})\n`)
  for (const r of roles) {
    const how = linkPath(dirname(agentSource(r).path), join(target, AGENT_SOURCE_DIR, r.name))
    if (how === "exists") {
      process.stderr.write(`[minipower] ${join(target, AGENT_SOURCE_DIR, r.name)} đã có và không phải link — để nguyên; install --check sẽ FAIL tới khi gỡ tay rồi cài lại.\n`)
    }
    process.stdout.write(`✓ agent ${AGENT_SOURCE_DIR}/${r.name} (${how})\n`)
  }
  for (const f of files) {
    const p = join(target, ...f.rel.split("/"))
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, f.content)
  }
  process.stdout.write(`✓ file trỏ ${files.length}: ${Object.values(AGENT_POINTER_DIRS).map((d) => `${d}/`).join(" · ")}\n`)
}

/** Agent có dấu vết trên đĩa (link nguồn hoặc file trỏ) — tên `minipower-agent-*`. */
function installedAgentNames(target) {
  const names = new Set()
  const src = join(target, AGENT_SOURCE_DIR)
  if (existsSync(src)) for (const n of readdirSync(src)) if (n.startsWith(AGENT_PREFIX)) names.add(n)
  for (const d of Object.values(AGENT_POINTER_DIRS)) {
    const dir = join(target, ...d.split("/"))
    if (!existsSync(dir)) continue
    for (const f of readdirSync(dir)) if (f.startsWith(AGENT_PREFIX) && f.endsWith(".md")) names.add(f.slice(0, -3))
  }
  return [...names].sort()
}

const samePath = (a, b) => (process.platform === "win32" ? resolve(a).toLowerCase() === resolve(b).toLowerCase() : resolve(a) === resolve(b))

/**
 * `install --check` phần agent: với mọi agent đã cài, link `.agents/{agent}` trỏ đúng `src/agents/{agent}`
 * và hai file trỏ trùng khít từng byte nội dung sinh lại từ rules.json + AGENT.md. Lệch / thiếu → lỗi.
 */
function checkAgents(target, pathMap = null) {
  const names = installedAgentNames(target)
  const errors = []
  for (const name of names) {
    const role = RULES.roles.find((r) => r.name === name)
    if (!role) {
      errors.push(`${name}: có trên đĩa nhưng không phải agent trong rules.json → roles — gỡ tay (${AGENT_SOURCE_DIR}/ và file trỏ)`)
      continue
    }
    const link = join(target, AGENT_SOURCE_DIR, name)
    const want = join(REPO, "src", "agents", name)
    const t = linkTarget(link)
    if (!lstatSync(link, { throwIfNoEntry: false })) errors.push(`${AGENT_SOURCE_DIR}/${name}: thiếu — chạy lại minipower install`)
    else if (!t) errors.push(`${AGENT_SOURCE_DIR}/${name}: không phải link tới repo (bản copy / thư mục tự tạo) — gỡ rồi chạy lại minipower install`)
    else if (!samePath(t, want)) errors.push(`${AGENT_SOURCE_DIR}/${name}: trỏ ${t}, cần ${want} — chạy lại minipower install`)
    for (const f of agentPointerFiles(role, agentSource(role).path, pathMap)) {
      const p = join(target, ...f.rel.split("/"))
      if (!existsSync(p)) errors.push(`${f.rel}: thiếu — chạy lại minipower install`)
      else if (!readFileSync(p).equals(Buffer.from(f.content, "utf8"))) {
        errors.push(`${f.rel}: lệch nội dung sinh từ rules.json + AGENT.md (file máy sinh — không sửa tay) — chạy lại minipower install`)
      }
    }
  }
  return { names, errors }
}

/** Client đã cài theo `.minipower/clients.json`; chưa có file → []. */
function recordedClients(target) {
  const p = join(minipowerDir(target), "clients.json")
  if (!existsSync(p)) return []
  const clients = readJsonOrDie(p).clients
  if (!Array.isArray(clients)) die(`${p}: thiếu mảng clients — chạy lại minipower install`)
  return clients
}

/**
 * `.minipower/core` phải là link (symlink / junction) tới `src/core` của repo này — mọi hook
 * (`.claude/settings.json`, Cursor, plugin OpenCode) và lệnh kiểm của agent chính chạy qua nó. Thư mục
 * thật / bản chép cũ vẫn "có file" nhưng chạy code cũ.
 */
function checkCoreLink(target) {
  const link = join(minipowerDir(target), "core")
  if (!lstatSync(link, { throwIfNoEntry: false })) {
    return [".minipower/core: thiếu — hook và lệnh kiểm của agent chính không chạy được; chạy lại minipower install"]
  }
  const t = linkTarget(link)
  if (!t) return [`.minipower/core: không phải link tới ${CORE} (thư mục thật / bản chép cũ — hook chạy code cũ) — gỡ tay rồi chạy lại minipower install`]
  if (!samePath(t, CORE)) return [`.minipower/core: trỏ ${t}${existsSync(link) ? "" : " (không còn)"}, cần ${CORE} — chạy lại minipower install`]
  return []
}

/** `.claude/settings.json` có đủ mọi hook của fragment — đúng sự kiện, đúng matcher, đúng lệnh từng chữ. */
function checkClaudeSettings(target) {
  const rel = CLIENTS.claude.settingsRel
  const p = join(target, ...rel.split("/"))
  if (!existsSync(p)) return [`${rel}: thiếu — chạy lại minipower install`]
  const cur = readJsonOrDie(p)
  const errors = []
  for (const [event, groups] of Object.entries(claudeSettingsFragment().hooks)) {
    const have = Array.isArray(cur.hooks?.[event]) ? cur.hooks[event] : []
    for (const g of groups) {
      for (const h of g.hooks) {
        if (have.some((x) => x && x.matcher === g.matcher && (x.hooks || []).some((y) => y && y.command === h.command))) continue
        const shim = /bin\/([\w-]+)\.js/.exec(h.command)[1]
        errors.push(`${rel}: thiếu hook ${shim} (${event}${g.matcher ? ` ${g.matcher}` : ""}) hoặc lệnh lệch bản sinh — chạy lại minipower install`)
      }
    }
  }
  return errors
}

/** Vai khai trong `memory/profile.user.json → roles` phải có agent đã cài. */
function checkProfileAgents(target, names) {
  const p = join(target, "memory", "profile.user.json")
  if (!existsSync(p)) return []
  const roles = readJsonOrDie(p).roles
  if (!Array.isArray(roles)) return []
  return roles.map(String).flatMap((id) => {
    const role = RULES.roles.find((r) => r.id === id)
    if (!role) return [`memory/profile.user.json: vai "${id}" không có trong rules.json → roles`]
    return names.includes(role.name) ? [] : [`${role.name}: vai ${id} khai trong memory/profile.user.json mà agent chưa cài — chạy lại minipower install`]
  })
}

/**
 * `install --check` phần skill tuỳ chọn (ADR-047 QĐ-10): với agent đã cài, trong thư mục skill của mọi client
 * ghi ở `.minipower/clients.json` — lá tuỳ chọn khớp provider của `memory/profile.json` mà thiếu → lỗi; lá
 * tuỳ chọn không khớp mà vẫn còn (đổi provider chưa gỡ) và không agent đã cài nào cần → lỗi.
 * @returns {{errors: string[], checked: boolean}} `checked` = có agent đã cài mang skill tuỳ chọn
 */
function checkOptionalSkills(target, names, clients) {
  const roles = names.map((n) => RULES.roles.find((r) => r.name === n)).filter((r) => r && r.skills_optional.length)
  if (!roles.length) return { errors: [], checked: false }
  const p = join(target, "memory", "profile.json")
  if (!existsSync(p)) return { errors: ["memory/profile.json: thiếu — không soát được skill tuỳ chọn theo provider; chạy minipower init"], checked: true }
  const { providers, errors } = projectProviders(readJsonOrDie(p))
  if (errors.length) return { errors: errors.map((e) => `memory/profile.json: ${e}`), checked: true }
  const catalog = listLeafSkills().map((s) => s.name)
  const wanted = new Set(roles.flatMap((r) => agentSkills(r, catalog, providers)))
  const out = new Map()
  for (const id of clients) {
    const rel = CLIENTS[id].skillsRel
    for (const r of roles) {
      for (const o of r.skills_optional) {
        if (INSTALL_EXCLUDE_PREFIXES.some((x) => o.skill.startsWith(x))) continue
        const key = `${rel}/${o.skill}`
        const present = Boolean(lstatSync(join(target, ...rel.split("/"), o.skill), { throwIfNoEntry: false }))
        if (optionalMatches(o, providers) && !present && !out.has(key)) {
          out.set(key, `${key}: thiếu — ${r.name} cần khi ${whenLabel(o.when)} (memory/profile.json) — chạy lại minipower install`)
        } else if (!wanted.has(o.skill) && present && !out.has(key)) {
          const now = Object.keys(o.when).map((k) => `${k} = ${providers[k]}`).join(" + ")
          out.set(key, `${key}: đã cài mà không khớp provider — lá cần ${whenLabel(o.when)}, memory/profile.json khai ${now}; gỡ theo đề xuất của minipower install, hoặc sửa profile.json`)
        }
      }
    }
  }
  return { errors: [...out.values()], checked: true }
}

/** File plugin OpenCode đã có trên đĩa mà không mang dòng sinh của minipower (người dùng tự viết / bản cũ). */
function opencodePluginConflicts(target) {
  return opencodePluginFiles(CLIENTS.opencode.pluginRel)
    .map((f) => f.rel)
    .filter((rel) => {
      const p = join(target, ...rel.split("/"))
      return existsSync(p) && !isGeneratedPlugin(readFileSync(p, "utf8"))
    })
}

/** Đã cài OpenCode: `.minipower/clients.json` có `opencode`, hoặc entry plugin có trên đĩa. */
function opencodeInstalled(target) {
  const entry = join(target, ...CLIENTS.opencode.pluginRel.split("/"))
  if (lstatSync(entry, { throwIfNoEntry: false })) return true
  const p = join(minipowerDir(target), "clients.json")
  if (!existsSync(p)) return false
  const clients = readJsonOrDie(p).clients
  if (!Array.isArray(clients)) die(`${p}: thiếu mảng clients — chạy lại minipower install`)
  return clients.includes("opencode")
}

/** `install --check` phần plugin OpenCode: mọi file sinh có mặt, trùng khít từng byte bản sinh lại. */
function checkOpencodePlugin(target) {
  const errors = []
  for (const f of opencodePluginFiles(CLIENTS.opencode.pluginRel)) {
    const p = join(target, ...f.rel.split("/"))
    if (!existsSync(p)) errors.push(`${f.rel}: thiếu — chạy lại minipower install`)
    else if (!readFileSync(p).equals(Buffer.from(f.content, "utf8"))) {
      errors.push(`${f.rel}: lệch bản sinh từ cli/opencode/plugins/ (file máy sinh — không sửa tay) — chạy lại minipower install`)
    }
  }
  return errors
}

/**
 * Chạy lại khi vai hoặc provider đổi: agent / skill đã cài mà không còn trong danh sách → chỉ in đề xuất gỡ
 * kèm lệnh, không xoá gì (người quyết). Skill tuỳ chọn của vai đang chọn mà không còn khớp provider trong
 * `memory/profile.json` in thành nhóm riêng. Lệnh dùng `unlinkSync`: gỡ link / file, không đi vào thư mục
 * link trỏ tới.
 */
function proposeRemovals(target, roles, skills, clients, catalog, providers) {
  const keepAgents = new Set(roles.map((r) => r.name))
  const keepSkills = new Set(skills)
  const inCatalog = new Set(catalog)
  /** skill tuỳ chọn của vai đang chọn, không khớp provider và không vai nào khác cần → điều kiện của nó */
  const offProvider = new Map()
  for (const r of roles) {
    for (const o of r.skills_optional) {
      if (!keepSkills.has(o.skill) && !optionalMatches(o, providers) && !offProvider.has(o.skill)) offProvider.set(o.skill, whenLabel(o.when))
    }
  }
  const out = []
  const cmd = (paths) => `node -e "for (const p of [${paths.map((p) => `'${p}'`).join(",")}]) require('fs').unlinkSync(p)"`
  for (const name of installedAgentNames(target).filter((n) => !keepAgents.has(n))) {
    const paths = [`${AGENT_SOURCE_DIR}/${name}`, ...Object.values(AGENT_POINTER_DIRS).map((d) => `${d}/${name}.md`)]
    const present = paths.filter((p) => lstatSync(join(target, ...p.split("/")), { throwIfNoEntry: false }))
    out.push(`  - agent ${name} không còn trong danh sách vai — ${present.join(" · ")}`, `      ${cmd(present)}`)
  }
  for (const id of clients) {
    const rel = CLIENTS[id].skillsRel
    const dir = join(target, ...rel.split("/"))
    if (!existsSync(dir)) continue
    const extra = readdirSync(dir).filter((n) => n.startsWith("minipower-") && inCatalog.has(n) && !keepSkills.has(n)).sort()
    const group = (names, head) => {
      if (!names.length) return
      const links = names.filter((n) => linkTarget(join(dir, n)))
      const real = names.filter((n) => !linkTarget(join(dir, n)))
      out.push(`  - ${id}: ${names.length} ${head}`)
      if (links.length) out.push(`      ${cmd(links.map((n) => `${rel}/${n}`))}`)
      if (real.length) out.push(`      thư mục thật (không phải link) — xoá tay nếu không dùng: ${real.map((n) => `${rel}/${n}`).join(", ")}`)
    }
    const off = extra.filter((n) => offProvider.has(n))
    group(off, `skill tuỳ chọn không còn khớp provider trong memory/profile.json — ${off.map((n) => `${n} (cần ${offProvider.get(n)})`).join(", ")}`)
    const rest = extra.filter((n) => !offProvider.has(n))
    group(rest, `skill không thuộc agent nào đang chọn — ${rest.join(", ")}`)
  }
  if (!out.length) return
  process.stdout.write(
    [`\nĐề xuất gỡ — install không tự xoá; người đồng ý thì chạy lệnh ở thư mục dự án ${target}:`, ...out, ""].join("\n"),
  )
}

function minipowerDir(target) {
  return join(target, ".minipower")
}

/** Version của bộ công cụ — `src/.claude-plugin/plugin.json` là nguồn duy nhất. */
function toolkitVersion() {
  return JSON.parse(readFileSync(join(REPO, "src", ".claude-plugin", "plugin.json"), "utf8")).version
}

/**
 * `.minipower/VERSION` — bản cài tự khai version, để câu hỏi "bản cài cũ hay luật không chạy?" trả lời
 * được bằng một lệnh `cat` thay vì suy đoán (WRK-005 task #1 đã mất một lượt đo chỉ để loại giả thuyết này).
 * Cài bằng link `.minipower/core` thì file này luôn khớp; bản chép tay thì đây là chỗ duy nhất lộ ra lệch.
 */
function writeVersionFile(target) {
  const dir = minipowerDir(target)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, "VERSION"), `${toolkitVersion()}\n`)
}

/** `--check`: VERSION phải có và khớp version đang cài. */
function checkVersionFile(target) {
  const p = join(minipowerDir(target), "VERSION")
  if (!existsSync(p)) return [".minipower/VERSION: thiếu — bản cài không tự khai version; chạy lại minipower install"]
  const got = readFileSync(p, "utf8").trim()
  const want = toolkitVersion()
  if (got !== want) {
    return [`.minipower/VERSION: ghi ${got || "(rỗng)"}, bản đang cài là ${want} — chạy lại minipower install`]
  }
  return []
}

function writeClientsJson(target, extraClients = []) {
  const dir = minipowerDir(target)
  mkdirSync(dir, { recursive: true })
  const p = join(dir, "clients.json")
  const prev = existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : { clients: [] }
  const set = new Set([...(prev.clients || []), ...extraClients])
  writeFileSync(p, jsonFile({ clients: [...set].sort(), factory_root: REPO }))
}

function writeFactoryLauncher(target) {
  writeClientsJson(target, [])
  writeVersionFile(target)
  const bin = join(minipowerDir(target), "bin")
  mkdirSync(bin, { recursive: true })
  const dest = join(bin, "minipower")
  writeFileSync(
    dest,
    `#!/usr/bin/env node
import { readFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
const root = dirname(dirname(fileURLToPath(import.meta.url)))
const cfg = JSON.parse(readFileSync(join(root, "clients.json"), "utf8"))
if (!cfg.factory_root) {
  process.stderr.write("Thiếu factory_root trong .minipower/clients.json\\n")
  process.exit(1)
}
const cli = join(cfg.factory_root, "cli", "minipower.mjs")
const r = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { stdio: "inherit" })
process.exit(r.status === null ? 1 : r.status)
`,
  )
  try {
    chmodSync(dest, 0o755)
  } catch (e) {
    process.stderr.write(`[minipower] chmod ${dest}: ${e.message}\n`)
  }
}

function recordInstalledClients(target, clients) {
  writeClientsJson(target, clients)
  writeFactoryLauncher(target)
}

function ensureSqlite(dir) {
  const dbPath = join(dir, "minipower.sqlite")
  if (DatabaseSync) {
    const db = new DatabaseSync(dbPath)
    db.exec(`CREATE TABLE IF NOT EXISTS intent_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ts TEXT NOT NULL,
    prompt TEXT,
    skill TEXT
  );`)
    db.close()
    return
  }
  writeFileSync(dbPath, "")
  writeFileSync(
    join(dir, "schema.sql"),
    "CREATE TABLE IF NOT EXISTS intent_log (id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, prompt TEXT, skill TEXT);\n",
  )
}

function requiredAnswers() {
  return [
    "project_name",
    "project_summary",
    "docs_provider",
    "tasks_provider",
    "chat_provider",
    "code_provider",
    "user_name",
    "honorific",
    "roles",
    "minipower_experience",
  ]
}

async function promptInstall() {
  const rl = readline.createInterface({ input: stdin, output: stdout, terminal: Boolean(stdin.isTTY) })
  const iter = rl[Symbol.asyncIterator]()
  try {
    stdout.write(`Minipower install → factory ${REPO}\nEnter = mặc định. Không tự dò client.\n`)
    stdout.write(`Thư mục dự án [${process.cwd()}]: `)
    const target = resolve(await nextLine(iter, process.cwd()))

    const clientOpts = CLIENT_ORDER.filter((id) => CLIENTS[id])
    stdout.write("\nClient (nhiều số: 1,2)\n")
    clientOpts.forEach((id, i) => {
      const d = i === 0 ? "  ← mặc định" : ""
      stdout.write(`  ${i + 1}) ${id}${d}\n`)
    })
    let clients = []
    for (;;) {
      const raw = (await nextLine(iter, "1")) || "1"
      const parts = raw.split(/[,\s]+/).filter(Boolean)
      const ids = []
      let ok = true
      for (const p of parts) {
        const n = Number(p)
        if (Number.isInteger(n) && n >= 1 && n <= clientOpts.length) ids.push(clientOpts[n - 1])
        else if (CLIENTS[p]) ids.push(p)
        else {
          ok = false
          break
        }
      }
      if (ok && ids.length) {
        clients = [...new Set(ids)]
        break
      }
      stdout.write("Không hợp lệ.\n")
    }

    let userRules = true
    if (clients.includes("cursor")) {
      stdout.write(
        "\nAlways-on user-global (~/.cursor/rules/minipower-always-on.mdc) — mọi workspace Cursor, kể cả không .minipower/. [Y/n]: ",
      )
      const ur = (await nextLine(iter, "Y")).toLowerCase()
      userRules = ur !== "n" && ur !== "no"
    }

    stdout.write(`\n${target}\nclient: ${clients.join(", ")}\n`)
    stdout.write("Cài? [Y/n]\n")
    const ok = (await nextLine(iter, "Y")).toLowerCase()
    if (ok === "n" || ok === "no") die("Huỷ install.")
    return { target, clients, userRules }
  } finally {
    rl.close()
  }
}

async function nextLine(iter, fallback = "") {
  const { value, done } = await iter.next()
  if (done) return fallback
  const a = String(value ?? "").trim()
  return a || fallback
}

async function askChoiceFrom(iter, title, options, defaultIndex = 0) {
  stdout.write(`\n${title}\n`)
  options.forEach((o, i) => {
    const d = i === defaultIndex ? "  ← mặc định" : ""
    stdout.write(`  ${i + 1}) ${o.label}${d}\n`)
  })
  for (;;) {
    const raw = await nextLine(iter, "")
    if (raw === "") return options[defaultIndex].value
    const n = Number(raw)
    if (Number.isInteger(n) && n >= 1 && n <= options.length) return options[n - 1].value
    const hit = options.find((o) => o.value.toLowerCase() === raw.toLowerCase())
    if (hit) return hit.value
    stdout.write("Không hợp lệ — nhập số hoặc giá trị.\n")
  }
}

async function askRolesFrom(iter) {
  const roles = RULES.roles
  stdout.write("\nVai của người ngồi máy này — bắt buộc chọn, không có mặc định (nhiều số: 1,3 hoặc 1 3 — làm một mình thì chọn hết)\n")
  roles.forEach((r, i) => stdout.write(`  ${i + 1}) ${r.id} — ${r.title}\n`))
  for (;;) {
    const { value, done } = await iter.next()
    if (done) die("Init dừng: chưa chọn vai (câu này không có mặc định).")
    const raw = String(value ?? "").trim()
    if (raw === "") {
      stdout.write("Chọn ít nhất một vai.\n")
      continue
    }
    const parts = raw.split(/[,\s]+/).filter(Boolean)
    const ids = []
    let ok = true
    for (const p of parts) {
      const n = Number(p)
      if (Number.isInteger(n) && n >= 1 && n <= roles.length) ids.push(roles[n - 1].id)
      else if (roles.some((r) => r.id === p)) ids.push(p)
      else {
        ok = false
        break
      }
    }
    if (ok && ids.length) return [...new Set(ids)]
    stdout.write("Không hợp lệ.\n")
  }
}

async function askSurfacesFrom(iter) {
  const specs = RULES.project_surfaces
  stdout.write("\nBề mặt (nhiều số: 1,2 hoặc Enter = mặc định)\n")
  specs.forEach((s, i) => {
    const d = s.default ? "  ← mặc định" : ""
    stdout.write(`  ${i + 1}) ${s.id} — ${s.label}${d}\n`)
  })
  for (;;) {
    const raw = await nextLine(iter, "")
    if (raw === "") return resolveSurfaces(undefined)
    const parts = raw.split(/[,\s]+/).filter(Boolean)
    const ids = []
    let ok = true
    for (const p of parts) {
      const n = Number(p)
      if (Number.isInteger(n) && n >= 1 && n <= specs.length) ids.push(specs[n - 1].id)
      else if (specs.some((s) => s.id === p)) ids.push(p)
      else {
        ok = false
        break
      }
    }
    const resolved = ok ? resolveSurfaces(ids) : null
    if (resolved) return resolved
    stdout.write("Không hợp lệ.\n")
  }
}

async function promptAnswers(target) {
  const rl = readline.createInterface({ input: stdin, output: stdout, terminal: Boolean(stdin.isTTY) })
  const iter = rl[Symbol.asyncIterator]()
  try {
    stdout.write(`Minipower init → ${target}\nEnter = mặc định. Script hỏi, không gọi LLM.\n`)
    stdout.write(`Tên dự án [${basename(target)}]: `)
    const project_name = await nextLine(iter, basename(target))
    stdout.write(`Tóm tắt một dòng [dự án Minipower]: `)
    const project_summary = await nextLine(iter, "dự án Minipower")
    const mcp = {}
    const providers = {}
    for (const face of FACES) {
      const allowed = RULES.profile_providers[face] || []
      const def = allowed.includes("local")
        ? allowed.indexOf("local")
        : allowed.includes("none")
          ? allowed.indexOf("none")
          : 0
      const val = await askChoiceFrom(
        iter,
        `Provider ${face}`,
        allowed.map((v) => ({ value: v, label: v })),
        def,
      )
      providers[`${face}_provider`] = val
      if (!NO_MCP.has(val)) {
        const srv = await nextLine(iter, "")
        if (!String(srv).trim()) die(`Provider ${val} cần tên MCP server`)
        mcp[face] = srv.trim()
      }
    }
    stdout.write(`Tên người (xưng hô) [${osUser() || "bạn"}]: `)
    const user_name = await nextLine(iter, osUser() || "bạn")
    const honorific = await askChoiceFrom(
      iter,
      "Danh xưng",
      [
        { value: "anh", label: "anh" },
        { value: "chị", label: "chị" },
      ],
      0,
    )
    const roles = await askRolesFrom(iter)
    stdout.write(
      "\nmember_id — id của bạn trong memory/tasks-config/members.json (people[].open_id, vd ou_AAA) để profile-guard so vai; Enter = bỏ trống: ",
    )
    const member_id = await nextLine(iter, "")
    const surfaces = await askSurfacesFrom(iter)
    let path_map = undefined
    const nonDocsSurfaces = surfaces.filter((id) => id !== "docs")
    if (nonDocsSurfaces.length > 0) {
      stdout.write("\nTuỳ chỉnh đường dẫn folder code? (cho dự án cũ có cấu trúc folder khác) [y/N]: ")
      const customPaths = (await nextLine(iter, "N")).toLowerCase()
      if (customPaths === "y" || customPaths === "yes") {
        const map = {}
        for (const id of nonDocsSurfaces) {
          const defaultPath = RULES.project_surfaces.find((s) => s.id === id)?.path || id
          stdout.write(`  ${id} [${defaultPath}] (nhiều folder: a, b, c): `)
          const raw = await nextLine(iter, defaultPath)
          const parts = raw.split(",").map((s) => s.trim()).filter(Boolean)
          const unique = [...new Set(parts)]
          if (unique.length === 1 && unique[0] === defaultPath) continue
          map[id] = unique.length === 1 ? unique[0] : unique
        }
        if (Object.keys(map).length) path_map = map
      }
    }
    const minipower_experience = await askChoiceFrom(
      iter,
      "Đã dùng Minipower chưa",
      [
        { value: "new", label: "new — lần đầu" },
        { value: "returning", label: "returning — đã dùng" },
      ],
      0,
    )
    const pathMapInfo = path_map ? ` · path_map: ${Object.entries(path_map).map(([k, v]) => `${k}→${v}`).join(", ")}` : ""
    stdout.write(
      `\n${project_name} · ${surfaces.join("+")} · ${user_name} (${honorific}) · ${roles.join("+")} · member_id ${member_id || "bỏ trống"}${pathMapInfo}\n`,
    )
    stdout.write("Ghi cây dự án? [Y/n]\n")
    const ok = (await nextLine(iter, "Y")).toLowerCase()
    if (ok === "n" || ok === "no") die("Huỷ init.")
    return {
      project_name,
      project_summary,
      ...providers,
      mcp: Object.keys(mcp).length ? mcp : undefined,
      user_name,
      honorific,
      roles,
      member_id,
      surfaces,
      path_map,
      minipower_experience,
    }
  } finally {
    rl.close()
  }
}

async function loadAnswers(flags, target) {
  if (flags.answers && flags.answers !== true) {
    const p = resolve(flags.answers)
    if (!existsSync(p)) die(`Không thấy --answers ${p}`)
    return JSON.parse(readFileSync(p, "utf8"))
  }
  return promptAnswers(target)
}

async function cmdInit(flags, rest) {
  strictArgs("init", flags, rest, INIT_FLAGS)
  const target = resolve(flags.target || process.cwd())
  if (flags.check) {
    const errors = checkInit(target)
    if (errors.length) {
      process.stderr.write(errors.map((e) => `FAIL ${e}`).join("\n") + "\n")
      process.exit(1)
    }
    process.stdout.write("init --check OK\n")
    return
  }

  const a = await loadAnswers(flags, target)
  const surfaces = resolveSurfaces(a.surfaces)
  if (!surfaces) {
    const ids = RULES.project_surfaces.map((s) => s.id).join(", ")
    die(`surfaces phải là mảng không rỗng gồm: ${ids}`)
  }
  const missing = requiredAnswers().filter((k) => {
    const v = a[k]
    if (Array.isArray(v)) return v.length === 0
    return v == null || String(v).trim() === ""
  })
  if (missing.length) die(`Thiếu trường: ${missing.join(", ")}`)
  // đọc trước khi ghi bất cứ gì: members.json hỏng thì dừng ở đây, không dựng cây dở
  const team = readTeamRoles(target)

  const pathMap = a.path_map && Object.keys(a.path_map).length ? a.path_map : null
  const readmeExisted = existsSync(join(target, "README.md"))
  const gitignoreExisted = existsSync(join(target, ".gitignore"))
  applyLayout(target, surfaces, pathMap)
  if (!readmeExisted) writeSurfaceIndex(target, surfaces, pathMap)
  gitignoreHint(target, gitignoreExisted)

  // ADR-035: entry cá nhân — copy khuôn → memory.md (gitignore trên dự án đích)
  const memExample = join(target, "memory", "memory.md.example")
  const memLocal = join(target, "memory", "memory.md")
  if (existsSync(memExample) && !existsSync(memLocal)) copyFileSync(memExample, memLocal)

  const profile = {
    version: 3,
    project_name: a.project_name,
    project_summary: a.project_summary,
    docs_provider: a.docs_provider,
    tasks_provider: a.tasks_provider,
    chat_provider: a.chat_provider,
    code_provider: a.code_provider,
    surfaces,
  }
  if (a.mcp && typeof a.mcp === "object") profile.mcp = a.mcp
  if (pathMap) profile.path_map = pathMap
  const pv = validateProfile(profile)
  if (!pv.valid) die(`profile.json: ${pv.errors.join("; ")}`)
  mkdirSync(join(target, "memory"), { recursive: true })
  writeFileSync(join(target, "memory", "profile.json"), jsonFile(profile))

  const user = {
    user_name: a.user_name,
    honorific: a.honorific,
    agent_pronoun: a.agent_pronoun || "em",
    roles: a.roles,
    minipower_experience: a.minipower_experience,
    os_username: a.os_username || osUser(),
  }
  // member_id tuỳ chọn: bỏ trống (Enter / "" / không khai) → không ghi trường, in rõ là bỏ trống
  if (a.member_id !== undefined && a.member_id !== "") user.member_id = a.member_id
  const uv = validateUserProfile(user)
  if (!uv.valid) die(`profile.user: ${uv.errors.join("; ")}`)
  writeFileSync(join(target, "memory", "profile.user.json"), jsonFile(user))
  process.stdout.write(
    user.member_id
      ? `member_id: ${user.member_id}\n`
      : 'member_id: bỏ trống — profile-guard chưa so được vai của bạn với memory/tasks-config/members.json (khai sau: thêm "member_id" vào memory/profile.user.json)\n',
  )

  const mp = minipowerDir(target)
  mkdirSync(mp, { recursive: true })
  writeFileSync(join(mp, "identity.json"), jsonFile(user))
  ensureSqlite(mp)
  if (!existsSync(join(mp, "clients.json"))) writeFileSync(join(mp, "clients.json"), jsonFile({ clients: [] }))

  const debt = join(target, "memory", "doc-debt.md")
  if (!existsSync(debt)) copyFileSync(join(CORE, "project-skeleton", "memory", "doc-debt.md"), debt)

  writeFactoryLauncher(target)
  printAgentsHint(target, profile, team)
  process.stdout.write(`✓ init ${target}\n  tiếp: node .minipower/bin/minipower --help\n`)
}

const MEMBERS_REL = ["memory", "tasks-config", "members.json"]

/**
 * `.gitignore` gốc dự án (khuôn `project-skeleton/.gitignore`): chưa có → chép, kể cả khi bỏ bề mặt
 * docs; đã có → không ghi đè, in các dòng mẫu của khuôn còn thiếu để người tự thêm.
 */
function gitignoreHint(target, existed) {
  const src = join(CORE, "project-skeleton", ".gitignore")
  const dest = join(target, ".gitignore")
  if (!existed) {
    if (!existsSync(dest)) copyFileSync(src, dest)
    process.stdout.write("✓ .gitignore — .agents/, .minipower/, file trỏ minipower-agent-*, link skill minipower-* là dữ liệu theo máy, không commit\n")
    return
  }
  const have = new Set(readFileSync(dest, "utf8").split(/\r?\n/).map((l) => l.trim()))
  const missing = readFileSync(src, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !have.has(l))
  if (!missing.length) return
  process.stdout.write(
    `.gitignore đã có — giữ nguyên, không ghi đè. Thêm tay các dòng sau (dữ liệu theo máy — commit thì agent máy khác gãy):\n${missing.map((l) => `  ${l}`).join("\n")}\n`,
  )
}

/**
 * Vai cả đội từ `memory/tasks-config/members.json` → `people[].roles` (nháp §0.1). Chưa có file → null.
 * File hỏng / sai khuôn → dừng, không đoán.
 * @returns {{roles:string[], unknown:string[]}|null}
 */
function readTeamRoles(target) {
  const p = join(target, ...MEMBERS_REL)
  if (!existsSync(p)) return null
  let data
  try {
    data = JSON.parse(readFileSync(p, "utf8"))
  } catch (e) {
    die(`${p}: không đọc được JSON — ${e.message}`)
  }
  if (!data || !Array.isArray(data.people)) die(`${p}: thiếu mảng people[]`)
  const roles = []
  data.people.forEach((person, i) => {
    if (!person || !Array.isArray(person.roles)) die(`${p}: people[${i}].roles phải là mảng id vai`)
    for (const r of person.roles) if (!roles.includes(r)) roles.push(r)
  })
  const known = new Set(RULES.roles.map((r) => r.id))
  return { roles, unknown: roles.filter((r) => !known.has(r)) }
}

function teamHint(team) {
  const head =
    'Mục "Đội và vai": chỉ ghi id vai, không chép tên người — ai giữ vai nào đọc memory/tasks-config/members.json.'
  if (!team) return `${head}\nvai của đội: chưa có memory/tasks-config/members.json — ghi "chưa khai", không đoán.`
  const lines = [head, `vai của đội: ${team.roles.length ? team.roles.join(", ") : "(people[].roles rỗng)"}`]
  if (team.unknown.length) {
    lines.push(`vai không thuộc rules.json → roles (sửa members.json trước khi viết): ${team.unknown.join(", ")}`)
  }
  return lines.join("\n")
}

function printAgentsHint(target, profile, team) {
  const agents = join(target, "AGENTS.md")
  if (existsSync(agents)) {
    process.stdout.write("AGENTS.md đã có — giữ nguyên.\n")
    return
  }
  const sample = join(CORE, "templates", "SAMPLE-agents.md")
  const surfaces = profile.surfaces.join(", ")
  const backend = profile.surfaces.includes("backend") ? "Code backend nằm ở `backend/src/`.\n" : ""
  process.stdout.write(`AGENTS.md chưa có. Init không ghi file này.
Dán prompt sau vào chat của dự án để AI viết AGENTS.md:

---
Đọc bản mẫu ${sample}.
Viết file AGENTS.md mới, cùng cấu trúc mục 0–8, tiếng Việt, đúng sự thật dưới đây. Không chép tên dự án của bản mẫu.

project_name: ${profile.project_name}
project_summary: ${profile.project_summary}
docs_provider: ${profile.docs_provider}
tasks_provider: ${profile.tasks_provider}
chat_provider: ${profile.chat_provider}
code_provider: ${profile.code_provider}
Bề mặt đang có: \`${surfaces}\`
${backend}${teamHint(team)}
Không ghi tên người. Không chèn link tới SAMPLE-agents.md hay TPL-agent-profile.md.
---
`)
}

function declaredSurfaces(target) {
  const pf = join(target, "memory", "profile.json")
  if (!existsSync(pf)) return resolveSurfaces(undefined)
  try {
    const surfaces = resolveSurfaces(JSON.parse(readFileSync(pf, "utf8")).surfaces)
    return surfaces || resolveSurfaces(undefined)
  } catch {
    return resolveSurfaces(undefined)
  }
}

function checkInit(target) {
  // còn cây cũ → in trước tiên: việc đầu tiên phải làm là migrate, không phải dựng tay nhánh mới thiếu
  const errors = oldTreeEntries(target).map(
    ({ rel }) => `${rel} — cây cũ trước ADR-047; chạy \`minipower migrate\` (chạy thử, in kế hoạch) rồi \`minipower migrate --apply\``,
  )
  const mp = minipowerDir(target)
  if (!existsSync(mp)) errors.push(".minipower/")
  else {
    if (!existsSync(join(mp, "identity.json"))) errors.push(".minipower/identity.json")
    if (!existsSync(join(mp, "minipower.sqlite"))) errors.push(".minipower/minipower.sqlite")
  }
  const pf = join(target, "memory", "profile.json")
  if (!existsSync(pf)) errors.push("memory/profile.json")
  else {
    const v = validateProfile(JSON.parse(readFileSync(pf, "utf8")))
    if (!v.valid) errors.push(`profile: ${v.errors.join("; ")}`)
  }
  if (!existsSync(join(target, "memory", "memory.md"))) errors.push("memory/memory.md")
  if (!existsSync(join(target, "memory", "decision-log.md"))) errors.push("memory/decision-log.md")
  if (!existsSync(join(target, "memory", "open-questions.md"))) errors.push("memory/open-questions.md")
  const surfaces = declaredSurfaces(target)
  const initPathMap = readPathMap(target)
  for (const spec of RULES.project_surfaces) {
    if (!surfaces.includes(spec.id)) continue
    for (const sp of surfacePaths(spec, initPathMap)) {
      if (!existsSync(join(target, sp))) errors.push(`${sp}/`)
      if (spec.id !== "docs" && !existsSync(join(target, sp, "README.md"))) {
        errors.push(`${sp}/README.md`)
      }
    }
  }
  const tree = [...(surfaces.includes("docs") ? NEW_TREE_DOCS : []), ...NEW_TREE_ALWAYS]
  for (const rel of tree) {
    if (!existsSync(join(target, ...rel.split("/")))) errors.push(`${rel}/`)
  }
  if (existsSync(join(target, "memory", "tasks"))) {
    errors.push("memory/tasks/ (đã bỏ — ADR-035; tasks_provider: none → việc theo dõi bằng workflows/: bước + status)")
  }
  const launcher = join(mp, "bin", "minipower")
  if (existsSync(mp) && existsSync(launcher)) {
    const body = readFileSync(launcher, "utf8")
    // nhắc tên cũ có chủ đích: phát hiện shim bản cũ
    const stale = body.includes("sdlc/install/minipower.mjs")
    const ok = body.includes('"cli", "minipower.mjs"') || body.includes("cli/minipower.mjs")
    if (stale || !ok) {
      errors.push(".minipower/bin/minipower (shim cũ — chạy lại minipower install)")
    }
  }
  if (surfaces.includes("docs") && !existsSync(join(target, "memory", "doc-debt.md"))) {
    errors.push("memory/doc-debt.md")
  }
  return errors
}

const abs = (root, rel) => join(root, ...rel.split("/"))

/** Đường dẫn có mặt trên đĩa — kể cả symlink / junction gãy (lstat, không đi theo link). */
const lst = (root, rel) => lstatSync(abs(root, rel), { throwIfNoEntry: false })

/**
 * Nhánh cây cũ còn trong dự án, so tên **không phân biệt hoa thường** với `OLD_ENTRIES`
 * (`docs/03-Modules` cũng là cây cũ). `rel` = tên thật trên đĩa, `key` = tên chuẩn để chọn đích.
 * @returns {{rel:string, key:string}[]}
 */
function oldTreeEntries(target) {
  const out = []
  for (const key of OLD_ENTRIES) {
    const i = key.lastIndexOf("/")
    const parent = i < 0 ? "" : key.slice(0, i)
    const name = key.slice(i + 1)
    const dir = parent ? abs(target, parent) : target
    if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) continue
    for (const e of readdirSync(dir).sort()) {
      if (e.toLowerCase() === name) out.push({ rel: parent ? `${parent}/${e}` : e, key })
    }
  }
  return out
}

// ─── migrate — cây cũ 00–06 → cây docgraph (ADR-047 đợt 3, nháp §16) ──────────

/** Id vai trước ADR-047 → id mới. `DEV` cố ý vắng: tách ba vai, chỉ người chọn được (`--dev-role`). */
const OLD_ROLE = {
  BA: "business-analyst",
  PM: "project-manager",
  SA: "solution-architect",
  QC: "quality-control",
  DevOps: "devsecops",
  Support: "support",
}
const DEV_ROLES = ["backend-developer", "frontend-developer", "mobile-developer"]
/** File mang `roles` của người: identity máy này + profile v1/v2 cũ (vai từng nằm trong profile.json). */
const ROLE_FILES = ["memory/profile.user.json", ".minipower/identity.json", "memory/profile.json"]
// nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
/** Ba file `00-governance` giữ nguyên tên, sang `docs/_governance/`. */
const GOVERNANCE_FILES = new Set(["lessons.md", "business-glossary.md", "doc-versioning.md"])
/** Tài liệu dùng chung có tên file riêng thay `01-<tài liệu>` — DOC-18 là sổ CR. */
const SHARED_FILE_NAME = { "18": "cr-register" }
// nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
/**
 * Đích của cây `brainstorm/` cũ, theo quy ước `WF-yyyyMMddHHmm-slug` (#37).
 * Timestamp **cố định**, không lấy giờ chạy: `migrate` in kế hoạch ở một lần chạy rồi `--apply` ở
 * lần chạy khác, và lần chạy lại sau khi dừng giữa chừng phải tìm đúng folder đã dời dở — giờ chạy
 * thật nằm ở `created_at` trong `workflow.yaml`.
 */
const BRAINSTORM_WF_ID = "WF-202612230000"
const BRAINSTORM_WF = `workflows/${BRAINSTORM_WF_ID}-brainstorm`
/** Flag mỗi lệnh nhận — gõ sai (`--targte`) hay thừa đối số vị trí thì dừng, không đoán. */
const MIGRATE_FLAGS = { target: "string", apply: "bool", "dev-role": "string" }
const INIT_FLAGS = { target: "string", answers: "string", check: "bool" }

/** Mọi file dưới `rel` (tương đối `root`, dấu `/`); bỏ `.git/`, `.minipower/` ở gốc. Link không đi vào trong. */
function listFiles(root, rel = "") {
  const stack = [rel]
  const out = []
  while (stack.length) {
    const cur = stack.pop()
    const dir = cur ? abs(root, cur) : root
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (!cur && (e.name === ".git" || e.name === ".minipower")) continue
      if (e.isSymbolicLink()) continue
      const r = cur ? `${cur}/${e.name}` : e.name
      if (e.isDirectory()) stack.push(r)
      else out.push(r)
    }
  }
  return out
}

/**
 * Duyệt một nhánh cây cũ bằng lstat — không đi theo symlink / junction (link trỏ ra ngoài dự án
 * thì "dời" là kéo dữ liệu chỗ khác vào đây). Trả file, folder, link gặp được.
 */
function walkOld(root, rel, acc = { files: [], dirs: [], links: [] }) {
  for (const name of readdirSync(abs(root, rel)).sort()) {
    const r = `${rel}/${name}`
    const st = lst(root, r)
    if (st.isSymbolicLink()) acc.links.push(r)
    else if (st.isDirectory()) {
      acc.dirs.push(r)
      walkOld(root, r, acc)
    } else acc.files.push(r)
  }
  return acc
}

/** `assets/archive/<tên nhánh bỏ số>/…` — nhánh / file cũ không có đích rõ trong cây mới. */
function archiveDest(key, rest) {
  const name = key.slice(key.lastIndexOf("/") + 1).replace(/^\d+-/, "")
  return rest ? `assets/archive/${name}/${rest}` : `assets/archive/${name}`
}

/**
 * `DOC-NN…` → đích theo `rules.json → doc_paths` khi DOC đó là tài liệu dùng chung (`docs/_shared/<x>/`).
 * File → `<x>/01-<x><đuôi>` (DOC-18 → `cr-register`); folder `DOC-NN-…/` → giữ tên file bên trong.
 * Không phải `DOC-NN` hoặc DOC theo module → null.
 */
function sharedDocDest(rest) {
  const [head, ...tail] = rest.split("/")
  const m = /^DOC-(\d{2})(?!\d)/i.exec(head)
  const folder = m && DOC_PATHS[m[1]]
  if (!folder || !folder.startsWith("docs/_shared/") || !folder.endsWith("/")) return null
  if (tail.length) return `${folder}${tail.join("/")}`
  const ext = /\.[^.]+$/.exec(head)?.[0] || ""
  return `${folder}${SHARED_FILE_NAME[m[1]] || `01-${folder.slice(0, -1).split("/").pop()}`}${ext}`
}

/**
 * nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
 * Một file của cây cũ → đích trong cây mới. `key` = tên chuẩn của nhánh (`docs/01-project`, `brainstorm`…),
 * `rest` = đường dẫn bên trong nhánh ("" khi chính nhánh là một file → lưu trữ).
 */
function migrateDest(key, rest) {
  if (!rest) return archiveDest(key, "")
  // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
  if (key === "brainstorm") return `${BRAINSTORM_WF}/${rest}`
  // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
  if (key === "assets/public") return `assets/client/${rest}`
  // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
  if (key === "assets/internal") return archiveDest(key, rest)
  const [head, ...tail] = rest.split("/")
  switch (key) {
    case "docs/00-governance": // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
      if (GOVERNANCE_FILES.has(rest.toLowerCase())) return `docs/_governance/${rest.toLowerCase()}`
      return sharedDocDest(rest) || archiveDest(key, rest)
    case "docs/01-project": // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    case "docs/04-platform": // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
      return sharedDocDest(rest) || archiveDest(key, rest)
    case "docs/03-modules": // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
      // folder module (không bắt đầu bằng `_` / `.`) → docs/{mod}/imported/, giữ nguyên file — BA tách theo feature
      if (tail.length && !/^[_.]/.test(head)) return `docs/${head.toLowerCase()}/imported/${tail.join("/")}`
      return archiveDest(key, rest)
    case "docs/06-changes": // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
      if (/^CR-/i.test(head)) return `docs/_shared/changes/${rest}`
      if (head.toLowerCase() === "incident" && tail.length) return `docs/_shared/incidents/${tail.join("/")}`
      return archiveDest(key, rest)
    default:
      // snapshot đã ký, bảng trace tay → lưu trữ, giữ dữ liệu
      return archiveDest(key, rest)
  }
}

/** `roles` cũ → mới. `DEV` thiếu `--dev-role`, vai lạ, `roles` không phải mảng → blocker, không đoán. */
function mapRoles(file, roles, devRole) {
  if (!Array.isArray(roles)) {
    return { next: roles, changed: false, sawDev: false, blockers: [`${file}: roles phải là mảng id vai, đang là ${JSON.stringify(roles)} — sửa tay`] }
  }
  const known = new Set(RULES.roles.map((r) => r.id))
  const next = []
  const blockers = []
  let sawDev = false
  for (const r of roles) {
    let id = r
    if (r === "DEV") {
      sawDev = true
      if (!devRole) {
        blockers.push(`${file}: vai DEV tách thành ${DEV_ROLES.join(" / ")} — chạy lại với --dev-role <một trong ba>, migrate không đoán`)
        continue
      }
      id = devRole
    } else if (Object.hasOwn(OLD_ROLE, r)) id = OLD_ROLE[r]
    else if (!known.has(r)) {
      blockers.push(`${file}: vai "${r}" không có trong bảng đổi vai cũ lẫn rules.json → roles — sửa tay, migrate không đoán`)
      continue
    }
    if (!next.includes(id)) next.push(id)
  }
  return { next, changed: blockers.length === 0 && JSON.stringify(next) !== JSON.stringify(roles), blockers, sawDev }
}

function readJsonOrDie(path) {
  const text = readFileSync(path, "utf8")
  if (text.charCodeAt(0) === 0xfeff) die(`${path}: file có BOM ở đầu — lưu lại dạng UTF-8 không BOM rồi chạy lại`)
  try {
    return JSON.parse(text)
  } catch (e) {
    die(`${path}: không đọc được JSON — ${e.message}`)
  }
}

const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v)

/**
 * profile.json phải là profile minipower thật (object có `version`) — không thì dừng, không dựng cây.
 * Bề mặt: như `init --check`; profile không khai `surfaces` → mặc định khai ở rules.json, in rõ nguồn.
 */
function migrateProfile(target) {
  const rel = "memory/profile.json"
  if (!lst(target, rel)) die(`${target}: thiếu ${rel} — không phải dự án minipower, migrate dừng`)
  const data = readJsonOrDie(abs(target, rel))
  if (!isPlainObject(data) || data.version === undefined) {
    die(`${abs(target, rel)}: không phải profile minipower (cần object JSON có "version") — sửa hoặc chạy init trước, migrate dừng`)
  }
  const surfaces = resolveSurfaces(data.surfaces)
  if (!surfaces) die(`${abs(target, rel)}: surfaces không hợp lệ — sửa trước khi migrate`)
  const source = data.surfaces === undefined ? "profile không khai surfaces → mặc định rules.json" : "profile.json"
  return { surfaces, source }
}

/** File khuôn (skeleton) ứng với một đường dẫn cây mới — `docs/…` ↔ docs-skeleton, còn lại ↔ project-skeleton. */
function skeletonOf(rel) {
  return rel.startsWith("docs/") ? abs(join(CORE, "docs-skeleton"), rel.slice(5)) : abs(join(CORE, "project-skeleton"), rel)
}

/** Đích là file khuôn `init` chép mà người chưa sửa (trùng khít từng byte) → thay bằng file cũ được. */
function untouchedSkeleton(target, rel) {
  const st = lst(target, rel)
  const src = skeletonOf(rel)
  if (!st?.isFile() || !existsSync(src)) return false
  return readFileSync(abs(target, rel)).equals(readFileSync(src))
}

/** Kế hoạch chuyển — chỉ đọc đĩa, không ghi gì. */
function migratePlan(target, devRole) {
  const { surfaces, source } = migrateProfile(target)
  const moves = []
  const creates = []
  const edits = []
  const notes = []
  const blockers = []
  const empty = []
  const taken = new Map() // đích (chữ thường) → nguồn; trùng = dừng

  const claim = (to, from) => {
    const key = to.toLowerCase()
    if (taken.has(key)) {
      blockers.push(`hai nguồn cùng đích ${to}: ${taken.get(key)} · ${from} — gộp tay rồi chạy lại`)
      return false
    }
    taken.set(key, from)
    if (!lst(target, to)) return false
    if (untouchedSkeleton(target, to)) return true
    blockers.push(`đích đã có: ${to} (từ ${from}) — không ghi đè, dời tay rồi chạy lại`)
    return false
  }

  const entries = oldTreeEntries(target)
  for (const { rel, key } of entries) {
    const st = lst(target, rel)
    if (st.isSymbolicLink()) {
      blockers.push(`${rel} là symlink / junction — migrate không đi theo link (có thể trỏ ra ngoài dự án); gỡ link hoặc chép thật vào chỗ đó rồi chạy lại`)
      continue
    }
    const { files, dirs, links } = st.isDirectory() ? walkOld(target, rel) : { files: [rel], dirs: [], links: [] }
    for (const l of links) blockers.push(`${l} là symlink / junction — migrate không đi theo link; gỡ link hoặc chép thật rồi chạy lại`)
    for (const d of [rel, ...dirs]) {
      const hasFile = files.some((f) => f.startsWith(`${d}/`))
      const parentEmpty = empty.some((e) => d.startsWith(`${e}/`))
      if (!hasFile && !parentEmpty && st.isDirectory() && !links.some((l) => l.startsWith(`${d}/`))) empty.push(d)
    }
    for (const from of files) {
      const to = migrateDest(key, st.isDirectory() ? from.slice(rel.length + 1) : "")
      const replace = claim(to, from)
      moves.push({ from, to, replace })
    }
  }

  // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
  // brainstorm/ → workflow research đã dừng, ghi nguồn. Điều kiện theo folder nhập (có sẵn hoặc sắp có)
  // mà chưa có workflow.yaml — để lần chạy lại sau khi dời dở vẫn tạo đủ.
  const wf = `${BRAINSTORM_WF}/workflow.yaml`
  const wfDir = lst(target, BRAINSTORM_WF)?.isDirectory() || moves.some((m) => m.to.startsWith(`${BRAINSTORM_WF}/`))
  if (wfDir && !lst(target, wf) && !taken.has(wf.toLowerCase())) {
    taken.set(wf.toLowerCase(), "(tạo mới)")
    creates.push({ to: wf, content: importWorkflowYaml() })
  }

  // phần cây mới còn thiếu — đúng khuôn init dựng, không ghi đè (gồm `_index.md` của tài liệu dùng chung)
  const fill = [...(surfaces.includes("docs") ? [["docs-skeleton", "docs"]] : [])]
  for (const rel of [...(surfaces.includes("docs") ? NEW_TREE_DOCS : []), ...NEW_TREE_ALWAYS]) {
    if (!rel.startsWith("docs/")) fill.push([`project-skeleton/${rel}`, rel])
  }
  for (const [srcRel, destRel] of fill) {
    const src = abs(CORE, srcRel)
    for (const f of listFiles(src)) {
      if (basename(f) === ".DS_Store") continue
      const to = `${destRel}/${f}`
      if (taken.has(to.toLowerCase()) || lst(target, to)) continue
      taken.set(to.toLowerCase(), "(khuôn)")
      creates.push({ to, src: abs(src, f) })
    }
  }

  // mọi đích (dời + tạo): không đè lên cây cũ, không đi qua file / link, không vừa là file vừa là folder
  const planned = new Set(taken.keys())
  const oldKeys = OLD_ENTRIES.map((k) => k.toLowerCase())
  const badAncestor = new Map()
  for (const to of [...moves.map((m) => m.to), ...creates.map((c) => c.to)]) {
    const lower = to.toLowerCase()
    const old = oldKeys.find((k) => lower === k || lower.startsWith(`${k}/`))
    if (old) blockers.push(`đích ${to} rơi vào tên nhánh cây cũ (${old}) — đổi tên nguồn rồi chạy lại`)
    const parts = to.split("/")
    for (let i = 1; i < parts.length; i++) {
      const anc = parts.slice(0, i).join("/")
      if (planned.has(anc.toLowerCase())) {
        blockers.push(`xung đột file ↔ thư mục: ${anc} vừa là file đích vừa là thư mục chứa ${to} — đổi tên một bên rồi chạy lại`)
        break
      }
      if (!badAncestor.has(anc)) {
        const st = lst(target, anc)
        badAncestor.set(anc, st && (st.isSymbolicLink() ? "symlink / junction" : st.isDirectory() ? "" : "file"))
      }
      if (badAncestor.get(anc)) {
        blockers.push(`đích ${to} nằm dưới ${anc} — đó là ${badAncestor.get(anc)}, migrate không ghi qua; sửa rồi chạy lại`)
        break
      }
    }
  }

  // vai cũ → 12 vai; profile.json bỏ current_phase
  let sawDev = false
  for (const file of ROLE_FILES) {
    if (!lst(target, file)) continue
    const data = readJsonOrDie(abs(target, file))
    if (!isPlainObject(data)) {
      blockers.push(`${file}: không phải object JSON — sửa tay rồi chạy lại`)
      continue
    }
    const next = { ...data }
    const what = []
    if (Object.hasOwn(data, "roles")) {
      const r = mapRoles(file, data.roles, devRole)
      blockers.push(...r.blockers)
      sawDev ||= r.sawDev
      if (r.changed) {
        next.roles = r.next
        what.push(`roles ${data.roles.join(", ")} → ${r.next.join(", ")}`)
      }
    }
    if (file === "memory/profile.json" && Object.hasOwn(data, "current_phase")) {
      delete next.current_phase
      what.push("bỏ current_phase")
    }
    if (what.length) edits.push({ file, data: next, what: what.join(" · ") })
  }
  if (devRole && !sawDev) notes.push(`--dev-role ${devRole} không dùng tới: không file nào còn vai DEV`)

  notes.push(...migrateNotes(target, moves))
  return { surfaces, source, entries, empty, moves, creates, edits, notes, blockers: [...new Set(blockers)] }
}

function importWorkflowYaml() {
  const d = new Date()
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
  return [
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    "# Nhập từ brainstorm/ của cây cũ (minipower migrate) — ghi chép tự do trước ADR-047, không có kế hoạch.",
    `id: ${BRAINSTORM_WF_ID}`,
    'title: "Brainstorm — nhập từ cây cũ"',
    "type: research",
    "status: stopped",
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    'stop_reason: "Nhập nguyên từ brainstorm/ khi chuyển cây (ADR-047) — việc mới mở workflow riêng"',
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    "source: brainstorm/",
    `created_at: "${today}"`,
    "steps: []",
    "impacts: []",
    "",
  ].join("\n")
}

/** Việc người làm tiếp — chỉ in, migrate không tự làm. */
function migrateNotes(target, moves) {
  const notes = []
  const under = (prefix) => moves.filter((m) => m.to.startsWith(prefix)).map((m) => m.to)
  const modules = [...new Set(moves.map((m) => /^docs\/([^_/][^/]*)\/imported\//.exec(m.to)?.[1]).filter(Boolean))]
  for (const mod of modules) {
    notes.push(
      `BA tách docs/${mod}/imported/ thành docs/${mod}/{feature}/{br,uc,fr,ac}.md (khuôn docs/_template/feature/):\n${under(`docs/${mod}/imported/`).map((f) => `      ${f}`).join("\n")}`,
    )
  }
  const whole = moves.filter((m) => /^docs\/_shared\/[^/]+\/01-[^/]+$/.test(m.to)).map((m) => m.to)
  if (whole.length) {
    notes.push(`tài liệu dùng chung nhập nguyên khối — vai viết tách theo mục trong _index.md cạnh nó:\n${whole.map((f) => `      ${f}`).join("\n")}`)
  }
  const crDirs = [...new Set(moves.map((m) => /^docs\/_shared\/changes\/(CR-[^/]+)\//i.exec(m.to)?.[1]).filter(Boolean))]
  if (crDirs.length) notes.push(`CR dạng folder dời nguyên (${crDirs.join(", ")}) — cây mới một CR một file docs/_shared/changes/CR-NNN.md`)
  const archived = [...new Set(moves.map((m) => /^assets\/archive\/([^/]+)/.exec(m.to)?.[1]).filter(Boolean))]
  for (const name of archived) {
    const why = {
      traceability: "docgraph sinh thay (trace, bảng tổng tài liệu) — người có thể xoá tay",
      baseline: "snapshot đã ký cũ — giữ dữ liệu, minipower không còn khái niệm này",
      internal: "phân loại: biên bản họp → assets/meeting-note/ (visibility: internal) · bản nháp → file bước trong workflows/",
    }[name]
    notes.push(`assets/archive/${name}/ — ${why || "không có đích rõ trong cây mới; xem lại, dời tay nếu cần"}`)
  }
  if (moves.some((m) => m.to.startsWith("assets/client/"))) {
    notes.push("assets/client/ — biên bản họp với khách trong này → dời tay sang assets/meeting-note/ (visibility: client)")
  }
  const readmes = moves
    .filter((m) => basename(m.to) === "README.md" && !m.to.startsWith("assets/archive/"))
    .map((m) => m.to)
  if (readmes.length) {
    notes.push(`README.md dời theo cây cũ có thể còn mô tả cây cũ — đối chiếu khuôn mới ở src/core/{docs,project}-skeleton/:\n${readmes.map((f) => `      ${f}`).join("\n")}`)
  }
  const members = join(target, ...MEMBERS_REL)
  if (existsSync(members)) {
    const team = readTeamRoles(target)
    if (team.unknown.length) {
      notes.push(`memory/tasks-config/members.json còn vai ngoài 12 vai (${team.unknown.join(", ")}) — người sửa tay + một dòng DEC- vào memory/decision-log.md`)
    }
  }
  return notes
}

function printMigratePlan(target, plan, apply) {
  const out = [`minipower migrate → ${target}${apply ? "" : "  (chạy thử — không ghi gì; thêm --apply để ghi)"}`, ""]
  out.push(`Bề mặt: ${plan.surfaces.join(", ")} (${plan.source})`, "")
  out.push(`Dời (từ → tới) — ${plan.moves.length} file:`)
  for (const m of plan.moves) out.push(`  ${m.from} → ${m.to}${m.replace ? "  (thay file khuôn chưa sửa, giống hệt khuôn)" : ""}`)
  out.push("", `Tạo — ${plan.creates.length} file (khuôn cây mới, không ghi đè):`)
  for (const c of plan.creates) out.push(`  ${c.to}`)
  out.push("", `Sửa — ${plan.edits.length} file:`)
  for (const e of plan.edits) out.push(`  ${e.file} — ${e.what}`)
  out.push("", `Gỡ folder cũ khi đã rỗng: ${plan.entries.length ? plan.entries.map((e) => e.rel).join(" · ") : "(không có)"}`)
  if (plan.empty.length) out.push(`  trong đó folder rỗng sẵn (không file nào để dời): ${plan.empty.join(" · ")}`)
  if (plan.notes.length) {
    out.push("", "Người làm tiếp (chỉ in, migrate không tự làm):")
    for (const n of plan.notes) out.push(`  - ${n}`)
  }
  process.stdout.write(out.join("\n") + "\n")
}

/** Gỡ folder rỗng từ dưới lên; folder còn file thì giữ. Không đi vào link. */
function removeEmptyDirs(dir) {
  const st = lstatSync(dir, { throwIfNoEntry: false })
  if (!st || !st.isDirectory()) return
  for (const name of readdirSync(dir)) removeEmptyDirs(join(dir, name))
  if (readdirSync(dir).length === 0) rmdirSync(dir)
}

/**
 * Ghi theo kế hoạch, từng việc một. Lỗi đĩa giữa chừng (file đang mở — EBUSY / EPERM trên Windows):
 * dừng ngay, in đã làm gì / còn gì / lệnh chạy lại. Mỗi việc chỉ dời hoặc tạo — không file nào của
 * người dùng bị xoá, nên chạy lại là dời nốt (kế hoạch mới lập lại từ đĩa).
 */
function applyMigratePlan(target, plan, rerun) {
  const steps = [
    ...plan.moves.map((m) => ({
      move: true,
      what: `dời ${m.from} → ${m.to}`,
      run: () => {
        mkdirSync(dirname(abs(target, m.to)), { recursive: true })
        if (m.replace) unlinkSync(abs(target, m.to))
        renameSync(abs(target, m.from), abs(target, m.to))
      },
    })),
    ...plan.creates.map((c) => ({
      what: `tạo ${c.to}`,
      run: () => {
        mkdirSync(dirname(abs(target, c.to)), { recursive: true })
        if (c.src) copyFileSync(c.src, abs(target, c.to))
        else writeFileSync(abs(target, c.to), c.content)
      },
    })),
    ...plan.edits.map((e) => ({ what: `sửa ${e.file}`, run: () => writeFileSync(abs(target, e.file), jsonFile(e.data)) })),
    ...plan.entries.map((e) => ({ what: `gỡ folder rỗng ${e.rel}`, run: () => removeEmptyDirs(abs(target, e.rel)) })),
  ]
  steps.forEach((step, i) => {
    try {
      step.run()
    } catch (e) {
      const left = steps.slice(i)
      const leftMoves = left.filter((s) => s.move)
      const busy = e.code === "EBUSY" || e.code === "EPERM" || e.code === "EACCES"
      const why = e.code && String(e.message).startsWith(e.code) ? e.message : `${e.code || e.name}: ${e.message}`
      die(
        [
          "",
          `DỪNG giữa chừng — đã làm ${i}/${steps.length} việc; không file nào của người dùng bị xoá.`,
          `Lỗi ở: ${step.what} — ${why}`,
          ...(busy ? ["File / folder đang bị ứng dụng khác mở hoặc khoá — đóng nó rồi chạy lại."] : []),
          `Còn ${left.length} việc chưa làm (kể cả việc lỗi): ${leftMoves.length} file chưa dời, ${left.length - leftMoves.length} việc tạo khuôn / sửa vai / gỡ folder rỗng.`,
          ...leftMoves.map((s) => `  - ${s.what}`),
          `Chạy lại để làm nốt (kế hoạch lập lại từ đĩa): ${rerun}`,
        ].join("\n"),
      )
    }
  })
}

function cmdMigrate(flags, rest) {
  strictArgs("migrate", flags, rest, MIGRATE_FLAGS)
  const target = resolve(flags.target || process.cwd())
  const devRole = flags["dev-role"]
  if (devRole !== undefined && !DEV_ROLES.includes(devRole)) {
    die(`--dev-role phải là một trong: ${DEV_ROLES.join(", ")}`)
  }
  const apply = flags.apply === true

  const plan = migratePlan(target, devRole)
  printMigratePlan(target, plan, apply)
  if (plan.blockers.length) {
    die(`\nDỪNG — chưa ghi gì:\n${plan.blockers.map((b) => `  - ${b}`).join("\n")}`)
  }
  if (!apply) return

  const before = listFiles(target).length
  const rerun = `minipower migrate --target "${target}" --apply${devRole ? ` --dev-role ${devRole}` : ""}`
  applyMigratePlan(target, plan, rerun)

  // hậu kiểm: không mất file, không còn cây cũ
  const after = listFiles(target).length
  const replaced = plan.moves.filter((m) => m.replace).length
  const problems = []
  if (after !== before + plan.creates.length - replaced) {
    problems.push(`số file trước ${before} + tạo ${plan.creates.length} − thay khuôn ${replaced} ≠ sau ${after}`)
  }
  for (const m of plan.moves) {
    if (lst(target, m.from) || !lst(target, m.to)) problems.push(`dời chưa trọn: ${m.from} → ${m.to}`)
  }
  for (const { rel } of oldTreeEntries(target)) problems.push(`còn cây cũ: ${rel}`)
  if (problems.length) die(`\nmigrate xong nhưng hậu kiểm lệch:\n${problems.map((p) => `  - ${p}`).join("\n")}`)
  const swap = replaced ? ` − ${replaced} file khuôn chưa sửa được thay` : ""
  process.stdout.write(
    `\n✓ migrate ${target}\n  file: trước ${before} · sau ${after} (= trước + ${plan.creates.length} tạo mới${swap}, 0 mất)\n  tiếp: minipower init --check\n`,
  )
}

function usage() {
  process.stdout.write(`minipower — ${REPO}

  install                 hỏi thư mục, client (số + Enter)
  install --client cursor[,claude,opencode] [--target DIR] [--agents id,id|all]
                          [--no-user-rules]   bỏ always-on ~/.cursor/rules/
                          cài theo agent: --agents, không có cờ → roles trong memory/profile.user.json
                          (không có cả hai → dừng). Skill = skill của vai + skill tuỳ chọn khớp provider
                          trong memory/profile.json (chưa có file → dừng) + rules.json → agent_shared_prefixes,
                          trừ install_exclude_prefixes. Mỗi agent: .agents/{agent}/ (link) + file trỏ
                          .claude/agents/{agent}.md, .opencode/agents/{agent}.md. Vai / provider đổi →
                          chỉ in đề xuất gỡ
  init                    hỏi từng bước. AGENTS.md: in prompt, người tự tạo
  init --answers FILE.json   tuỳ chọn "surfaces": ["docs","backend"]
  init --check [--target DIR]   soát cây docgraph; FAIL khi còn cây cũ (docs/0[0-6]-*, …)
  migrate [--target DIR]  chạy thử: in kế hoạch chuyển cây cũ → cây docgraph, không ghi gì
  migrate --apply [--dev-role backend-developer|frontend-developer|mobile-developer]
                          ghi thật; vai DEV cũ bắt buộc chọn --dev-role, không đoán
  install --check [--target DIR]   shim có mặt · link .agents/ đúng · file trỏ khớp từng byte
                          · skill tuỳ chọn đã cài khớp provider trong memory/profile.json
  install --dry-run | --print | --print-user-rules

Từ repo factory (lần đầu):
  node cli/minipower.mjs install
Sau cài, trong dự án:
  node .minipower/bin/minipower init
`)
}

const { cmd, flags, rest } = parseArgs(process.argv.slice(2))
if (!cmd || cmd === "help" || flags.help) {
  usage()
  process.exit(cmd ? 0 : 1)
}
if (cmd === "install") await cmdInstall(flags, rest)
else if (cmd === "init") await cmdInit(flags, rest)
else if (cmd === "migrate") cmdMigrate(flags, rest)
else die(`Lệnh lạ: ${cmd}`)
