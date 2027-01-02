# Changelog — minipower-router

## 1.7.0 · 2026-12-31

- **§Phân tầng: thay phép thử bằng lời bằng PHIẾU CHẤM (#70).** Câu *"việc này có đổi nội dung/quyết định, hay ảnh hưởng DOC khác không?"* không đếm được và gộp ba thứ độc lập làm một (*động đến bao nhiêu chỗ* ≠ *làm sai thì hỏng theo bao nhiêu* ≠ *đề bài có rõ không*). Nay là bốn câu có số — `decisions` · `blast` · `novelty` · `clarity` — điểm duyệt 0–10, mốc `≤2 micro · 3–6 light · ≥7 full`, kèm bảng **sàn** (chỉ nâng, không cộng điểm). Mọi con số là SSOT ở `rules.json → complexity`, skill không chép lại.
- Nói rõ **số intent khớp và độ dài prompt KHÔNG còn là căn cứ phân tầng**: chúng phân loại câu yêu cầu, không phân loại công việc. Hook `auto-routing` / `triage-gate` hạ xuống **ước lượng, chốt lại sau khi có kế hoạch**.
- Thêm lệnh chấm `bin/complexity.js <workflow.yaml>` (vector từng bước + tổng) và **ghi thẳng hai chỗ phiếu chưa được kiểm**: bộ mốc hiệu chỉnh trên 24 ca cấp *issue*, 0 ca micro; chấm từng *bước* cho vector thấp hơn chấm cả bó (lệnh tự cảnh báo lệch đơn vị).

## 1.6.0 · 2026-12-03

- **Tín hiệu thực thi ngắn (#27):** §Triage thêm luật — prompt ngắn xác nhận thực thi ("ok", "làm đi", "bắt đầu"…) cho context PHỨC mà session chưa có workflow → hỏi tạo workflow. Hook `triage-gate` nhận diện exec-confirmation, enrich level `suggest`.

## 1.5.1 · 2026-12-01

- Bảng *Lá → agent* (vùng generated `router-agents`) sinh lại (ADR-048): dòng `minipower-agent-designer` đổi từ "chưa có skill — agent khung" sang skill thật `minipower-design-prototype-react`. Luật không đổi.

## 1.5.0 · 2026-11-30

- **Tăng tín hiệu triage (#23):** auto-routing nay bắt cả keyword intent (từ `intent-match.js`) khi prompt không nhắc DOC/file. ≥ 2 skills hoặc từ nối chuỗi → chèn tín hiệu PHỨC + nhắc `minipower-router-plan`. Thêm hook `triage-gate` (UserPromptSubmit, sau auto-routing): chèn context nhắc triage khi có intent nhưng chưa phân tầng; ≥ 2 intents / từ nối chuỗi → BẮT BUỘC lập kế hoạch. Gate mềm. `BYPASS` thoát.
- Tách keyword data + matching ra `hooks/lib/intent-match.js` (hook layer tự chứa); `intent-dispatch.js` re-export. Export `isMicroTask` từ `token-guard.js`.

## 1.4.3 · 2026-11-30

- Bảng *Lá → agent* (vùng generated `router-agents`) sinh lại: dòng `solution-architect` thêm lá mới `minipower-architecture-boundary` (ranh giới module, trace TOGAF 4 tầng). Luật không đổi.

## 1.4.2 · 2026-11-30

- Bảng *Lá → agent* (vùng generated `router-agents`) sinh lại (ADR-047 đợt 6): dòng agent chính thêm `minipower-meeting-note*` — lá dùng chung mới trong `rules.json → agent_shared_prefixes`; lá kênh chuyển sang `roles[].skills_optional` vẫn tính là lá của vai, bảng không đổi. Luật không đổi.
- Câu chữ (ADR-047 đợt 6, dọn trước 6.R): mục *Lá → agent* — agent sở hữu lá suy từ skill của vai + skill tuỳ chọn khớp provider (`roles[].skills_optional`) + dùng chung `minipower-router*`, `minipower-meeting-note` (thay "`roles[].skills`"); bảng gợi ý lá: "test strategy TEST autotest" → "test strategy, test case TC, autotest" (bỏ id `TEST`).

## 1.4.1 · 2026-11-30

- Phân tầng (ADR-047 QĐ-6, đợt 5): dòng review ghi rõ mức của `review:plan` — light → vai chủ (`--level light`), full → vai chủ + vai tiêu thụ (`--level full`); dòng verdict gate đổi PASS → kết luận đạt (từ ngữ review mới). Luật không đổi.

## 1.4.0 · 2026-11-30

- Gợi ý **agent** sau khi chọn lá (ADR-047 đợt 4, task 4.5): mục mới *Lá → agent* — bảng lá → agent sinh từ `rules.json → roles[].skills` (vùng generated `router-agents`, `npm run gen`), luật lá một vai / nhiều vai / dùng chung (agent chính) / vai chưa có skill (agent khung). `rules.js → agentForSkill`.
- Gọi agent vai làm subagent chỉ trong workflow đã duyệt — hook `workflow-gate` chặn lần gọi ngoài workflow; việc ĐƠN không mở workflow thì agent chính làm như cũ.
- Lời "không agent bàn giao agent" → "agent vai không gọi agent khác; chuyển bước qua agent chính theo workflow đã duyệt" (description + Cách chọn lá + Gọi chung). `description` bỏ chữ "pack", thêm "chọn agent".
- Bảng gợi ý loại việc: bỏ "prototype" khỏi dòng `minipower-analyze-*` — prototype thuộc vai designer (agent khung).

## 1.3.0 · 2026-11-30

- Bảng gợi ý theo loại việc (ADR-047 QĐ-1, đợt 2): cột phải đổi từ thư mục pack cũ sang tiền tố lá (`minipower-analyze-*`, `minipower-plan-*`, `minipower-doc-*`, `minipower-test-*`…); thêm dòng review → `minipower-review-*` của vai chủ artifact (QĐ-6). Dấu hiệu PHỨC (a) đếm theo loại việc.
- Phân tầng: dòng review là `minipower-review-*` theo vai.
- Mục Cursor — hooks: hook gọi `node .minipower/core/hooks/bin/*.js`, `.minipower/core` là link tới `src/core/`; bỏ hướng dẫn symlink cả thư mục router cũ vào `.cursor/skills/minipower-router`.

## 1.2.1 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.2.0 · 2026-11-30

- Gỡ baseline theo ADR-047 QĐ-11: phân tầng bỏ điều kiện «đụng baseline → Full» và ràng buộc cứng `baseline-guard`.

## 1.1.1 · 2026-11-24

- Bảng gợi ý pack: «maintain legacy» thành «tiếp quản hệ cũ».

## 1.1.0 · 2026-11-24

- Gỡ mục «Chế độ dự án» (bảng sinh từ `project_modes` + bảng chế độ × tầng) — không còn chế độ dự án; mức gate là số khai `rules.json → gate_levels`. Keyword route `project_mode` bỏ khỏi dòng init.

## 1.0.1 · 2026-11-07

- Thêm dòng gợi ý pack cho `minipower-router-retro` (ADR-044).

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
