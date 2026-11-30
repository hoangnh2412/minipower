# Changelog — minipower-analyze-srs

## 2.1.2 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 2.1.1 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `analyze` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).

## 2.1.0 · 2026-11-30

- Chỗ ghi kết quả theo cây dự án docgraph (ADR-047 đợt 3): `docs/{module}/{feature}/` — `br` · `uc` · `fr` · `ac` · `nfr` (khuôn `_template/feature/`); NFR xuyên hệ thống ở `docs/_shared/nfr/`; prototype ở `design/{module}/`. Exit kiểm trace bằng `docgraph_coverage` thay cho bảng trace viết tay.

## 2.0.0 · 2026-11-30

- Đổi tên từ `minipower-analyst-srs` (ADR-047 QĐ-1 — tên theo loại việc). Ai gọi lá theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi đổi tên -->

## 1.0.2 · 2026-11-30

- Gỡ baseline theo ADR-047 QĐ-11: Exit «FR baseline» → «FR đã duyệt».

## 1.0.1 · 2026-11-24

- Câu về `prereq-gate` không còn nói «ở standard nó chặn» — mức theo `rules.json → gate_levels.prereq`.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
