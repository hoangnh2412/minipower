# own-security-design — bảo mật thiết kế

Vai chủ của tiêu chí: `devsecops` (`review_owns`) · artifact: `docs/_shared/sad/**` · `docs/*/*/sad.md` phần ERD / API · `docs/_shared/api/**` (DOC-08 · DOC-11 · DOC-12 — do `solution-architect` viết). Soát **tài liệu** thiết kế; code → [consume-code.md](consume-code.md).

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `bảo-mật-thiết-kế` | Client là vùng không tin cậy — rule nhạy cảm enforce ở API / worker · tenant tách logic, không "client chọn tenant" · một danh tính một nguồn (phiên Jarvis) · lỗi an toàn: không stack, không cấu trúc nội bộ, không dữ liệu người khác · kênh ra / vào có TLS, xác thực đối tác, timeout · ERD / API spec không chứa secret hay PII thật trong sample | đối chiếu DOC-08 § 5 · DOC-12 § 2 · § 3 *Bảo mật hợp đồng HTTP* · dữ liệu mẫu DOC-11 | phải sửa |

Góp ý điển hình: quyền chỉ ở UI · sample row MST thật · webhook không xác minh chữ ký.

Tiêu chí chung mọi dự án Jarvis (ADR-041); dự án có convention riêng (`docs/_governance/`) thì soát thêm theo file đó, không thay bảng này. View · ADR · ERD · API theo khung → `minipower-review-solution-architect`.
