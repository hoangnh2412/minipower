# Changelog — minipower-plan-project

## 2.0.1 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `plan` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).
- SKILL: `tasks=none` → việc theo dõi bằng `workflows/` (bước + `status`) — bỏ "task file riêng".
- `reference/work-breakdown.md`: cột vai dùng id trong 12 vai (ADR-047 QĐ-3); "Lead" → lead nhánh (không phải vai).

## 2.0.0 · 2026-11-30

- Đổi tên từ `minipower-pm-plan` (ADR-047 QĐ-1 — tên theo loại việc). Ai gọi lá theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi đổi tên -->

## 1.1.0 · 2026-11-21

- `work-breakdown.md`: thêm WB-08. Việc chưa có deadline thực hiện thì ngày trên cha là mốc phản hồi, và có task con `Due thực tế`. Chốt ngày là sản phẩm, không xếp vào hoạt động của WB-01.

## 1.0.1 · 2026-11-14

- `reference/work-breakdown.md`: trỏ thêm file ánh xạ Lark bên cạnh OpenProject.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
