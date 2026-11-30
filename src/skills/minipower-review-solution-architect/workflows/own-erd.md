# own-erd — ERD

Vai chủ `solution-architect` · artifact: `docs/*/*/sad.md` phần ERD (DOC-11).

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `erd-theo-khung` | Theo khung [DOC-11](../../../core/templates/DOC-11-data-model.md): tên ba tầng (`snake_case` / PascalCase / camelCase) · `id` UUIDv7 · bộ audit tối thiểu, xoá mềm đủ 3 cột hoặc không · datetime UTC+0 không timezone · FK `{bảng_đích}_id` · n-n qua bảng thật có `id` + audit · **mỗi bảng có lý do thiết kế** · **dữ liệu mẫu** đủ bảng, FK trỏ id có thật, synthetic · **query mẫu** trỏ UC / BR / FR (hoặc `TBD`) · thân ERD không chứa ghi chú thảo luận — chưa chốt nằm ở mục *Việc còn mở* | đối chiếu từng bảng với DOC-11 · đếm FR Must không có query mẫu chứng minh = 0 | phải sửa |

Góp ý điển hình: bảng thiếu `created_by` · `permission_ids` dạng mảng · FR Must không có query chứng minh · "H3 — chốt / bảng cũ" lẫn trong bảng cột.

Tiêu chí chung mọi dự án Jarvis (ADR-041); dự án có convention riêng (`docs/_governance/`) thì soát thêm theo file đó, không thay bảng này. Bảo mật của ERD (secret / PII trong sample) do `devsecops` soát.
