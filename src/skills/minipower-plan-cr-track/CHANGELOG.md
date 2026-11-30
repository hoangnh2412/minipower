# Changelog — minipower-plan-cr-track

## 2.0.1 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `plan` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).
- SKILL: đọc lá kênh khi dự án khai `tasks_provider` khác `none` — thay "PACK khai mcp" (manifest pack đã bỏ).

## 2.0.0 · 2026-11-30

- Đổi tên từ `minipower-pm-cr-track` (ADR-047 QĐ-1 — tên theo loại việc). Ai gọi lá theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi đổi tên -->
- `description`: «= analyst» → «= analyze-cr» — trỏ đúng tên lá mới.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
