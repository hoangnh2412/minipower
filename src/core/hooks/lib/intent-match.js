/**
 * Minipower — skill intent matching (tách từ core/lib/intent-dispatch.js).
 *
 * Nằm ở hooks/lib để auto-routing và triage-gate import được (hook layer tự chứa;
 * core/lib là SOP layer — hook cấm phụ thuộc SOP, chiều ngược thì được).
 *
 * Data: INTENT_RULES — keyword → skill. Hàm: matchSkillIntents — tất cả skill khớp,
 * matchSkillIntent — skill tốt nhất (khoá dài nhất). hasChainWords — phát hiện
 * từ nối chuỗi (dấu hiệu PHỨC).
 */

import { stripDiacritics } from "./rules.js"

/** @typedef {{skill: string, keys: string[]}} IntentRule */

function fold(s) {
  return String(s).normalize("NFC").toLowerCase()
}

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
 * Khóa dài thắng khóa ngắn. Thứ tự trong mảng keys không quan trọng.
 * Không dùng khóa 1–2 ký tự (dễ khớp oan).
 * @type {IntentRule[]}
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
  { skill: "minipower-architecture-db", keys: ["doc-11", "thiết kế erd", "erd", "data model", "mô hình dữ liệu", "thiết kế bảng", "thiết kế dữ liệu"] },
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
  { skill: "minipower-design-prototype-react", keys: ["prototype", "wireframe", "mockup", "vẽ prototype", "phác giao diện", "bản vẽ giao diện", "thiết kế giao diện"] },
  { skill: "minipower-toolbox-skill-author", keys: ["viết skill", "soát skill", "skill lá"] },
  { skill: "minipower-docs-outline", keys: ["outline", "wiki"] },
  { skill: "minipower-tasks-openproject", keys: ["openproject", "work package", "wp #"] },
  { skill: "minipower-tasks-lark", keys: ["tasklist", "lark task"] },
  { skill: "minipower-chat-lark", keys: ["tin nhắn lark", "lark im"] },
  { skill: "minipower-vcs-gitlab", keys: ["merge request", "gitlab", "pipeline"] },
  { skill: "minipower-router", keys: ["làm gì tiếp", "chọn skill"] },
]

/** Lá dispatcher — không phải lá làm việc, không tính vào tín hiệu "chạm mấy skill". */
const DISPATCHER = "minipower-router"

/**
 * Skill tốt nhất khớp (khoá dài nhất). Trả `null` nếu không khớp.
 * @param {string} prompt
 * @returns {string|null}
 */
export function matchSkillIntent(prompt) {
  const { rule } = longest(fold(prompt), INTENT_RULES)
  return rule ? rule.skill : null
}

/**
 * Mọi skill có ≥ 1 khóa khớp, bỏ dispatcher.
 * Tín hiệu triage: ≥ 2 phần tử → gợi ý PHỨC.
 * @param {string} prompt
 * @returns {string[]}
 */
export function matchSkillIntents(prompt) {
  const t = fold(prompt)
  const out = []
  for (const rule of INTENT_RULES) {
    if (rule.skill === DISPATCHER || out.includes(rule.skill)) continue
    if (rule.keys.some((key) => t.includes(fold(key)))) out.push(rule.skill)
  }
  return out
}

/**
 * Từ nối chuỗi tiếng Việt (đã bỏ dấu) + Anh — dấu hiệu PHỨC (nhiều bước trong một prompt).
 * JS `\b` không hiểu ký tự có dấu → strip diacritics trước khi match.
 */
const CHAIN_WORDS =
  /\b(roi|sau do|va review|xong thi|cuoi cung|tiep theo|truoc khi|sau khi|then|and then|finally|after that)\b/i

/**
 * Prompt có từ nối chuỗi (dấu hiệu PHỨC)?
 * @param {string} prompt
 * @returns {boolean}
 */
export function hasChainWords(prompt) {
  return CHAIN_WORDS.test(stripDiacritics(prompt || "").toLowerCase())
}

// Re-export helpers cho intent-dispatch.js (SOP layer) dùng
export { fold, longest }
