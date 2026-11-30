/**
 * Plugin Claude Code (ADR 2026-07-26 · ADR-047). Khoá:
 *  - gốc plugin = `src/`: `src/.claude-plugin/plugin.json`, lá ở `src/skills/` (thư mục mặc định).
 *  - plugin.json hợp lệ: có `name`, `agents: []` (plugin không nạp agent — lý do ở test), và
 *    `hooks` trỏ `./core/hooks/hooks.json` (đường dẫn tương đối gốc plugin, bắt đầu `./`).
 *  - hooks.json đúng schema plugin: top-level có wrapper `hooks`.
 *  - hooks.json ĐỒNG BỘ settings.fragment.json (chỉ khác path: `.minipower/core` của dự án → ${CLAUDE_PLUGIN_ROOT}/core).
 *  - Không rò path tuyệt đối / placeholder cài đặt vào bản plugin.
 */

import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { PLUGIN_HOOK_FIX, PROJECT_HOOK_BIN, PROJECT_HOOK_FIX } from "../lib/install-fragments.js"
import { INSTALL_HOOKS } from "../lib/rules.js"
import { HOOKS, ROOT, SRC, SKILLS_DIR } from "../lib/skill-catalog.js"

const CLI = join(ROOT, "cli")

const plugin = JSON.parse(readFileSync(join(SRC, ".claude-plugin", "plugin.json"), "utf8"))
const hooksFile = readFileSync(join(HOOKS, "hooks.json"), "utf8")
const hooks = JSON.parse(hooksFile)
const fragment = JSON.parse(readFileSync(join(CLI, "claude", "settings.fragment.json"), "utf8"))

test("plugin.json: name bắt buộc", () => {
  assert.equal(plugin.name, "minipower")
})

test("plugin.json: hooks trỏ ./core/hooks/hooks.json — đúng file hooks.json của core", () => {
  assert.equal(plugin.hooks, "./core/hooks/hooks.json", "đường dẫn phải tương đối gốc plugin, bắt đầu ./")
  assert.equal(resolve(SRC, plugin.hooks), join(HOOKS, "hooks.json"))
  assert.ok(!existsSync(join(SRC, "hooks", "hooks.json")), "không có hooks/hooks.json mặc định chạy chồng")
})

test("gốc plugin src/: lá nằm ở thư mục mặc định skills/", () => {
  assert.equal(SKILLS_DIR, join(SRC, "skills"))
  assert.ok(existsSync(join(SKILLS_DIR, "minipower-router", "SKILL.md")))
})

test("plugin.json: agents:[] — plugin KHÔNG nạp agent; agent cài bằng file trỏ trong .claude/agents/ của dự án", () => {
  // Khoá có chủ đích (ADR-047 đợt 4, nhật ký điều chỉnh 4.2): thiếu khoá `agents` thì plugin quét đệ
  // quy `agents/` (= `src/agents/`) và nạp mọi AGENT.md làm subagent — bỏ qua file trỏ cài theo vai
  // (`disallowedTools`), và tên agent plugin mang namespace `minipower:` nên `role-write-guard` /
  // `workflow-gate` (nhận vai qua `agent_type` = `minipower-agent-*`) không nhận ra. Agent chỉ cài
  // bằng `minipower install` → `.claude/agents/minipower-agent-{id}.md`. Đổi khoá này = đổi quyết định.
  assert.deepEqual(plugin.agents, [], "phải là mảng rỗng — chặn scan agents/ mặc định")
  assert.ok(existsSync(join(SRC, "agents")), "tiền đề: src/agents/ có thật — bỏ khoá là plugin nạp nó")
})

test("hooks.json: đúng schema plugin (wrapper `hooks`)", () => {
  assert.ok(hooks.hooks, "top-level phải có khoá `hooks`")
  assert.ok(hooks.hooks.UserPromptSubmit, "thiếu event UserPromptSubmit")
})

test("hooks.json: đồng bộ settings.fragment.json (chỉ khác path shim và lời 'cách sửa' của hook cổng)", () => {
  const shim = new RegExp(`node ${PROJECT_HOOK_BIN.replace(/\./g, "\\.")}/([\\w-]+\\.js)`)
  const expected = JSON.parse(JSON.stringify(fragment), (k, v) => {
    if (k !== "command") return v
    assert.match(v, shim, `lệnh settings không gọi ${PROJECT_HOOK_BIN}/<shim>.js: ${v}`)
    return v.replace(shim, 'node "${CLAUDE_PLUGIN_ROOT}/core/hooks/bin/$1"').replace(PROJECT_HOOK_FIX, PLUGIN_HOOK_FIX)
  })
  assert.deepEqual(hooks.hooks, expected.hooks)
})

test("hooks.json: không rò placeholder / absolute path factory", () => {
  assert.ok(!hooksFile.includes("ABSOLUTE"))
  assert.ok(!hooksFile.includes("/Volumes/"))
  assert.ok(!hooksFile.includes("C:\\\\"))
  assert.match(hooksFile, /\$\{CLAUDE_PLUGIN_ROOT\}/)
})

test("hooks.json: mỗi command là node + shim .js dưới ${CLAUDE_PLUGIN_ROOT}/core/hooks/bin", () => {
  const cmds = []
  for (const event of Object.keys(hooks.hooks)) {
    for (const group of hooks.hooks[event]) {
      for (const h of group.hooks || []) {
        if (h.command) cmds.push(h.command)
      }
    }
  }
  assert.equal(cmds.length, INSTALL_HOOKS.length)
  for (const c of cmds) {
    assert.match(c, /node /)
    assert.match(c, /\$\{CLAUDE_PLUGIN_ROOT\}\/core\/hooks\/bin\/[\w-]+\.js/)
    const shim = c.match(/hooks\/bin\/([\w-]+\.js)/)[1]
    assert.ok(existsSync(join(HOOKS, "bin", shim)), `thiếu shim ${shim}`)
  }
})
