---
wrk: WRK-002
title: Bắt buộc impact/planning/workflow cho việc nhiều bước
github: 23
created: 2026-11-30
---

# Bắt buộc impact/planning/workflow cho việc nhiều bước

GitHub: #23

## Bối cảnh

Khi người dùng gõ yêu cầu nhiều bước (ví dụ: "thiết kế rồi review rồi triển khai"), LLM có thể nhảy thẳng vào thực thi mà không qua triage/plan. auto-routing chỉ bắt DOC-NN và file path, chưa phát hiện intent hay dấu hiệu phức.

## Mục tiêu

LLM **luôn** nhận tín hiệu triage khi prompt có dấu hiệu công việc phức (≥2 skill, từ nối chuỗi), tăng xác suất tuân thủ quy trình plan → duyệt → thực thi.

## Quyết định

| # | Quyết định | Lý do |
|---|---|---|
| 1 | Gộp H1 (tăng auto-routing) + H3 (context injection) thay vì H2 (gate cứng) | H2 cần heuristic phân tầng bằng máy đáng tin. Chưa có → hoãn |
| 2 | Tách triage-gate thành hook riêng, không nhồi vào auto-routing | Hai mục đích: auto-routing = map DOC→phase, triage-gate = ép triage |
| 3 | Gate mềm (context injection), không chặn | Triết lý "mềm bằng lời" (QĐ-11), BYPASS vẫn thoát |

## Phạm vi

- **Làm:** mở rộng auto-routing, thêm hook triage-gate, cập nhật fragment cài đặt, test, cập nhật SKILL.md router
- **Không làm:** H2 execution-gate cứng (issue riêng), sửa intent-dispatch.js (issue riêng), OpenCode plugin adapter (issue riêng)

## Trạng thái

✅ **Hoàn thành** — thi hành qua commit `5b5043c` (2026-11-30).

Bằng chứng:
- `src/core/hooks/lib/triage-gate.js` + `bin/triage-gate.js` + `test/triage-gate.test.js` tồn tại
- `auto-routing.js` phát hiện intent qua `matchSkillIntents` + `hasChainWords` (`intent-match.js`)
- `cli/claude/settings.fragment.json` + `cli/cursor/hooks/hooks.fragment.json` có `triage-gate.js`
- `minipower-router` bump 1.4.3 → 1.5.0, CHANGELOG ghi rõ
- `npm test`: 737 pass / 5 fail (5 fail pre-existing, không phải regression) · `gen:check` xanh · `link:check` 0 MỚI

## Tham chiếu

- Plan: [plan.md](plan.md)
- Commit: `5b5043c` — feat(hooks): enforce triage/planning for multi-step work (#23)
