/**
 * Plugin Claude Code (ADR 2026-07-26 · ADR-047). Khoá:
 *  - gốc plugin = `src/`: `src/.claude-plugin/plugin.json`, lá ở `src/skills/` (thư mục mặc định).
 *  - plugin.json hợp lệ: có `name`, `agents: []` (chưa có agent — đợt 4 mới dựng), và
 *    `hooks` trỏ `./core/hooks/hooks.json` (đường dẫn tương đối gốc plugin, bắt đầu `./`).
 *  - hooks.json đúng schema plugin: top-level có wrapper `hooks`.
 *  - hooks.json ĐỒNG BỘ settings.fragment.json (chỉ khác path → ${CLAUDE_PLUGIN_ROOT}/core).
 *  - Không rò path tuyệt đối / placeholder cài đặt vào bản plugin.
 */

import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { CLAUDE_PACK_PLACEHOLDER } from "../lib/install-fragments.js"
import { INSTALL_HOOKS } from "../lib/rules.js"
import { HOOKS, ROOT, SRC, SKILLS_DIR } from "../lib/skill-catalog.js"

const CLI = join(ROOT, "cli")
const PLACEHOLDER = CLAUDE_PACK_PLACEHOLDER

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

test("plugin.json: agents:[] để không đăng ký agents/README.md làm subagent (agent dựng ở đợt 4)", () => {
  assert.deepEqual(plugin.agents, [], "phải là mảng rỗng — chặn scan agents/ mặc định")
})

test("hooks.json: đúng schema plugin (wrapper `hooks`)", () => {
  assert.ok(hooks.hooks, "top-level phải có khoá `hooks`")
  assert.ok(hooks.hooks.UserPromptSubmit, "thiếu event UserPromptSubmit")
})

test("hooks.json: đồng bộ settings.fragment.json (chỉ khác path)", () => {
  const expected =
    JSON.parse(
      JSON.stringify(fragment).split(PLACEHOLDER).join("${CLAUDE_PLUGIN_ROOT}/core"),
    )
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
