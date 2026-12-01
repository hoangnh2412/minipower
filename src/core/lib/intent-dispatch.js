/**
 * Intent → gợi ý skill (test vàng / khóa). Route lúc làm việc = LLM (ADR-034 QĐ-4).
 *
 * Không đặt trong `hooks/lib` — tầng cứng hook cấm phụ thuộc tầng SOP (chiều ngược được: file này
 * đọc vai từ `hooks/lib/rules.js` để gợi ý agent).
 *
 * Keyword data + matching nằm ở `hooks/lib/intent-match.js` (hook layer tự chứa) — file này
 * re-export và thêm phần SOP (agent suggestion).
 */

import { ROLES, agentForSkill } from "../hooks/lib/rules.js"
import {
  INTENT_RULES,
  matchSkillIntent as matchIntent,
  matchSkillIntents as matchIntents,
  fold,
  longest,
} from "../hooks/lib/intent-match.js"

export { INTENT_RULES, matchIntent, matchIntents }

export function announceLine(skill, task) {
  return `Sẽ chạy \`${skill}\` để xử lý ${String(task).trim()}.`
}

/**
 * Việc của vai mà chưa có lá riêng → khoá trỏ thẳng **vai** (id trong `rules.json → roles`):
 * vai khung chưa có skill (designer, mobile-developer, data-engineer) và việc support (mọi lá của
 * support đều dùng chung với vai khác). Cùng luật khoá dài thắng với INTENT_RULES.
 */
export const AGENT_INTENT_RULES = [
  { role: "designer", keys: ["prototype", "wireframe", "mockup", "thiết kế giao diện"] },
  { role: "mobile-developer", keys: ["app mobile", "ứng dụng di động", "flutter", "react native"] },
  { role: "data-engineer", keys: ["pipeline dữ liệu", "data pipeline", "kho dữ liệu", "data warehouse"] },
  { role: "support", keys: ["ticket khách", "phiếu khách", "trả lời khách", "sự cố từ khách"] },
]

/**
 * Router gợi ý agent (ADR-047 đợt 4): prompt → lá (INTENT_RULES) → agent của lá (`agentForSkill`);
 * khoá của AGENT_INTENT_RULES dài hơn → thẳng vai đó (`skill: null`). Không khớp → null (hỏi người).
 * Chỉ gợi ý / test vàng — route lúc làm việc = LLM.
 * @param {string} prompt
 * @returns {{skill: string|null, agents: string[], label: string}|null}
 */
export function suggestAgent(prompt) {
  const t = fold(prompt)
  const bySkill = longest(t, INTENT_RULES)
  const byRole = longest(t, AGENT_INTENT_RULES)
  if (!bySkill.rule && !byRole.rule) return null
  if (bySkill.len >= byRole.len) return { skill: bySkill.rule.skill, ...agentForSkill(bySkill.rule.skill) }
  const role = ROLES.find((r) => r.id === byRole.rule.role)
  if (!role) throw new Error(`AGENT_INTENT_RULES trỏ vai không có trong rules.json → roles: ${byRole.rule.role}`)
  const label = role.skills.length
    ? `${role.name} — chưa có lá riêng cho việc này, agent làm theo AGENT.md`
    : `${role.name} — chưa có skill — agent khung`
  return { skill: null, agents: [role.id], label }
}
