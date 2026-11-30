# consume-api — API contract đủ cho UI

Vai tiêu thụ `frontend-developer` · artifact: `docs/_shared/api/**` (viết bởi `solution-architect`, DOC-12) · check: **đủ cho UI**. Boundary **H4** — input tối thiểu phía UI: DOC-12 API slice theo module, [handoff](../../../../contracts/handoff.md). Chưa có API → mock theo luật M1 (nhánh tạm), ghi nợ.

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Danh sách có phân trang / lọc / sắp xếp phía server, hình response ghi rõ (`{ items, total }`) | đọc endpoint danh sách của slice | phải sửa |
| 2 | Mỗi màn có endpoint cho dữ liệu cần hiện — không phải ghép nhiều request hay lọc ở client | đối chiếu từng màn với danh mục endpoint DOC-12 § 4 | nên sửa |
| 3 | Response có trường hiển thị (tên, nhãn) — không chỉ id FK buộc UI gọi thêm | đọc schema response | nên sửa |
| 4 | Enum có danh sách giá trị + nghĩa; ràng buộc trường (required, độ dài) khai để form khớp backend | đọc schema request / response | nên sửa |
| 5 | Lỗi có `code` để UI hiện `[code] message`; quyền theo thao tác để ẩn / hiện nút | DOC-12 § 2 · § 3 *Phản hồi lỗi chuẩn* | nên sửa |

Không soát lại ở đây: API đúng khung (DTO, camelCase, UUIDv7, dải `code`) — tiêu chí vai chủ của `solution-architect`.
