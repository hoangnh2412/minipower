# db

Thực thi chiến lược dữ liệu của SA (`docs/_shared/db/`) — DevSecOps không tự đổi chiến lược. Schema đi theo code (bảng, cột, index trong EF model) ở `backend/**/Migrations/`, không ở đây.

```text
db/
├── config/    tham số DB theo môi trường (pool, giới hạn kết nối, lịch backup) — không chứa secret
├── scripts/   script vận hành ngoài EF, mỗi script có cặp .rollback.sql
├── jobs/      job retention / rotate / bảo trì partition — header trỏ mục chiến lược của SA
├── grants/    phân quyền tài khoản DB theo vai trò
└── health/    truy vấn kiểm tra sức khoẻ, dung lượng, khoá treo
```
