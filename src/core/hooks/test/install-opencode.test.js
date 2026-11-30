/**
 * Plugin OpenCode cài ra phải chạy được (ADR-047 đợt 4). Chạy CLI thật vào thư mục tạm:
 * `install --client opencode` sinh plugin vào `.opencode/plugins/` kèm mọi file nó import, import
 * `src/core/…` của repo viết lại thành `.minipower/core/…` đúng từ vị trí file · mọi import tương đối
 * trỏ file có thật · plugin nạp được và hook chạy (Node bỏ kiểu TS) · cài lại ghi đè bản minipower
 * sinh · file người dùng tự viết cùng tên → dừng, 0 ghi · `install --check` so từng byte.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"

import { GENERATED_MARK, OPENCODE_PLUGIN_SRC, opencodePluginFiles } from "../lib/install-fragments.js"
import { ROOT } from "../lib/skill-catalog.js"

const CLI = join(ROOT, "cli", "minipower.mjs")
const PLUGIN_REL = JSON.parse(readFileSync(join(ROOT, "cli", "clients.json"), "utf8")).opencode.pluginRel
const PLUGIN_DIR = join(...dirname(PLUGIN_REL).split("/"))

function run(args, opts = {}) {
  try {
    return execFileSync(process.execPath, [CLI, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts })
  } catch (e) {
    e.message = `${e.stderr || ""}${e.stdout || ""}${e.message}`
    throw e
  }
}

const PROFILE = "memory/profile.json"
/** Dự án tạm có `memory/profile.json` (provider) — `install` thiếu file này thì dừng (ADR-047 QĐ-10). */
function project() {
  const dir = mkdtempSync(join(tmpdir(), "mp-oc-"))
  mkdirSync(join(dir, "memory"))
  writeFileSync(join(dir, ...PROFILE.split("/")), JSON.stringify({ version: 3, docs_provider: "local", tasks_provider: "none", chat_provider: "none", code_provider: "local" }))
  return dir
}
const install = (dir) => run(["install", "--client", "opencode", "--target", dir, "--agents", "business-analyst"])

/** Mọi file dưới `dir`, đường dẫn tương đối dấu `/`. */
function files(dir, rel = "") {
  const out = []
  for (const e of readdirSync(rel ? join(dir, rel) : dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) out.push(...files(dir, r))
    else out.push(r)
  }
  return out
}

/** Chỉ định import tương đối (`from "./x"` · `import "./x"`) trong một file. */
const relativeImports = (text) => [...text.matchAll(/\b(?:from|import)\s*["'](\.\.?\/[^"']+)["']/g)].map((m) => m[1])

test("cài OpenCode: plugin sinh kèm mọi file import; mọi import tương đối trỏ file có thật qua .minipower/core; dòng sinh ở đầu", () => {
  const dir = project()
  try {
    install(dir)
    const want = opencodePluginFiles(PLUGIN_REL).map((f) => f.rel.slice(dirname(PLUGIN_REL).length + 1)).sort()
    assert.deepEqual(files(join(dir, PLUGIN_DIR)).sort(), want, "đúng các file plugin sinh — không thiếu, không thừa")
    assert.ok(want.includes("lib/parts.ts"), "tiền đề: entry import lib/parts.ts — phải chép kèm")
    let viaCore = 0
    let srcCore = 0
    for (const rel of want) {
      const p = join(dir, PLUGIN_DIR, ...rel.split("/"))
      const text = readFileSync(p, "utf8")
      assert.ok(text.startsWith(`${GENERATED_MARK} — không sửa tay`), `${rel}: dòng đầu là dòng sinh`)
      const specs = relativeImports(text)
      for (const spec of specs) {
        assert.ok(existsSync(resolve(dirname(p), spec)), `${rel}: import ${spec} trỏ file không có trong dự án`)
        assert.doesNotMatch(spec, /src\/core/, `${rel}: import còn trỏ cây repo (${spec})`)
      }
      viaCore += specs.filter((s) => s.includes(".minipower/core/hooks/lib/")).length
      // nguồn trong repo cùng số import — không mất import nào khi viết lại
      const srcSpecs = relativeImports(readFileSync(join(OPENCODE_PLUGIN_SRC, ...rel.split("/")), "utf8"))
      assert.equal(specs.length, srcSpecs.length, rel)
      srcCore += srcSpecs.filter((s) => s.includes("src/core/hooks/lib/")).length
    }
    assert.ok(srcCore > 0, "tiền đề: nguồn plugin import lib hook của src/core")
    assert.equal(viaCore, srcCore, "mọi import src/core/hooks/lib của nguồn → .minipower/core/hooks/lib trong dự án")
    assert.match(run(["install", "--check", "--target", dir]), /plugin OpenCode khớp từng byte/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("plugin cài ra nạp được và hook chạy: workflow-gate chặn agent vai ngoài workflow, profile-guard chặn khi thiếu profile", () => {
  const dir = project()
  try {
    install(dir)
    // dự án minipower (memory/memory.md + docs/) chưa có memory/profile.json → profile-guard chặn việc minipower
    // (install cần profile.json để chọn skill tuỳ chọn — gỡ sau khi cài)
    rmSync(join(dir, ...PROFILE.split("/")))
    mkdirSync(join(dir, "memory"), { recursive: true })
    mkdirSync(join(dir, "docs"), { recursive: true })
    writeFileSync(join(dir, "memory", "memory.md"), "# memory\n")
    const script = `
const m = await import(${JSON.stringify(pathToFileURL(join(dir, ...PLUGIN_REL.split("/"))).href)})
const hooks = await m.MinipowerPlugin({ directory: process.cwd() })
const call = async (label, fn) => { try { await fn(); console.log(label + ": allow") } catch (e) { console.log(label + ": block " + e.message.split("\\n")[0]) } }
await call("task-ba", () => hooks["tool.execute.before"]({ tool: "task", sessionID: "s", callID: "c" }, { args: { subagent_type: "minipower-agent-business-analyst" } }))
await call("task-general", () => hooks["tool.execute.before"]({ tool: "task", sessionID: "s", callID: "c" }, { args: { subagent_type: "general" } }))
await call("chat", () => hooks["chat.message"]({ sessionID: "s1" }, { message: {}, parts: [{ type: "text", text: "/minipower-router viết SRS module ORD" }] }))
`
    // OpenCode chạy plugin bằng Bun; ở đây Node bỏ kiểu TS (cờ tường minh để chạy cả Node 22 < 22.18).
    const out = execFileSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e", script], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    })
    assert.match(out, /^task-ba: block \[workflow-gate\] CHẶN gọi minipower-agent-business-analyst/m)
    assert.match(out, /^task-general: allow$/m)
    assert.match(out, /^chat: block Chưa có memory\/profile\.json hợp lệ/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("cài lại ghi đè bản minipower sinh; install --check FAIL khi sửa tay / thiếu file", () => {
  const dir = project()
  try {
    install(dir)
    const entry = join(dir, ...PLUGIN_REL.split("/"))
    const parts = join(dir, PLUGIN_DIR, "lib", "parts.ts")
    const fresh = readFileSync(entry, "utf8")
    appendFileSync(entry, "\n// sửa tay\n")
    assert.throws(() => run(["install", "--check", "--target", dir]), new RegExp(`FAIL ${PLUGIN_REL.replace(/[./]/g, "\\$&")}: lệch bản sinh`))
    install(dir)
    assert.equal(readFileSync(entry, "utf8"), fresh, "cài lại ghi đè bản minipower sinh (kể cả đã sửa tay)")
    rmSync(parts)
    assert.throws(() => run(["install", "--check", "--target", dir]), /FAIL \.opencode\/plugins\/lib\/parts\.ts: thiếu/)
    install(dir)
    assert.match(run(["install", "--check", "--target", dir]), /plugin OpenCode khớp từng byte/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("file plugin người dùng tự viết cùng tên → dừng, báo, 0 ghi", () => {
  for (const rel of [PLUGIN_REL, `${dirname(PLUGIN_REL)}/lib/parts.ts`]) {
    const dir = project()
    try {
      const mine = join(dir, ...rel.split("/"))
      mkdirSync(dirname(mine), { recursive: true })
      writeFileSync(mine, "// plugin của tôi\n")
      assert.throws(() => install(dir), new RegExp(`${rel.replace(/[./]/g, "\\$&")} đã có và không phải bản do minipower sinh`))
      assert.equal(readFileSync(mine, "utf8"), "// plugin của tôi\n", "file người dùng giữ nguyên")
      assert.deepEqual(files(dir).sort(), [rel, PROFILE].sort(), "không file nào khác được ghi")
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})
