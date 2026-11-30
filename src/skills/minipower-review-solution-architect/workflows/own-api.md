# own-api — hợp đồng API

Vai chủ `solution-architect` · artifact: `docs/_shared/api/**` · `docs/*/*/sad.md` phần API (DOC-12).

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `api-contract-theo-khung` | DTO ở ranh giới, không entity · một action một use case · JSON camelCase · `id` / FK là UUIDv7 · datetime UTC+0 · lỗi chỉ `code` + `message`, `code` 5 chữ số đúng dải (Platform `9xxxx` · sản phẩm khối 10.000 / module · `99xxx` bọc HTTP status), không trùng · tenant từ phiên, không từ body · endpoint trace FR | đối chiếu từng endpoint với DOC-12 § 3 · `doc_graph_chain` FR → endpoint | phải sửa |

Góp ý điển hình: trả entity · `snake_case` trên dây · body lỗi không `code` · `tenantId` trong request đã authenticated.

Tiêu chí chung mọi dự án Jarvis (ADR-041); dự án có convention riêng (`docs/_governance/`) thì soát thêm theo file đó, không thay bảng này.
