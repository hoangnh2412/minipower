/**
 * Minipower — triage-gate @ UserPromptSubmit (#23).
 *
 * Chạy **sau** auto-routing. Khi prompt có intent nhưng chưa được phân tầng
 * (thiếu `Phase:` và `@minipower-router`), chèn context nhắc agent phải triage.
 * ≥ 2 intents hoặc từ nối chuỗi → cảnh báo mạnh: BẮT BUỘC lập kế hoạch.
 *
 * Gate mềm — chèn `additional_context`, không block. BYPASS thoát được.
 *
 * [#70] Số intent khớp **không còn là căn cứ phân tầng**. Đếm từ khoá là đếm bề mặt câu yêu cầu, không
 * đo đặc tính công việc: cùng chữ "sửa bug" mà ca đã rõ nguyên nhân và ca chưa rõ chênh tới 6 điểm trên
 * phiếu chấm. Hook này vì vậy chỉ còn nói **"nhiều việc trong một prompt — nên lập kế hoạch"** và nói
 * thẳng rằng đó là ước lượng, chốt lại sau khi có kế hoạch; tầng thật do phiếu `lib/complexity.js` chấm
 * trên công việc đã xác định (`bin/complexity.js` đọc `workflow.yaml`). Không hook nào chặn trên nó.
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

  // Tín hiệu micro bề mặt → bỏ gate. Ước lượng, không phải verdict tầng (#70) — gate này mềm, bỏ
  // nhầm chỉ mất một dòng nhắc, còn tầng thật vẫn do phiếu `complexity` chấm lúc lập kế hoạch.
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

  // Nhiều intent / từ nối chuỗi = dấu hiệu prompt gom NHIỀU VIỆC, không phải kết luận tầng (#70).
  const manyTasks = intents.length >= 2 || hasChainWords(p)

  if (manyTasks) {
    return {
      action: "enrich",
      context: [
        "[Minipower triage] ⚠ Prompt gom nhiều việc — dấu hiệu PHỨC (nhiều skill / nhiều bước).",
        `Skills match: ${intents.join(", ")}.`,
        "BẮT BUỘC lập kế hoạch (minipower-router → minipower-router-plan) và chờ người duyệt trước khi thực thi.",
        "Không được làm thẳng.",
        "Đây là ƯỚC LƯỢNG từ bề mặt prompt (đếm từ khoá), KHÔNG phải tầng — chốt lại sau khi có kế hoạch,",
        "bằng phiếu chấm complexity trên đặc tính việc: node .minipower/core/hooks/bin/complexity.js <workflow.yaml>.",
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
      "Gợi ý trên là ƯỚC LƯỢNG từ từ khoá trong prompt, chốt lại sau khi có kế hoạch — tầng do phiếu chấm complexity quyết, không do độ dài hay số từ khoá của câu yêu cầu.",
    ].join(" "),
    level: "suggest",
  }
}
