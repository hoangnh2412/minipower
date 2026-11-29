/**
 * Sinh fragment cài IDE từ INSTALL_HOOKS (rules.json). ADR-031 Confirm Q5 cách B.
 */

import { INSTALL_HOOKS } from "./rules.js"

/** Đường dẫn tuyệt đối tới `src/core` của repo minipower — installer thay bằng đường dẫn thật. */
export const CLAUDE_PACK_PLACEHOLDER = "/ABSOLUTE/PATH/TO/minipower/src/core"
/** Cursor: installer link `.minipower/core` → `src/core` trong mỗi dự án. */
export const CURSOR_SKILL_HOOK = ".minipower/core/hooks/bin"

function promptHooks() {
  return INSTALL_HOOKS.filter((h) => h.slot === "prompt")
}

export function claudeSettingsFragment() {
  return {
    hooks: {
      UserPromptSubmit: [
        {
          hooks: promptHooks().map((h) => ({
            type: "command",
            command: `node "${CLAUDE_PACK_PLACEHOLDER}/hooks/bin/${h.shim}.js"`,
          })),
        },
      ],
    },
  }
}

export function cursorHooksFragment() {
  return {
    version: 1,
    hooks: {
      beforeSubmitPrompt: promptHooks().map((h) => ({
        command: `node ${CURSOR_SKILL_HOOK}/${h.shim}.js`,
        timeout: h.cursor_timeout,
      })),
    },
  }
}

/** Gốc plugin Claude Code = `src/` → hook ở `${CLAUDE_PLUGIN_ROOT}/core/hooks/bin/`. */
export function pluginHooksJson() {
  const frag = claudeSettingsFragment()
  const hooks = JSON.parse(
    JSON.stringify(frag.hooks).split(CLAUDE_PACK_PLACEHOLDER).join("${CLAUDE_PLUGIN_ROOT}/core"),
  )
  return { hooks }
}

export function jsonFile(obj) {
  return JSON.stringify(obj, null, 2) + "\n"
}
