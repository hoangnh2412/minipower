/**
 * Minipower — OpenCode plugin (token guard + auto-routing + triage-gate + prereq gate
 * + profile guard + decision staleness · workflow gate trước khi gọi tool `task`).
 *
 * SSOT logic: src/core/hooks/lib/*.js (dùng chung với Cursor/Claude qua Node).
 * OpenCode chạy Bun → import .js trực tiếp, không build. Chỉ phần glue OpenCode
 * (parts.ts) là .ts riêng nền tảng. Import tính từ file này trong cli/opencode/plugins/ của repo;
 * `minipower install` sinh bản trong dự án (`.opencode/plugins/`, kèm mọi file import) và viết lại
 * import `src/core/…` thành `.minipower/core/…` — file sinh không sửa tay, `install --check` so từng byte.
 */

import { checkAutoRouting } from "../../../src/core/hooks/lib/auto-routing.js"
import { checkTriageGate } from "../../../src/core/hooks/lib/triage-gate.js"
import { checkTokenGuard } from "../../../src/core/hooks/lib/token-guard.js"
import { checkPrereqGate } from "../../../src/core/hooks/lib/prereq-gate.js"
import { checkProfileGuard } from "../../../src/core/hooks/lib/profile-guard.js"
import { checkDecisionStaleness } from "../../../src/core/hooks/lib/decision-staleness.js"
import { checkWorkflowGate } from "../../../src/core/hooks/lib/workflow-gate.js"
import {
  blockParts,
  filePaths,
  prependText,
  promptText,
  pushContext,
} from "./lib/parts.ts"

type PartLike = {
  type?: string
  text?: string
  synthetic?: boolean
  ignored?: boolean
  filename?: string
  url?: string
}

type MessageOutput = {
  message: unknown
  parts: PartLike[]
  noReply?: boolean
}

const staleCheckedSessions = new Set<string>()

function log(level: "info" | "warn" | "error", service: string, message: string) {
  console.error(`[${level.toUpperCase()}] ${service}: ${message}`)
}

function blockMessage(output: MessageOutput, msg: string): never {
  log("error", "minipower", msg)
  blockParts(output.parts, msg)
  if ("noReply" in output) output.noReply = true
  throw new Error(msg)
}

/**
 * `directory` = thư mục dự án OpenCode truyền cho plugin (context plugin: `{ project, client, $,
 * directory, worktree }`) — gốc dự án cho các hook đọc file theo gốc, không dựa `process.cwd()`.
 * Không có → ném lỗi lúc nạp plugin, không đoán gốc.
 */
export const MinipowerPlugin = async (ctx: { directory?: unknown } = {}) => {
  const directory = ctx.directory
  if (typeof directory !== "string" || !directory) {
    throw new Error(`[minipower] plugin cần context.directory (thư mục dự án) — gặp ${JSON.stringify(directory)}`)
  }
  return {
    "chat.message": async (
      input: { sessionID: string },
      output: MessageOutput,
    ) => {
      const parts = output.parts
      const prompt = promptText(parts)

      // Session-start advisory (message đầu tiên của phiên): decision-log staleness.
      if (!staleCheckedSessions.has(input.sessionID)) {
        staleCheckedSessions.add(input.sessionID)
        try {
          const stale = checkDecisionStaleness(directory)
          if (stale) {
            log("info", "minipower-decision-staleness", "DEC có thể lỗi thời")
            pushContext(parts, stale)
          }
        } catch (e: unknown) {
          log("warn", "minipower-decision-staleness", `advisory lỗi: ${(e as Error).message}`)
        }
      }

      const guard = checkTokenGuard(prompt, filePaths(parts), { root: directory })
      if (guard.action === "block") blockMessage(output, guard.message)
      if (guard.action === "warn") {
        log("warn", "minipower-token-guard", guard.message)
        pushContext(parts, `[Minipower token guard] ${guard.message}`)
      }

      const profile = checkProfileGuard(prompt, filePaths(parts), { root: directory })
      if (profile.action === "block") blockMessage(output, profile.message)
      if (profile.action === "warn") {
        log("warn", "minipower-profile-guard", profile.message)
        pushContext(parts, profile.message)
      }

      // Tiền đề DOC theo intent × mode × module (ADR-020 C2).
      const prereq = checkPrereqGate(prompt, filePaths(parts), { root: directory })
      if (prereq.action === "block") blockMessage(output, prereq.message)
      if (prereq.action === "warn") {
        log("warn", "minipower-prereq-gate", prereq.message)
        pushContext(parts, prereq.message)
      }

      const route = checkAutoRouting(prompt, filePaths(parts), { projectRoot: directory })
      if (route.action === "block") blockMessage(output, route.message)
      if (route.action === "warn") {
        log("warn", "minipower-auto-routing", route.message)
        pushContext(parts, `[Minipower auto-routing] ${route.message}`)
      }
      if (route.action === "enrich") {
        log("info", "minipower-auto-routing", `Da chen Phase: ${route.phase}`)
        prependText(parts, route.prefix)
        pushContext(parts, route.context)
      }

      // Triage-gate (#23): nhắc triage khi có intent nhưng chưa phân tầng.
      const triage = checkTriageGate(prompt, filePaths(parts))
      if (triage.action === "enrich") {
        log("info", "minipower-triage-gate", triage.level)
        pushContext(parts, triage.context)
      }
    },

    // Agent vai chỉ được gọi theo workflow người đã duyệt (workflow-gate) — tương đương Claude PreToolUse `Agent|Task`.
    "tool.execute.before": async (
      input: { tool: string; sessionID: string; callID: string },
      output: { args: Record<string, unknown> },
    ) => {
      if (input.tool !== "task") return
      const subagent = output.args.subagent_type
      if (subagent !== undefined && typeof subagent !== "string") {
        const msg = `[workflow-gate] args.subagent_type không phải chuỗi: ${JSON.stringify(subagent)} — chặn`
        log("error", "minipower-workflow-gate", msg)
        throw new Error(msg)
      }
      const gate = checkWorkflowGate(subagent, directory)
      if (gate.action === "block") {
        log("error", "minipower-workflow-gate", gate.message)
        throw new Error(gate.message)
      }
    },
  }
}
