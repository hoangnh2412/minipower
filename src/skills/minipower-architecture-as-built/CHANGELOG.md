# Changelog — minipower-architecture-as-built

## 1.2.0 · 2026-12-01

- Tầng tra cứu thêm docgraph bên cạnh codegraph: đã cài thì ưu tiên tra qua tool; chưa cài thì tự đọc code và tài liệu bằng `Read` / `Grep`, không dừng, không bắt cài.

## 1.1.1 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 1.1.0 · 2026-11-30

- `description` rút gọn (ADR-047 đợt 6 — ngân sách mô tả A17): bỏ chi tiết cách trace (6 tầng / 5 câu hỏi, 4 nhãn bằng chứng, CodeGraph tuỳ chọn — đã có ở thân lá); từ kích hoạt giữ nguyên.

## 1.0.7 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `architecture` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).
- SKILL: dòng `**Pack:**` → `**Loại việc:**`.

## 1.0.6 · 2026-11-30

- Chỗ đứng của sự cố vận hành trỏ theo cây dự án docgraph: `docs/_shared/incidents/` (ADR-047 đợt 3); nội dung không đổi.

## 1.0.5 · 2026-11-30

- Tham chiếu tới các lá vừa đổi tên / gộp / tách (ADR-047 QĐ-1, đợt 2) đổi sang tên mới; nội dung không đổi.

## 1.0.4 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.0.3 · 2026-11-29

- `trace:check` → `docgraph:check` (alias cũ đã gỡ, docgraph thay thế).

## 1.0.2 · 2026-11-24

- `description`: từ kích hoạt «maintain» thành «tiếp quản» — không còn chữ của chế độ dự án đã gỡ.

## 1.0.1 · 2026-11-24

- Thay «chế độ maintain» bằng «tiếp quản hệ đang chạy»; bỏ link tới mục chế độ dự án đã gỡ của router.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
