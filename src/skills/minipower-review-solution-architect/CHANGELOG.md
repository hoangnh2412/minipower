# Changelog — minipower-review-solution-architect

## 2.0.2 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `review` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).

## 2.0.1 · 2026-11-30

- Đường dẫn convention riêng của dự án và prompt mẫu trỏ theo cây dự án doc-graph (`docs/_governance/`, `docs/{module}/{feature}/sad.md`) — ADR-047 đợt 3; tiêu chí không đổi.

## 2.0.0 · 2026-11-30

- Đổi tên từ `minipower-architecture-review` (ADR-047 QĐ-1 — lá review mang tên vai đầy đủ). Ai gọi lá theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi đổi tên -->
- Tách chiều **Bảo mật thiết kế** sang lá mới [minipower-review-devsecops](../minipower-review-devsecops/SKILL.md) — năm chiều còn bốn (view · ADR · ERD · API); `description` bỏ «kiểm bảo mật thiết kế», thêm «không bảo mật thiết kế».

## 1.1.0 · 2026-11-14

- Chiều **API**: `code` theo format mã lỗi Platform (5 chữ số, dải Platform `9xxxx` / sản phẩm khối 10.000 / `99xxx` bọc HTTP status) thay họ `{MOD}-VAL-` / `-BR-` / `-API-` / `SYS-`. Template DOC-12 *Phản hồi lỗi chuẩn* cập nhật cùng.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
