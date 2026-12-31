/**
 * Golden test — ba kênh cài đặt phải cưỡng chế CÙNG một bộ guard (ADR-020 QĐ-4, việc #4).
 *
 * Thêm/bớt guard ở một nền tảng mà quên nền tảng kia → đỏ ngay, không chờ ai nhớ.
 * Cưỡng chế chỉ nằm ở hook, không nằm ở `permissions.deny` tĩnh của từng kênh.
 */

import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

import { INSTALL_HOOKS } from "../lib/rules.js"

const HOOKS = dirname(dirname(fileURLToPath(import.meta.url)))
const INSTALL = join(HOOKS, "..", "..", "..", "cli")

const claude = JSON.parse(readFileSync(join(INSTALL, "claude", "settings.fragment.json"), "utf8"))
const cursor = JSON.parse(
  readFileSync(join(INSTALL, "cursor", "hooks", "hooks.fragment.json"), "utf8"),
)
const opencodeSrc = readFileSync(join(INSTALL, "opencode", "plugins", "minipower.ts"), "utf8")

/** "…/bin/token-guard.js" → "token-guard" */
const shimName = (cmd) => {
  const m = /bin[/\\]([a-z0-9-]+)\.js/.exec(String(cmd))
  return m ? m[1] : null
}

function claudeShims() {
  const out = []
  for (const ev of Object.values(claude.hooks))
    for (const g of ev) for (const h of g.hooks || []) out.push(shimName(h.command))
  return out.filter(Boolean)
}

function cursorShims() {
  const out = []
  for (const ev of Object.values(cursor.hooks)) for (const h of ev) out.push(shimName(h.command))
  return out.filter(Boolean)
}

const EXPECTED = INSTALL_HOOKS.map((h) => h.shim).sort()
/** Cursor không có hook trước khi gọi tool (`pre_tool`) — chỉ slot `prompt`; lớp kiểm sau bước thay. */
const EXPECTED_CURSOR = INSTALL_HOOKS.filter((h) => h.slot === "prompt").map((h) => h.shim).sort()

test("parity — Claude cưỡng chế đủ bộ guard; Cursor đủ bộ slot prompt (không có hook pre_tool)", () => {
  assert.deepEqual(claudeShims().sort(), EXPECTED, "kênh Claude lệch bộ guard chuẩn")
  assert.deepEqual(cursorShims().sort(), EXPECTED_CURSOR, "kênh Cursor lệch bộ guard slot prompt")
  assert.ok(INSTALL_HOOKS.some((h) => h.slot === "pre_tool"), "tiền đề: có hook slot pre_tool (workflow-gate)")
})

/**
 * OpenCode cưỡng chế `role-write-guard` bằng `permission.edit` trong file trỏ agent
 * (`.opencode/agents/*.md`, install-agents.test.js canh), không bằng hook: `tool.execute.before` không
 * cho biết agent nào gọi tool (không có tương đương `agent_type` của Claude Code).
 */
const OPENCODE_BY_PERMISSION = new Set(["role-write-guard"])
/**
 * Shim không có tương đương ở OpenCode. `role-write-step` móc vào `SubagentStop` của Claude Code —
 * sự kiện "một subagent vừa kết thúc", mà exit 2 chặn được. OpenCode không có event nào như vậy
 * (`tool.execute.after` nói về tool, không nói về vòng đời subagent), nên hai client đó dựa lớp kiểm
 * chạy tay `role-write-check`. Gỡ tên khỏi đây khi OpenCode có event tương đương.
 */
const NO_OPENCODE_EQUIVALENT = new Set(["role-write-step"])

test("parity — OpenCode plugin dùng cùng bộ lib (trừ hook OpenCode cưỡng chế bằng permission)", () => {
  for (const name of EXPECTED.filter((n) => !OPENCODE_BY_PERMISSION.has(n) && !NO_OPENCODE_EQUIVALENT.has(n))) {
    assert.match(
      opencodeSrc,
      new RegExp(`hooks/lib/${name}\\.js`),
      `OpenCode thiếu lib ${name}`,
    )
  }
})

test("parity — hook pre_tool: OpenCode gọi lib ở tool.execute.before cho tool task (tương đương Claude PreToolUse Agent|Task)", () => {
  assert.match(opencodeSrc, /"tool\.execute\.before": async/)
  assert.match(opencodeSrc, /if \(input\.tool !== "task"\) return/)
  assert.match(opencodeSrc, /checkWorkflowGate\(subagent, directory\)/, "gốc dự án từ context plugin, không process.cwd()")
  assert.match(opencodeSrc, /throw new Error\(gate\.message\)/, "chặn = ném lỗi trước khi tool chạy")
})

test("QĐ-4 — không kênh nào còn permissions.deny tĩnh", () => {
  assert.equal(
    claude.permissions,
    undefined,
    "settings.fragment.json không được khai permissions.deny — cưỡng chế chỉ nằm ở hook",
  )
})

test("thứ tự chuỗi prompt — prereq-gate sau profile-guard, trước decision-staleness", () => {
  for (const [label, shims] of [
    ["Claude", claudeShims()],
    ["Cursor", cursorShims()],
  ]) {
    const i = (n) => shims.indexOf(n)
    assert.ok(i("profile-guard") < i("prereq-gate"), `${label}: prereq-gate phải sau profile-guard`)
    assert.ok(
      i("prereq-gate") < i("decision-staleness"),
      `${label}: chặn trước, nhắc sau`,
    )
  }
})

test("install.mjs --print — in đúng fragment đã commit: lệnh hook tương đối .minipower/core, không đường dẫn tuyệt đối", () => {
  // Trước đây installer chèn đường dẫn tuyệt đối tới src/core vào lệnh hook → .claude/settings.json
  // commit lên là gãy máy khác. Nay lệnh gọi `node .minipower/core/hooks/bin/<shim>.js` (link dựng ở
  // mọi client), installer merge nguyên văn fragment.
  const out = execFileSync(
    process.execPath,
    [join(INSTALL, "claude", "install.mjs"), "--print"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  )
  const frag = JSON.parse(out)
  assert.deepEqual(frag, claude, "--print = settings.fragment.json")
  assert.equal(frag.permissions, undefined, "fragment không được có permissions")
  const cmds = Object.values(frag.hooks)
    .flat()
    .flatMap((g) => g.hooks || [])
    .map((h) => h.command)
  assert.equal(cmds.length, INSTALL_HOOKS.length)
  for (const c of cmds) assert.match(c, /^cd "\$CLAUDE_PROJECT_DIR" && node \.minipower\/core\/hooks\/bin\/[\w-]+\.js( --[\w-]+)*(;|$)/, c)
})
