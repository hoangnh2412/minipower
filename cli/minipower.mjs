#!/usr/bin/env node
/**
 * Minipower CLI — install (wire IDE) · init (cây dự án + .minipower/) · migrate (cây cũ → cây doc-graph).
 * ADR-031 · ADR-034 · ADR-047. Node ≥ 22, không dependency.
 *
 *   node cli/minipower.mjs install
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
import { basename, dirname, join, resolve } from "node:path"
import { stdin, stdout } from "node:process"
import * as readline from "node:readline/promises"
import { fileURLToPath } from "node:url"

let DatabaseSync = null
try {
  ;({ DatabaseSync } = await import("node:sqlite"))
} catch {
  DatabaseSync = null
}

import { CLAUDE_PACK_PLACEHOLDER, claudeSettingsFragment, jsonFile } from "../src/core/hooks/lib/install-fragments.js"
import { resolveSurfaces, validateProfile, validateUserProfile } from "../src/core/hooks/lib/profile-guard.js"
import { DOC_PATHS, INSTALL_EXCLUDE_PREFIXES, RULES } from "../src/core/hooks/lib/rules.js"
import { listLeafSkills } from "../src/core/hooks/lib/skill-catalog.js"

const CLIENT_ORDER = ["cursor", "claude", "opencode"]
const FACES = ["docs", "tasks", "chat", "code"]
const NO_MCP = new Set(["local", "none"])

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, "..")
/** Runtime + skeleton + templates (ADR-047). */
const CORE = join(REPO, "src", "core")
const CLIENTS = JSON.parse(readFileSync(join(HERE, "clients.json"), "utf8"))

/**
 * Cây doc-graph mà `init` dựng và `init --check` soát (ADR-047 đợt 3, nháp §16).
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
 * Lệnh ghi đĩa (`init`, `migrate`): không đối số vị trí, không flag lạ, đúng kiểu — gõ sai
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

function applyLayout(target, surfaces) {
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
    if (existsSync(src)) copyTree(src, join(target, spec.path))
  }
}

function writeSurfaceIndex(target, surfaces) {
  const code = RULES.project_surfaces.filter((s) => s.id !== "docs" && surfaces.includes(s.id))
  const readme = join(target, "README.md")
  if (!code.length || !existsSync(readme)) return
  const rows = code.map((s) => `| \`${s.path}/\` | ${s.role} |`).join("\n")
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

function linkPath(src, dest) {
  const abs = resolve(src)
  mkdirSync(dirname(dest), { recursive: true })
  const isDir = lstatSync(abs).isDirectory()
  if (existsSync(dest)) {
    try {
      if (lstatSync(dest).isSymbolicLink()) unlinkSync(dest)
      else return "exists"
    } catch {
      return "exists"
    }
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
  // `core/hooks/bin` viết `/`: fragment luôn nối `/hooks/bin/` sau đường dẫn gốc → trên Windows lệnh
  // Claude là `…\src\core/hooks/bin/…`, bản `join` (dấu `\`) không khớp và cài lại sẽ nhân đôi hook.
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

function resolveClaudeFrag() {
  const coreRoot = JSON.stringify(CORE).slice(1, -1)
  const raw = jsonFile(claudeSettingsFragment()).split(CLAUDE_PACK_PLACEHOLDER).join(coreRoot)
  return JSON.parse(raw)
}

/** Lá cài được: mọi lá trong `src/skills/` trừ tiền tố `rules.json → install_exclude_prefixes`. */
function installableLeaves() {
  return listLeafSkills().filter((s) => !INSTALL_EXCLUDE_PREFIXES.some((p) => s.name.startsWith(p)))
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
 * Cài lại phải sạch: link `minipower-*` trỏ vào repo này mà không còn trong bộ cài (lá đã đổi tên / bỏ)
 * thì gỡ. Thư mục thật (người dùng tự tạo hoặc bản copy) không đụng — chỉ cảnh báo để người tự quyết.
 */
function pruneStaleSkills(destRoot, keep) {
  if (!existsSync(destRoot)) return []
  const notes = []
  for (const name of readdirSync(destRoot)) {
    if (!name.startsWith("minipower-") || keep.has(name)) continue
    const p = join(destRoot, name)
    const t = linkTarget(p)
    if (t && insideRepo(t)) {
      unlinkSync(p)
      notes.push(`${name}:pruned`)
    } else if (!t) {
      process.stderr.write(`[minipower] ${p} không còn trong bộ cài nhưng không phải link của minipower — để nguyên, xoá tay nếu không dùng.\n`)
    }
  }
  return notes
}

function installSkills(target, skillsRel) {
  const destRoot = join(target, skillsRel)
  const leaves = installableLeaves()
  const notes = pruneStaleSkills(destRoot, new Set(leaves.map((s) => s.name)))
  for (const s of leaves) {
    const dest = join(destRoot, s.name)
    notes.push(`${s.name}:${linkPath(dirname(s.skillMd), dest)}`)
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

function installClient(id, target, dry, opts = {}) {
  const spec = CLIENTS[id]
  if (!spec) die(`Client không hỗ trợ: ${id}. Có: ${Object.keys(CLIENTS).join(", ")}`)
  if (dry) {
    process.stdout.write(`[dry-run] ${id} → ${target}\n`)
    if (id === "cursor" && opts.userRules !== false) {
      for (const f of listCursorRuleFiles()) {
        process.stdout.write(`[dry-run] cursor user-rule ${join(cursorUserRulesDir(), f)}\n`)
      }
    }
    return
  }

  if (spec.kind === "claude-settings") {
    const frag = resolveClaudeFrag()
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
    const plugSrc = join(HERE, "opencode", "plugins", "minipower.ts")
    const plugDest = join(target, spec.pluginRel)
    mkdirSync(dirname(plugDest), { recursive: true })
    if (!existsSync(plugDest)) copyFileSync(plugSrc, plugDest)
    const rulesSrc = join(HERE, "opencode", "rules")
    if (existsSync(rulesSrc)) {
      mkdirSync(join(target, spec.rulesRel), { recursive: true })
      for (const f of readdirSync(rulesSrc)) {
        copyFileSync(join(rulesSrc, f), join(target, spec.rulesRel, f))
      }
    }
    process.stdout.write(`✓ opencode config ${cfg}\n`)
  }

  const notes = installSkills(target, spec.skillsRel)
  process.stdout.write(`✓ ${id} skills ${notes.length} (${notes.filter((n) => n.endsWith(":copy")).length} copy)\n`)
}

function parseCsv(raw) {
  return String(raw || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
}

async function cmdInstall(flags) {
  if (flags.with || flags["list-modules"]) {
    die("--with / --list-modules đã bỏ (ADR-047): install cài mọi lá trong src/skills/ trừ tiền tố rules.json → install_exclude_prefixes.")
  }

  if (flags["print-user-rules"]) {
    const files = listCursorRuleFiles()
    if (!files.length) die(`Không có .mdc trong ${cursorRulesSourceDir()}`)
    const parts = files.map((f) => readFileSync(join(cursorRulesSourceDir(), f), "utf8"))
    process.stdout.write(parts.join("\n\n"))
    return
  }

  if (flags.check && !flags["dry-run"]) {
    let n = 0
    for (const script of [
      "token-guard.js",
      "auto-routing.js",
      "profile-guard.js",
      "prereq-gate.js",
      "decision-staleness.js",
    ]) {
      if (!existsSync(join(CORE, "hooks", "bin", script))) die(`Thiếu shim ${script}`)
      n++
    }
    process.stdout.write(`(--check) ${n} shim có mặt. Không ghi.\n`)
    return
  }

  const flagged = flags.client && flags.client !== true
  let target = resolve(flags.target && flags.target !== true ? flags.target : process.cwd())
  let clients = flagged ? parseCsv(flags.client) : []
  let userRules = flags["no-user-rules"] !== true

  if (flags.print) {
    if (!clients.length) die(" --print cần --client claude (hoặc chạy install không flag để hỏi).")
    if (clients.includes("claude")) process.stdout.write(jsonFile(resolveClaudeFrag()))
    return
  }

  if (!flagged) {
    const asked = await promptInstall()
    target = asked.target
    clients = asked.clients
    userRules = asked.userRules
  }

  if (!clients.length) die("Thiếu client (cursor / claude / opencode).")

  process.stdout.write(
    `Repo: ${REPO}\nTarget: ${target}\nClient: ${clients.join(", ")}\nSkills: ${installableLeaves().length} lá (trừ ${INSTALL_EXCLUDE_PREFIXES.map((p) => `${p}*`).join(", ")})\n`,
  )

  for (const id of clients) {
    installClient(id, target, flags["dry-run"] === true, { userRules })
  }
  if (!flags["dry-run"]) recordInstalledClients(target, clients)
}

function minipowerDir(target) {
  return join(target, ".minipower")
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
    const surfaces = await askSurfacesFrom(iter)
    const minipower_experience = await askChoiceFrom(
      iter,
      "Đã dùng Minipower chưa",
      [
        { value: "new", label: "new — lần đầu" },
        { value: "returning", label: "returning — đã dùng" },
      ],
      0,
    )
    stdout.write(
      `\n${project_name} · ${surfaces.join("+")} · ${user_name} (${honorific}) · ${roles.join("+")}\n`,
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
      surfaces,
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

  const readmeExisted = existsSync(join(target, "README.md"))
  applyLayout(target, surfaces)
  if (!readmeExisted) writeSurfaceIndex(target, surfaces)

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
    trace_store: "sqlite",
    surfaces,
  }
  if (a.mcp && typeof a.mcp === "object") profile.mcp = a.mcp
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
  const uv = validateUserProfile(user)
  if (!uv.valid) die(`profile.user: ${uv.errors.join("; ")}`)
  writeFileSync(join(target, "memory", "profile.user.json"), jsonFile(user))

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
  for (const spec of RULES.project_surfaces) {
    if (!surfaces.includes(spec.id)) continue
    if (!existsSync(join(target, spec.path))) errors.push(`${spec.path}/`)
    if (spec.id !== "docs" && !existsSync(join(target, spec.path, "README.md"))) {
      errors.push(`${spec.path}/README.md`)
    }
  }
  const tree = [...(surfaces.includes("docs") ? NEW_TREE_DOCS : []), ...NEW_TREE_ALWAYS]
  for (const rel of tree) {
    if (!existsSync(join(target, ...rel.split("/")))) errors.push(`${rel}/`)
  }
  if (existsSync(join(target, "memory", "tasks"))) {
    errors.push("memory/tasks/ (đã bỏ — ADR-035; việc đội → trace.db)")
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

// ─── migrate — cây cũ 00–06 → cây doc-graph (ADR-047 đợt 3, nháp §16) ──────────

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
const BRAINSTORM_WF = "workflows/WF-000-brainstorm"
/** Flag mỗi lệnh nhận — gõ sai (`--targte`) hay thừa đối số vị trí thì dừng, không đoán. */
const MIGRATE_FLAGS = { target: "string", apply: "bool", "dev-role": "string" }
const INIT_FLAGS = { target: "string", answers: "string", check: "bool" }

/** Mọi file dưới `rel` (tương đối `root`, dấu `/`); bỏ `.git/` ở gốc. Link không đi vào trong. */
function listFiles(root, rel = "") {
  const out = []
  for (const e of readdirSync(rel ? abs(root, rel) : root, { withFileTypes: true })) {
    if (!rel && e.name === ".git") continue
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) out.push(...listFiles(root, r))
    else out.push(r)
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
  // brainstorm/ → workflow research đã dừng, ghi nguồn. Điều kiện theo folder WF-000 (có sẵn hoặc sắp có)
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
    "id: WF-000",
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
      traceability: "doc-graph sinh thay (trace, bảng tổng tài liệu) — người có thể xoá tay",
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
  install --client cursor[,claude] [--target DIR]
                          [--no-user-rules]   bỏ always-on ~/.cursor/rules/
                          cài mọi lá src/skills/ trừ rules.json → install_exclude_prefixes
  init                    hỏi từng bước. AGENTS.md: in prompt, người tự tạo
  init --answers FILE.json   tuỳ chọn "surfaces": ["docs","backend"]
  init --check [--target DIR]   soát cây doc-graph; FAIL khi còn cây cũ (docs/0[0-6]-*, …)
  migrate [--target DIR]  chạy thử: in kế hoạch chuyển cây cũ → cây doc-graph, không ghi gì
  migrate --apply [--dev-role backend-developer|frontend-developer|mobile-developer]
                          ghi thật; vai DEV cũ bắt buộc chọn --dev-role, không đoán
  install --check | --dry-run | --print | --print-user-rules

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
if (cmd === "install") await cmdInstall(flags)
else if (cmd === "init") await cmdInit(flags, rest)
else if (cmd === "migrate") cmdMigrate(flags, rest)
else die(`Lệnh lạ: ${cmd}`)
