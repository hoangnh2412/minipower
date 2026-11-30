# consume-ef-migration — migration EF khớp ERD + chiến lược index

Vai tiêu thụ `solution-architect` · artifact: `backend/**/Migrations/**` (viết bởi `backend-developer`) · check: **khớp ERD + chiến lược index**. Không phải boundary H.

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Bảng / cột / kiểu / null / FK trong migration khớp ERD (DOC-11) của feature — lệch thì sửa ERD trước hoặc sửa migration | đối chiếu `Up()` với `docs/*/*/sad.md` phần ERD | phải sửa |
| 2 | Index trong migration khớp chiến lược index — không thiếu cho truy vấn nóng, không thừa ngoài chiến lược | đối chiếu `docs/_shared/db/physical-design.md` · `query-tuning.md` | nên sửa |
| 3 | Migration không tự đặt partition / đổi chiến lược ngoài `partition-sharding.md` | tìm SQL thô partition trong migration | phải sửa |

Không soát lại ở đây: khoá bảng, downtime khi chạy production — tiêu chí vai tiêu thụ của `devsecops`.
