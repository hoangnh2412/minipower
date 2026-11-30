# consume-ef-migration — migration EF chạy production an toàn

Vai tiêu thụ `devsecops` · artifact: `backend/**/Migrations/**` (viết bởi `backend-developer`) · check: **chạy production an toàn: khoá, downtime**. Một phần boundary **H6** (build artifact sang DevSecOps) — [handoff](../../../../contracts/handoff.md).

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Thao tác khoá bảng lớn — thêm cột NOT NULL không default, đổi kiểu cột, tạo index không online, thêm FK — có cách chạy không downtime hoặc ghi rõ cần cửa sổ bảo trì | đọc `Up()` · script SQL sinh ra (`dotnet ef migrations script`) | phải sửa |
| 2 | Đổi tên / xoá cột, bảng mà bản app đang chạy còn dùng được tách hai bước (mở rộng trước, thu hẹp sau) để deploy không downtime | đối chiếu cột bị xoá / đổi với code bản đang chạy | phải sửa |
| 3 | `Down()` có thật, hoặc ghi rõ không lùi được kèm cách khôi phục (restore) | đọc `Down()` | phải sửa |
| 4 | Cập nhật dữ liệu lớn không nằm trong một transaction — chia lô | đọc SQL / `migrationBuilder.Sql` | nên sửa |

Không soát lại ở đây: cách job pipeline apply migration → `migration-chạy-production-an-toàn` ([own-pipeline.md](own-pipeline.md)); migration khớp ERD + index — vai tiêu thụ `solution-architect`.
