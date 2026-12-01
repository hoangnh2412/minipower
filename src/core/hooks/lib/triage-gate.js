/**
 * Minipower — triage-gate @ UserPromptSubmit (#23).
 *
 * Chạy **sau** auto-routing. Khi prompt có intent nhưng chưa được phân tầng
 * (thiếu `Phase:` và `@minipower-router`), chèn context nhắc agent phải triage.
 * ≥ 2 intents hoặc từ nối chuỗi → cảnh báo mạnh: BẮT BUỘC lập kế hoạch.
 *
 * Gate mềm — chèn `additional_context`, không block. BYPASS thoát được.
 *
 * @typedef {{action:"allow"}
 *          |{action:"enrich", context:string, level:"suggest"|"require"}} TriageResult
 */

import { shouldBypass } from "./bypass.js"
import { matchSkillIntents, hasChainWords } from "./intent-match.js"
import { isMicroTask } from "./token-guard.js"
import { stripDiacritics } from "./rules.js"

const HAS_PHASE = /Phase:\s*(discovery|requirements|architecture|planning|delivery|change-control|intent)/i
const HAS_ROUTER = /@minipower-router\b|\/minipower-router\b/

/**
 * @param {string|null|undefined} prompt
 * @param {string[]|null|undefined} _filePaths unused, giữ chữ ký đồng nhất với auto-routing
 * @returns {TriageResult}
 */
export function checkTriageGate(prompt, _filePaths) {
  const p = prompt || ""
  if (!p.trim()) return { action: "allow" }
  if (shouldBypass(p)) return { action: "allow" }
  if (HAS_PHASE.test(p) || HAS_ROUTER.test(p)) return { action: "allow" }

  // Micro → bỏ gate (micro không cần triage)
  const norm = stripDiacritics(p).toLowerCase()
  if (isMicroTask(norm)) return { action: "allow" }

  const intents = matchSkillIntents(p)
  if (intents.length === 0) return { action: "allow" }

  const complex = intents.length >= 2 || hasChainWords(p)

  if (complex) {
    return {
      action: "enrich",
      context: [
        "[Minipower triage] ⚠ Dấu hiệu PHỨC (nhiều skill / nhiều bước).",
        `Skills match: ${intents.join(", ")}.`,
        "BẮT BUỘC lập kế hoạch (minipower-router → minipower-router-plan) và chờ người duyệt trước khi thực thi.",
        "Không được làm thẳng.",
      ].join(" "),
      level: "require",
    }
  }

  return {
    action: "enrich",
    context: [
      "[Minipower triage] Chưa phân tầng.",
      `Skill gợi ý: ${intents.join(", ")}.`,
      "Chạy minipower-router (triage ĐƠN/PHỨC, phân tầng micro/light/full) trước khi thực thi.",
    ].join(" "),
    level: "suggest",
  }
}
