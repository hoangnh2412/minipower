# Changelog — minipower-router-deliberation

## 1.1.3 · 2026-12-23

- Folder workflow mở cho phiên deliberation đặt tên `WF-yyyyMMddHHmm-slug` — timestamp UTC lúc tạo, không còn đánh số tuần tự (#37).

## 1.1.2 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 1.1.1 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `router` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).
- SKILL: dòng `**Pack:**` → `**Loại việc:**`.

## 1.1.0 · 2026-11-30

- Kết quả ghi vào `workflows/WF-yyyyMMddHHmm-slug/00-deliberation.md` thay cho thư mục nháp theo ngày (ADR-047 đợt 3 — cây dự án theo docgraph). Verdict STOP → `workflow.yaml` của workflow đó `status: stopped` + `stop_reason`, giữ bản ghi. Assumption / decision vẫn ghi `memory/decision-log.md` / `memory/open-questions.md`.

## 1.0.5 · 2026-11-30

- Tham chiếu tới các lá vừa đổi tên / gộp / tách (ADR-047 QĐ-1, đợt 2) đổi sang tên mới; nội dung không đổi.

## 1.0.4 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.0.3 · 2026-11-30

- Gỡ baseline theo ADR-047 QĐ-11: bỏ «đụng baseline» khỏi danh sách việc Full nên chạy Premise Check; câu hỏi 4 «Do-nothing baseline» đổi tên thành «Phương án không làm gì» (cùng nghĩa).

## 1.0.2 · 2026-11-24

- Bỏ bảng rút gọn Premise Check theo tình huống dự án — một bộ câu hỏi cho mọi dự án, rút gọn là quyết định của người lúc giao việc.

## 1.0.1 · 2026-11-24

- Bảng rút gọn Premise Check đổi từ «theo chế độ dự án» sang «theo tình huống» người nêu — không còn đọc `project_mode` <!-- nhắc tên cũ có chủ đích: ghi lịch sử -->.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
