# own-pipeline — pipeline CI/CD

Vai chủ `devsecops` · artifact: `.gitlab-ci.yml` · `ops/ci/**` · cấu hình theo môi trường `ops/env/**` · `ops/deploy/**` · `ops/infra/**`.

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `pipeline-có-cổng-test` | Build + test (unit, integration, bộ test QC giao) chạy trước stage deploy; test đỏ thì không deploy; không `allow_failure: true` / `when: manual` né cổng test; stage production có người duyệt (protected environment / manual approval) | đọc `stages` · `needs` · `rules` của `.gitlab-ci.yml` · chạy pipeline với một test đỏ cố ý → deploy không chạy | phải sửa |
| `secret-không-trong-repo` | Pipeline có bước quét secret trên toàn repo; `.gitlab-ci.yml` và `ops/**` chỉ tham chiếu biến CI / vault (masked, protected), không giá trị thật | chạy bước quét secret (gitleaks hoặc tương đương) · tìm chuỗi khoá / mật khẩu trong `ops/env/**` | phải sửa |
| `migration-chạy-production-an-toàn` | Job apply migration EF: chạy bằng script idempotent / bundle, không tự migrate lúc app khởi động trên production; có điểm khôi phục (backup) trước khi apply; migration khoá bảng lớn chạy trong cửa sổ bảo trì; production có người duyệt; có đường lùi (script lùi hoặc restore) | đọc job migrate · chạy lên + lùi trên DB staging | phải sửa |

Góp ý điển hình: job test `allow_failure: true` · `DB_PASSWORD` giá trị thật trong `ops/env/prod/` · production gọi `Database.Migrate()` lúc khởi động.

Nội dung migration (khoá, downtime) do DEV viết → [consume-ef-migration.md](consume-ef-migration.md).
