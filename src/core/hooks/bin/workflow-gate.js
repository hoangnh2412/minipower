#!/usr/bin/env node
/**
 * Minipower workflow-gate — CLI shim @ PreToolUse (matcher `Agent|Task`), hook `.claude/settings.json` /
 * plugin — chạy cho lần gọi agent của agent chính lẫn subagent, kể cả ở dự án không dùng minipower.
 * stdin  JSON PreToolUse: `tool_input.subagent_type` · `agent_type` (chỉ có khi subagent gọi tool,
 *        Claude Code 2.1.319 — xem lib/role-write-guard.js → hookAgentType)
 * Người gọi là agent vai (`agent_type` = `minipower-agent-*`) → chặn bất kể workflow (agent vai không gọi
 * agent khác). Gọi subagent không phải `minipower-agent-*` → exit 0 ngay, không đọc file nào của dự án.
 * exit 0 cho gọi · exit 2 chặn, stderr về agent (thiếu gì + cách làm đúng). stdin hỏng
 * (không phải object JSON, thiếu `tool_input`, `agent_type` sai kiểu) cũng exit 2 — không cho qua im lặng.
 * OpenCode gọi thẳng lib trong plugin (`tool.execute.before`, tool `task`). Luật: ../lib/workflow-gate.js.
 */
import { readStdin } from "./_io.js"
import { checkCaller, checkWorkflowGate, subagentFromClaudeInput } from "../lib/workflow-gate.js"
import { projectRoot } from "../lib/profile-guard.js"

/** @returns {import("../lib/workflow-gate.js").GateResult} */
function decide(raw) {
  const parsed = subagentFromClaudeInput(raw)
  if ("error" in parsed) return { action: "block", message: `[workflow-gate] ${parsed.error} — chặn` }
  const byRole = checkCaller(parsed.caller, parsed.subagent)
  return byRole.action === "block" ? byRole : checkWorkflowGate(parsed.subagent, projectRoot())
}

const r = decide((await readStdin()).trim())
if (r.action === "block") process.stderr.write(r.message + "\n")
process.exitCode = r.action === "block" ? 2 : 0
