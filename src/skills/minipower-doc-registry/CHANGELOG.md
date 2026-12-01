# Changelog — minipower-doc-registry

## 2.0.3 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 2.0.2 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `doc` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).
- SKILL: đọc chỉ mục docgraph (`memory/docgraph.db`) thay SQLite `artifact` của `trace.db` (khái niệm đã bỏ — ADR-047 đợt 4).

## 2.0.1 · 2026-11-30

- Link template họp `TPL-meeting-minutes` → `TPL-meeting-note` (ADR-047 đợt 3 — khuôn biên bản họp mới).

## 2.0.0 · 2026-11-30

- Đổi tên từ `minipower-support-registry` (ADR-047 QĐ-1 — tên theo loại việc). Ai gọi lá theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi đổi tên -->

## 1.1.0 · 2026-11-24

- `description` không còn «theo project_mode» — rà DOC chưa điền, thiếu ID, chỗ lưu sai.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
