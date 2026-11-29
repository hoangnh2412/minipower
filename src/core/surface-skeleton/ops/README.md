# Ops

Code và cấu hình vận hành. Vai ghi: `devsecops`. Tài liệu vận hành (hướng dẫn triển khai, runbook, báo cáo sự cố) nằm ở `docs/_shared/` — không ở đây.

```text
ops/
├── ci/            khuôn pipeline + script chạy trong CI (.gitlab-ci.yml ở gốc repo gọi vào đây)
├── infra/         hạ tầng dạng code, chia theo môi trường
├── deploy/        manifest triển khai: Docker Compose, Helm chart, Kubernetes
├── env/           cấu hình KHÔNG bí mật theo môi trường
├── monitoring/    dashboard, luật cảnh báo, cấu hình thu log
├── security/      cấu hình quét bảo mật, chính sách, danh mục hardening
├── backup/        backup toàn hệ thống + kịch bản thử restore
├── db/            CSDL — thực thi chiến lược dữ liệu của SA
└── scripts/       tiện ích vận hành chạy tay
```

Secret (chuỗi kết nối, tài khoản, mật khẩu) không vào repo — quản lý qua vault / biến môi trường. Mọi thay đổi production có đường lùi và có người duyệt.
