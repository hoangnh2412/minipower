import test from "node:test"
import assert from "node:assert/strict"
import { INSTALL_HOOKS } from "../lib/rules.js"
import { claudeSettingsFragment, cursorHooksFragment } from "../lib/install-fragments.js"

test("install_hooks: đúng shim, đúng thứ tự, chỉ slot prompt", () => {
  assert.ok(INSTALL_HOOKS.length > 0, "install_hooks phải có ít nhất 1 shim")
  const shims = INSTALL_HOOKS.map((h) => h.shim)
  assert.deepEqual(shims, [
    "token-guard",
    "auto-routing",
    "profile-guard",
    "prereq-gate",
    "decision-staleness",
  ])
  assert.ok(INSTALL_HOOKS.every((h) => h.slot === "prompt"), "mọi hook chạy ở slot prompt")
})

test("fragment Claude/Cursor cùng thứ tự shim với install_hooks", () => {
  const claudeCmds = claudeSettingsFragment()
    .hooks.UserPromptSubmit[0].hooks.map((h) => h.command)
  const cursorCmds = cursorHooksFragment()
    .hooks.beforeSubmitPrompt.map((h) => h.command)
  for (const h of INSTALL_HOOKS) {
    assert.ok(claudeCmds.some((c) => c.includes(`${h.shim}.js`)), `Claude thiếu ${h.shim}`)
    assert.ok(cursorCmds.some((c) => c.includes(`${h.shim}.js`)), `Cursor thiếu ${h.shim}`)
  }
})
