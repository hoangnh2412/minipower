# consume-code — cấu hình, secret, log trong code

Vai tiêu thụ `devsecops` · artifact: `backend/**` · `frontend/**` · `mobile/**` (viết bởi vai DEV) · check: **cấu hình, secret, log**. Boundary **H6** — input tối thiểu: build artifact + DOC-17 (DevSecOps viết), [handoff](../../../../contracts/handoff.md).

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Giá trị đổi theo môi trường (URL, host, cổng, cờ tính năng) đọc từ cấu hình / biến môi trường, không viết cứng; tên khoá khớp `ops/env/` | tìm URL / host viết cứng trong diff · đối chiếu khoá cấu hình mới với `ops/env/` | phải sửa |
| 2 | Mỗi secret code cần có tên khoá khai ở file mẫu (`appsettings.json` placeholder, `.env.example`) để DevSecOps cấp qua vault / biến CI | liệt kê khoá secret mới trong diff ↔ file mẫu | phải sửa |
| 3 | Log có cấu trúc, có trace / correlation id, mức log chỉnh được theo môi trường, ghi ra nơi hệ thống thu log đọc được | đọc cấu hình logging · chạy thử một request trên staging | nên sửa |
| 4 | Có endpoint health liveness / readiness cho pipeline và giám sát gọi | tìm route health trong diff / cấu hình host | nên sửa |

Không soát lại ở đây: lỗ hổng trong code (injection, quyền, dữ liệu nhạy cảm trên log / span) — tiêu chí vai chủ của vai DEV; secret thật lọt vào repo → `secret-không-trong-repo` ([own-pipeline.md](own-pipeline.md), máy quét trong pipeline).
