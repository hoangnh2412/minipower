# consume-code — code lệch kiến trúc

Vai tiêu thụ `solution-architect` · artifact: `backend/**` · `frontend/**` · `mobile/**` · `data/**` (viết bởi vai DEV / DA) · check: **lệch kiến trúc**. Không phải boundary H — chiều ngược của H4.

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Giao tiếp giữa component / với hệ thống ngoài đi đúng đường của SAD (đồng bộ / bất đồng bộ, qua API / queue); không đọc ghi thẳng dữ liệu của module khác | đối chiếu diff với DOC-08 § 4.1 · § 4.2 · `code-intel` theo call chain | phải sửa |
| 2 | Thành phần hạ tầng mới (queue, cache, kho dữ liệu, dịch vụ ngoài) có trong SAD hoặc ADR | tìm package / cấu hình hạ tầng mới trong diff ↔ `docs/_shared/adr/` | phải sửa |
| 3 | Component / module trong code khớp component SAD — không tách, gộp, thêm mà SAD chưa cập nhật | so tên module / project với `{MOD}-CMP-NNN` | nên sửa |

Không soát lại ở đây: đặt file / layer (ArchUnit, lint R1–R7 đã gác phần máy) và dùng platform trước — tiêu chí vai chủ của vai DEV. Mô hình dữ liệu trong migration → [consume-ef-migration.md](consume-ef-migration.md).
