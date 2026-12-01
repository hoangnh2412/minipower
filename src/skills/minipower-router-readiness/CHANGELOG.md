# Changelog — minipower-router-readiness

## 1.0.7 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 1.0.6 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `router` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).
- SKILL: dòng `**Pack:**` → `**Loại việc:**`.

## 1.0.5 · 2026-11-30

- Nhận diện module qua đường dẫn `docs/{module}/` của cây dự án docgraph (ADR-047 đợt 3); luật không đổi.

## 1.0.4 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.0.3 · 2026-11-30

- Gỡ baseline theo ADR-047 QĐ-11: nợ tài liệu trả trước khi duyệt bước bàn giao (thay «trước khi chốt baseline»).

## 1.0.2 · 2026-11-24

- Câu chữ: tài liệu xây dần theo tiến trình, thiếu thì ghi nợ.

## 1.0.1 · 2026-11-24

- Gỡ bảng «Theo chế độ dự án»: một bộ tiền đề cho mọi dự án, mức hook theo `rules.json → gate_levels.prereq`.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
