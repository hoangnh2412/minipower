# minipower-architecture-db

Thiết kế mô hình dữ liệu (ERD) theo khung DOC-11 — 10 quy ước bảng, dữ liệu mẫu, query mẫu trỏ FR. Agent đọc [SKILL.md](./SKILL.md).

## Khi nào dùng

- Bước workflow `design-db` — thiết kế ERD cho feature / module.
- Cần ERD mới hoặc mở rộng ERD hiện có.
- Review yêu cầu sửa ERD (bảng thiếu audit, thiếu query mẫu…).

**Không dùng cho:**
- SAD / ADR / API / Integration → [minipower-architecture-sad](../minipower-architecture-sad/README.md)
- Partition, sharding → `minipower-architecture-db-scale` (chưa có)
- Migration EF, script DB → DEV backend / DevSecOps

## Cách gọi

```text
Thiết kế ERD cho feature duyệt hồ sơ của module HSO, từ FR Must đã có.
```

Hoặc mô tả việc bằng lời — skill tự kích hoạt qua `description`.

## Quy tắc (tóm tắt)

- Mọi bảng theo 10 quy ước DOC-11 (tên ba tầng, UUIDv7, audit, FK, lý do thiết kế…)
- Dữ liệu mẫu synthetic, FK trỏ id có thật trong bộ mẫu
- FR Must phải có query mẫu chứng minh; chưa có → §8 Việc còn mở
- Thân ERD không chứa thảo luận

## Liên quan

- [minipower-architecture-sad](../minipower-architecture-sad/README.md) — SAD / ADR / API / Integration (DOC-08/09/10/12)
- [minipower-review-solution-architect](../minipower-review-solution-architect/README.md) — review ERD theo [own-erd](../minipower-review-solution-architect/workflows/own-erd.md)
- Template: [DOC-11](../../core/templates/DOC-11-data-model.md)
- Bảng skill: [README agent SA](../../agents/minipower-agent-solution-architect/README.md)
