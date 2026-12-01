#!/usr/bin/env node
/**
 * Minipower triage-gate — CLI shim @ UserPromptSubmit (#23).
 * Chạy sau auto-routing. Chèn context nhắc triage khi có intent nhưng chưa phân tầng.
 * stdin  {prompt, attachments:[{file_path}]}
 * stdout {continue:true} exit 0 (allow hoặc enrich — không bao giờ block)
 */
import { readJson, attachmentPaths, out } from "./_io.js"
import { checkTriageGate } from "../lib/triage-gate.js"

const data = await readJson()
const r = checkTriageGate(data.prompt || "", attachmentPaths(data))

if (r.action === "enrich") {
  process.stderr.write(`[INFO] Minipower triage-gate: ${r.level}\n`)
  out({
    continue: true,
    additional_context: r.context,
    hookSpecificOutput: {
      hookEventName: "UserPromptSubmit",
      additionalContext: r.context,
    },
  })
  process.exit(0)
}

out({ continue: true })
process.exit(0)
