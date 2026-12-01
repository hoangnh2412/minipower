# Changelog — minipower-analyze-cr

## 3.1.3 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 3.1.2 · 2026-11-30

- SKILL bước 4: `docgraph:check` xanh = không ID nào khai trùng, file nào cũng index được — bỏ chữ "ID không trỏ sai" (không máy nào kiểm; ADR-047 đợt 6, dọn trước 6.R).

## 3.1.1 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `analyze` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).
- SKILL: dòng `**Pack:**` → `**Loại việc:**`.

## 3.1.0 · 2026-11-30

- Link `doc-versioning` trỏ chỗ mới `docs-skeleton/_governance/` (ADR-047 đợt 3 — cây dự án theo docgraph).
- CR ghi vào `docs/_shared/changes/CR-NNN.md` (một CR một file, chỉ trỏ ID artifact bị ảnh hưởng theo `docgraph_impact`); bỏ thư mục delta riêng — artifact bị ảnh hưởng sửa tại chỗ, tăng `version`. Sự cố vận hành ở `docs/_shared/incidents/`.

## 3.0.0 · 2026-11-30

- Đổi tên từ `minipower-analyst-cr` (ADR-047 QĐ-1 — tên theo loại việc). Ai gọi lá theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi đổi tên -->
- `description`: «(pm)» → «(plan-cr-track)», «(support)» → «(doc-registry)» — trỏ đúng tên lá mới. Tham chiếu sang lá khác trong thân cũng theo tên mới.
- Bước regression sau merge delta gọi `minipower-review-*` của vai chủ tài liệu (ADR-047 QĐ-6) thay cho lá review trong pack nghề.

## 2.0.0 · 2026-11-30

- Gỡ baseline theo ADR-047 QĐ-11: bỏ luồng «Chốt baseline đầu tiên» (snapshot) và luật «sau baseline → CR bắt buộc»; nay sửa tại chỗ là mặc định, CR chỉ khi người yêu cầu rõ ràng, nợ `doc-debt.md` trả trước khi duyệt bàn giao; nợ cố ý mang qua bàn giao vẫn ghi một DEC (nợ nào, vì sao, ai quyết).

## 1.1.2 · 2026-11-29

- `trace:check` → `docgraph:check` (alias cũ đã gỡ, docgraph thay thế).

## 1.1.1 · 2026-11-24

- Gộp hai luồng chốt baseline (làm nhanh / hệ cũ) thành một — tài liệu xây dần, cuối cùng tổng hợp rồi chốt; bỏ nốt chữ MVP.

## 1.1.0 · 2026-11-24

- Gỡ chiều `project_mode`: mục «Theo chế độ dự án» thành «Khi nào cần CR»; luồng «Chuyển chế độ dự án» thành «Chốt baseline đầu tiên — trả nợ trước» (không còn bước đổi trường profile, không còn luồng hạ mode). Nền thay thế theo chốt #3 §8.2 (S7 / #13).

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
