# consume-sad — SAD code được không

Vai tiêu thụ `backend-developer` · artifact: `docs/_shared/sad/**` · `docs/*/*/sad.md` (viết bởi `solution-architect`) · check: **code được không**. Boundary **H4** — input tối thiểu: DOC-08 + DOC-11 + DOC-12 API slice theo module, [handoff](../../../../contracts/handoff.md).

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Đủ input H4 cho module: component (DOC-08), ERD (DOC-11), API slice (DOC-12); phần thiếu ghi tên module + DOC | `doc_graph_search` theo module · `doc_graph_chain` FR → CMP → endpoint | phải sửa |
| 2 | ERD đủ để dựng EF model không phải đoán: kiểu + độ dài / độ chính xác, null, khoá, quan hệ, index cần có, tenant / xoá mềm | đọc từng bảng, thử viết `IEntityTypeConfiguration` trong đầu | phải sửa |
| 3 | Mỗi endpoint của slice có request / response, quyền, và mã cho từng lỗi nghiệp vụ trong FR / BR | đếm lỗi nghiệp vụ không có mã = 0 | phải sửa |
| 4 | Component map được vào layer / project của solution Jarvis (Domain · Application · Infrastructure · Host) — không đòi phụ thuộc ngược layer | đối chiếu DOC-08 § 4.3 với cấu trúc solution | nên sửa |
| 5 | Năng lực cần mà Jarvis chưa có được nêu trong SAD, để phần tự viết có căn cứ | đối chiếu yêu cầu với lá `minipower-backend-*` | ghi chú |

Không soát lại ở đây: ERD / API đúng khung (UUIDv7, audit, camelCase, dải `code`) — tiêu chí vai chủ của `solution-architect`.
