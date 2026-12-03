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

// Tín hiệu xác nhận thực thi ngắn (#27).
// Diacritics đã strip, lowercase. Chỉ khớp prompt ngắn ≤ 5 từ.
const EXEC_CONFIRM =
  /^(ok|oke|okay|yes|yep|yeah|vang|duoc( roi)?|dong y|lam( di| thoi| luon| theo| ngay)?|bat dau|tien hanh|thuc (hien|thi)|chay( di| thoi)?|chien|go|let'?s?\s*go)[.!,;?]*$/

/** @param {string} norm — stripDiacritics + lowercase */
export function isExecConfirmation(norm) {
  const trimmed = norm.trim()
  const words = trimmed.split(/\s+/).filter(Boolean).length
  if (words === 0 || words > 5) return false
  return EXEC_CONFIRM.test(trimmed)
}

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

  // Prompt xác nhận thực thi ngắn + không có intent rõ → nhắc kiểm workflow (#27)
  if (intents.length === 0 && isExecConfirmation(norm)) {
    return {
      action: "enrich",
      context: [
        "[Minipower triage] Prompt ngắn xác nhận thực thi.",
        "Nếu việc trước đó là PHỨC (≥ 2 vai / ≥ 3 artifact) và session chưa có workflow → tạo workflow trước khi thực thi.",
      ].join(" "),
      level: "suggest",
    }
  }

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
