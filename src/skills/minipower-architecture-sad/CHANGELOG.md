# Changelog — minipower-architecture-sad

## 1.1.2 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 1.1.1 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `architecture` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).

## 1.1.0 · 2026-11-30

- Chỗ ghi kết quả theo cây dự án docgraph (ADR-047 đợt 3): `docs/_shared/sad/` · `adr/` · `integration/` · `db/` · `api/` (mỗi mục một file theo `_index.md`, mỗi ADR một file); phần của một feature → `docs/{module}/{feature}/sad.md`.

## 1.0.2 · 2026-11-30

- Tham chiếu tới các lá vừa đổi tên / gộp / tách (ADR-047 QĐ-1, đợt 2) đổi sang tên mới; nội dung không đổi.

## 1.0.1 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
