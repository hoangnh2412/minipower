/**
 * Intent → gợi ý skill (test vàng / khóa). Route lúc làm việc = LLM (ADR-034 QĐ-4).
 *
 * Không đặt trong `hooks/lib` — tầng cứng hook cấm phụ thuộc tầng SOP (chiều ngược được: file này
 * đọc vai từ `hooks/lib/rules.js` để gợi ý agent).
 */

import { ROLES, agentForSkill } from "../hooks/lib/rules.js"

function fold(s) {
  return String(s).normalize("NFC").toLowerCase()
}

/**
 * Khóa dài thắng khóa ngắn. Thứ tự trong mảng keys không quan trọng.
 * Không dùng khóa 1–2 ký tự (dễ khớp oan).
 */
export const INTENT_RULES = [
  { skill: "minipower-router-init", keys: ["khởi tạo dự án", "init project", "init dự án", "khởi tạo project"] },
  { skill: "minipower-router-deliberation", keys: ["có nên làm", "premise check", "nghị luận"] },
  { skill: "minipower-router-readiness", keys: ["đủ tiền đề", "readiness", "soát tiền đề"] },
  { skill: "minipower-router-plan", keys: ["plan trước khi làm", "chia task", "phân chia công việc", "kế hoạch nhiều bước", "nhiều skill", "lập plan"] },
  { skill: "minipower-router-retro", keys: ["làm chưa tốt", "rút kinh nghiệm", "báo lỗi skill", "chỗ này sai rồi"] },
  { skill: "minipower-meeting-note", keys: ["biên bản họp", "ghi biên bản", "meeting note", "meeting minutes", "chốt nội dung họp"] },
  { skill: "minipower-discovery-survey", keys: ["khảo sát", "painpoint", "doc-01", "doc-02", "doc-03"] },
  { skill: "minipower-analyze-srs", keys: ["viết fr", "viết uc", "srs", "acceptance criteria", "doc-06"] },
  { skill: "minipower-review-business-analyst", keys: ["review khảo sát", "soi doc-03", "review srs", "qc ba"] },
  { skill: "minipower-analyze-cr", keys: ["soạn cr", "đổi fr", "change request nội dung"] },
  { skill: "minipower-architecture-solution-lite", keys: ["giải pháp mức bán", "phương án module", "solution lite"] },
  { skill: "minipower-architecture-boundary", keys: ["thuộc module nào", "tạo module mới", "ai sở hữu dữ liệu", "ranh giới module", "integration point"] },
  { skill: "minipower-architecture-sad", keys: ["viết sad", "doc-08", "doc-12", "viết adr", "thiết kế kiến trúc"] },
  { skill: "minipower-review-solution-architect", keys: ["review sad", "soi adr"] },
  { skill: "minipower-architecture-as-built", keys: ["khai quật", "bounded context đang chạy", "tiếp quản hệ cũ"] },
  { skill: "minipower-architecture-tenant-org", keys: ["xếp tenant", "tenant con", "orgstructure", "multi-org", "phân loại tenant"] },
  { skill: "minipower-plan-project", keys: ["lập kế hoạch", "kế hoạch dự án", "wbs", "story point", "doc-14", "doc-15"] },
  { skill: "minipower-plan-cr-track", keys: ["ticket cr", "ghi cr", "board cr"] },
  { skill: "minipower-doc-registry", keys: ["registry", "thiếu doc theo mode"] },
  { skill: "minipower-doc-publish", keys: ["công bố", "publish outline"] },
  { skill: "minipower-test-strategy", keys: ["viết test", "doc-16", "test strategy"] },
  { skill: "minipower-review-quality-control", keys: ["review test", "qc test"] },
  { skill: "minipower-presales-estimation-ulnl", keys: ["ulnl", "ước lượng mh", "mã loại"] },
  { skill: "minipower-presales-quotation", keys: ["báo giá", "quotation", "tờ giá"] },
  { skill: "minipower-ops-metrics", keys: ["grafana", "prometheus", "lấy panel"] },
  { skill: "minipower-ops-deploy", keys: ["runbook deploy", "doc-17", "cutover", "deploy"] },
  { skill: "minipower-ops-incident", keys: ["incident", "postmortem", "sev"] },
  { skill: "minipower-backend-scaffold-dotnet", keys: ["scaffold backend", "solution mới", "dựng api .net"] },
  { skill: "minipower-backend-architecture-dotnet", keys: ["layer ddd", "archunit", "cắt dọc"] },
  { skill: "minipower-backend-convention-dotnet", keys: ["convention", "cách viết c#"] },
  { skill: "minipower-backend-authentication-dotnet", keys: ["jwt", "api key", "cognito", "bearer"] },
  { skill: "minipower-backend-caching-dotnet", keys: ["cache redis", "caching", "thêm cache"] },
  { skill: "minipower-backend-entityframework-dotnet", keys: ["entity framework", "ef core", "dbcontext", "auto migrate", "automigrate", "ensuremigratedb", "connectionstrings:automigrate"] },
  { skill: "minipower-backend-swashbuckle-dotnet", keys: ["swagger", "swashbuckle"] },
  { skill: "minipower-backend-observability-dotnet", keys: ["onboard metric", "healthcheck", "/health", "otel", "otlp", "telemetry"] },
  { skill: "minipower-backend-notification-dotnet", keys: ["smtp", "gửi mail", "mailkit"] },
  { skill: "minipower-backend-blobstoring-dotnet", keys: ["minio", "blob", "upload chứng từ"] },
  { skill: "minipower-backend-realtime-dotnet", keys: ["signalr", "realtime"] },
  { skill: "minipower-review-backend-developer-dotnet", keys: ["review pr", "review diff", "review c#"] },
  { skill: "minipower-frontend-scaffold-react", keys: ["scaffold frontend", "dựng frontend", "cài @platform/core"] },
  { skill: "minipower-frontend-architecture-react", keys: ["feature module", "cây feature", "lint kiến trúc"] },
  { skill: "minipower-frontend-convention-react", keys: ["convention react", "convention typescript", "cách viết react"] },
  { skill: "minipower-frontend-api-react", keys: ["platformhttp", "nối api màn hình", "mock api frontend"] },
  { skill: "minipower-frontend-form-react", keys: ["react-hook-form", "zod schema", "form zod"] },
  { skill: "minipower-frontend-crud-react", keys: ["màn danh sách", "trang danh sách", "màn crud", "màn hình react"] },
  { skill: "minipower-frontend-navigation-react", keys: ["navigatebridge", "menu sidebar", "configure navigate"] },
  { skill: "minipower-frontend-customization-react", keys: ["tuỳ biến page", "tùy biến page", "slot content"] },
  { skill: "minipower-review-frontend-developer-react", keys: ["review react", "review tsx", "review frontend"] },
  { skill: "minipower-toolbox-skill-author", keys: ["viết skill", "soát skill", "skill lá"] },
  { skill: "minipower-docs-outline", keys: ["outline", "wiki"] },
  { skill: "minipower-tasks-openproject", keys: ["openproject", "work package", "wp #"] },
  { skill: "minipower-tasks-lark", keys: ["tasklist", "lark task"] },
  { skill: "minipower-chat-lark", keys: ["tin nhắn lark", "lark im"] },
  { skill: "minipower-vcs-gitlab", keys: ["merge request", "gitlab", "pipeline"] },
  { skill: "minipower-router", keys: ["làm gì tiếp", "chọn skill"] },
]

export function matchIntent(prompt) {
  const { rule } = longest(fold(prompt), INTENT_RULES)
  return rule ? rule.skill : null
}

/** Lá dispatcher — không phải lá làm việc, không tính vào tín hiệu "chạm mấy skill". */
const DISPATCHER = "minipower-router"

/**
 * Mọi skill có ≥ 1 khóa khớp, theo thứ tự INTENT_RULES, không trùng, bỏ dispatcher.
 * Tín hiệu triage (ADR-043 QĐ-8): ≥ 2 phần tử → gợi ý PHỨC. Chỉ gợi ý / test vàng,
 * không hook nào đọc để chặn. Khác `hooks/lib/rules.js#matchIntents` (trả intent
 * prereq từ rules.json) — hai hàm, hai tầng.
 * @param {string} prompt
 * @returns {string[]}
 */
export function matchIntents(prompt) {
  const t = fold(prompt)
  const out = []
  for (const rule of INTENT_RULES) {
    if (rule.skill === DISPATCHER || out.includes(rule.skill)) continue
    if (rule.keys.some((key) => t.includes(fold(key)))) out.push(rule.skill)
  }
  return out
}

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

/** Khoá dài nhất khớp trong một bảng luật → { rule, len }; không khớp → len -1. */
function longest(t, rules) {
  let rule = null
  let len = -1
  for (const r of rules) {
    for (const key of r.keys) {
      const k = fold(key)
      if (k.length > len && t.includes(k)) {
        rule = r
        len = k.length
      }
    }
  }
  return { rule, len }
}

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
