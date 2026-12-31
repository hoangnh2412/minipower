import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { INSTALL_HOOKS } from "../lib/rules.js"
import {
  PLUGIN_HOOK_FIX,
  PROJECT_HOOK_BIN,
  PROJECT_HOOK_FIX,
  claudeCommand,
  claudeSettingsFragment,
  cursorHooksFragment,
  pluginHooksJson,
} from "../lib/install-fragments.js"

test("install_hooks: đúng shim, đúng thứ tự, đúng slot", () => {
  assert.ok(INSTALL_HOOKS.length > 0, "install_hooks phải có ít nhất 1 shim")
  const shims = INSTALL_HOOKS.map((h) => `${h.shim}@${h.slot}`)
  assert.deepEqual(shims, [
    "token-guard@prompt",
    "auto-routing@prompt",
    "triage-gate@prompt",
    "profile-guard@prompt",
    "prereq-gate@prompt",
    "decision-staleness@prompt",
    "workflow-gate@pre_tool",
    "role-write-guard@pre_tool",
    "role-write-step@pre_tool",
    "role-write-step@subagent_stop",
  ])
  assert.ok(
    INSTALL_HOOKS.every((h) => h.slot === "prompt" || h.slot === "pre_tool" || h.slot === "subagent_stop"),
    "ba slot: prompt · pre_tool · subagent_stop",
  )
  assert.ok(INSTALL_HOOKS.filter((h) => h.slot === "pre_tool").every((h) => h.matcher), "hook pre_tool phải có matcher tool")
  // `subagent_stop` KHÔNG có matcher: shim tự lọc theo `agent_type`, không phụ thuộc cú pháp matcher.
  assert.ok(INSTALL_HOOKS.filter((h) => h.slot === "subagent_stop").every((h) => !h.matcher), "hook subagent_stop không khai matcher")
  // Một shim dùng ở hai slot thì phải phân biệt được bằng `args` — nếu không, hai hook chạy cùng chế độ.
  const byShim = new Map()
  for (const h of INSTALL_HOOKS) byShim.set(h.shim, (byShim.get(h.shim) ?? 0) + 1)
  for (const [shim, n] of byShim) {
    if (n > 1) {
      const argv = INSTALL_HOOKS.filter((h) => h.shim === shim).map((h) => (h.args ?? []).join(" "))
      assert.equal(new Set(argv).size, n, `${shim} dùng ${n} lần — mỗi lần phải có args riêng`)
      assert.ok(argv.every(Boolean), `${shim} dùng nhiều lần — mọi lần đều phải khai args`)
    }
  }
})

/** Lệnh mong đợi: prompt → `cd … && node <shim>`; pre_tool (cổng) → chỉ 0 / 2 hợp lệ, mã khác → exit 2 kèm lý do. */
const gateCmd = (shim, script, fix, args = "") =>
  `cd "$CLAUDE_PROJECT_DIR" && node ${script}${args ? ` ${args}` : ""}; s=$?; [ $s -eq 0 ] || [ $s -eq 2 ] || { echo "minipower: không chạy được hook ${shim} (mã $s) — ${fix}" >&2; s=2; }; exit $s`

test("fragment Claude/Cursor cùng thứ tự shim với install_hooks; pre_tool chỉ Claude PreToolUse", () => {
  const frag = claudeSettingsFragment()
  const claudeCmds = frag.hooks.UserPromptSubmit[0].hooks.map((h) => h.command)
  const cursor = cursorHooksFragment()
  const cursorCmds = cursor.hooks.beforeSubmitPrompt.map((h) => h.command)
  for (const h of INSTALL_HOOKS.filter((x) => x.slot === "prompt")) {
    assert.ok(claudeCmds.includes(`cd "$CLAUDE_PROJECT_DIR" && node ${PROJECT_HOOK_BIN}/${h.shim}.js`), `Claude thiếu ${h.shim}`)
    assert.ok(cursorCmds.includes(`node ${PROJECT_HOOK_BIN}/${h.shim}.js`), `Cursor thiếu ${h.shim}`)
  }
  const pre = INSTALL_HOOKS.filter((x) => x.slot === "pre_tool")
  assert.deepEqual(
    frag.hooks.PreToolUse.map((g) => [g.matcher, g.hooks.map((h) => h.command)]),
    pre.map((h) => [h.matcher, [gateCmd(h.shim, `${PROJECT_HOOK_BIN}/${h.shim}.js`, "chạy \\`minipower install\\` trong dự án", (h.args ?? []).join(" "))]]),
  )
  assert.equal(PROJECT_HOOK_FIX, "chạy \\`minipower install\\` trong dự án", "backtick thoát — trong \"…\" của shell backtick là thay lệnh")
  assert.deepEqual(frag.hooks.PreToolUse[0].matcher, "Agent|Task", "workflow-gate bắt tool Agent (tên cũ Task)")
  assert.deepEqual(frag.hooks.PreToolUse[1].matcher, "Write|Edit|MultiEdit|NotebookEdit", "role-write-guard bắt mọi tool ghi file")
  assert.deepEqual(Object.keys(cursor.hooks), ["beforeSubmitPrompt"], "Cursor không có hook tương đương — không khai pre_tool")
})

test("lệnh hook Claude (settings) tương đối gốc dự án qua .minipower/core — không đường dẫn tuyệt đối; plugin dùng biến gốc plugin", () => {
  const cmds = (hooks) => Object.values(hooks).flat().flatMap((g) => g.hooks).map((h) => h.command)
  const settings = cmds(claudeSettingsFragment().hooks)
  assert.equal(settings.length, INSTALL_HOOKS.length)
  for (const c of settings) {
    assert.match(c, /^cd "\$CLAUDE_PROJECT_DIR" && node \.minipower\/core\/hooks\/bin\/[\w-]+\.js( --[\w-]+)*(;|$)/, c)
    assert.doesNotMatch(c, /[A-Za-z]:[\\/]|node "?\//, `không đường dẫn tuyệt đối: ${c}`)
  }
  const order = [
    ...INSTALL_HOOKS.filter((h) => h.slot === "prompt"),
    ...INSTALL_HOOKS.filter((h) => h.slot === "pre_tool"),
    ...INSTALL_HOOKS.filter((h) => h.slot === "subagent_stop"),
  ]
  assert.deepEqual(
    cmds(pluginHooksJson().hooks),
    order.map((h) => claudeCommand(h, `"\${CLAUDE_PLUGIN_ROOT}/core/hooks/bin/${h.shim}.js"`, PLUGIN_HOOK_FIX)),
    "plugin hooks.json giữ \${CLAUDE_PLUGIN_ROOT}/core",
  )
})

/** Bash có trên máy (Git Bash / Linux CI) — chạy thật chuỗi lệnh hook như Claude Code. */
const BASH = spawnSync("bash", ["-c", "exit 0"]).status === 0

test("lệnh hook cổng chạy thật (bash): shim 0 → 0 · shim 2 → 2, không nối thêm lời 'không chạy được' · shim thiếu / ném lỗi / cd hỏng → 2 kèm lý do", { skip: !BASH && "không có bash" }, () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-gatecmd-"))
  try {
    const bin = join(dir, ".minipower", "core", "hooks", "bin")
    mkdirSync(bin, { recursive: true })
    mkdirSync(join(dir, "sub"))
    const h = { shim: "x-gate", slot: "pre_tool" }
    const cmd = claudeCommand(h, `${PROJECT_HOOK_BIN}/${h.shim}.js`, PROJECT_HOOK_FIX)
    const runCmd = (env = {}) =>
      spawnSync("bash", ["-c", cmd], { cwd: join(dir, "sub"), encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: dir, ...env } })
    const shim = (body) => writeFileSync(join(bin, "x-gate.js"), body)

    shim("process.exitCode = 0\n")
    assert.equal(runCmd().status, 0, "cd vào gốc dự án từ thư mục con, shim tương đối chạy được")
    shim('process.stderr.write("CHẶN thật\\n"); process.exitCode = 2\n')
    const blocked = runCmd()
    assert.equal(blocked.status, 2)
    assert.match(blocked.stderr, /CHẶN thật/)
    assert.doesNotMatch(blocked.stderr, /không chạy được hook/, "chặn thật không bị nối thông báo lỗi cài")
    shim('throw new Error("hỏng")\n')
    const crashed = runCmd()
    assert.equal(crashed.status, 2, "shim ném lỗi (exit 1 = Claude Code KHÔNG chặn) → ép 2")
    assert.match(crashed.stderr, /minipower: không chạy được hook x-gate \(mã 1\) — chạy `minipower install` trong dự án/)
    rmSync(join(bin, "x-gate.js"))
    assert.equal(runCmd().status, 2, "thiếu shim → chặn")
    assert.equal(runCmd({ CLAUDE_PROJECT_DIR: join(dir, "khong-co") }).status, 2, "cd hỏng → chặn")
    const prompt = claudeCommand({ shim: "x-gate", slot: "prompt" }, `${PROJECT_HOOK_BIN}/x-gate.js`, PROJECT_HOOK_FIX)
    assert.equal(prompt, `cd "$CLAUDE_PROJECT_DIR" && node ${PROJECT_HOOK_BIN}/x-gate.js`, "hook prompt không ép mã thoát")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
