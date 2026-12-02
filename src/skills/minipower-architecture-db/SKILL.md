---
name: minipower-architecture-db
description: Thiết kế ERD theo DOC-11 — tên ba tầng, UUIDv7, audit, dữ liệu mẫu, query mẫu trỏ FR. Dùng khi ERD, data model, thiết kế bảng, mô hình dữ liệu, database design, bước design-db.
metadata:
  workflow: github
  version: 1.0.0
---

# minipower-architecture-db

Thiết kế mô hình dữ liệu (ERD) theo khung DOC-11 cho dự án sau ký. Partition, sharding → lá `minipower-architecture-db-scale` (chưa có).

**Tiên quyết:** DOC-06 (scope) + module boundary chốt ([minipower-architecture-boundary](../minipower-architecture-boundary/SKILL.md)). Thiếu → hỏi trọn gói một lượt.

**Template:** [DOC-11](../../core/templates/DOC-11-data-model.md) · **Folder:** `docs/_shared/db/` (ERD lõi) · `docs/{module}/{feature}/sad.md` (ERD feature — chỉ bảng module sở hữu, không lặp khung §1.2).

## 10 quy ước DOC-11 (bất biến)

| # | Quy ước |
|---|---------|
| 1 | Tên ba tầng: DB `snake_case` · Code PascalCase · JSON camelCase |
| 2 | `id` UUIDv7 mọi bảng — kể cả trung gian và settings |
| 3 | Audit tối thiểu: `created_at` · `created_by` · `updated_at` · `updated_by`; xoá mềm đủ 3 cột hoặc không |
| 4 | datetime UTC+0 không timezone; múi giờ nghiệp vụ → cột riêng (IANA) |
| 5 | FK `{tên_bảng_đích}_id` → `{tên_bảng_đích}.id`, uuid |
| 6 | n-n qua bảng trung gian thật có `id` + audit + cặp FK unique |
| 7 | Mỗi bảng có lý do thiết kế — gắn UC / BR / FR / ADR; chưa có → `TBD` |
| 8 | Dữ liệu mẫu đủ bảng, FK trỏ id có thật, synthetic |
| 9 | Query mẫu trỏ UC / BR / FR — FR Must chưa có query → §8 Việc còn mở |
| 10 | Thân ERD không chứa thảo luận — chưa chốt nằm §8 |

Dự án có convention riêng (`docs/_governance/`) → áp thêm, không thay bảng này.

## Workflow

| Bước | Làm gì |
|---|---|
| 1 | Đọc FR Must + NFR + module boundary (tiên quyết) |
| 2 | ERD cấp cao (§2) — entity + FK chính, trace entity → UC / FR |
| 3 | Mô hình logic (§3.1) — từng bảng: cột, PK/FK, lý do thiết kế, index, dữ liệu mẫu |
| 4 | Query mẫu (§3.2) — mỗi query trỏ UC / BR / FR; FR Must chưa có query → ghi §8 |
| 5 | Master data (§4) + Từ điển dữ liệu (§5) + Retention (§6) |
| 6 | Truy vết (§9) — FR ↔ bảng; `docgraph_check` 0 FAIL |

## Anti-patterns

- ERD không có dữ liệu mẫu / query mẫu
- FR Must không có query chứng minh
- `permission_ids` dạng mảng thay vì bảng trung gian
- Bảng thiếu `created_by`
- Ghi chú thảo luận lẫn trong thân ERD (§2–§3)
- Bảng không có lý do thiết kế

## Output bắt buộc

- File `docs/_shared/db/*.md` hoặc `docs/{module}/{feature}/sad.md` phần ERD — theo đúng khung DOC-11
- `docgraph_check` 0 FAIL cho module

## Ranh giới

- **Không** gồm: SAD / ADR / API / Integration → [minipower-architecture-sad](../minipower-architecture-sad/SKILL.md)
- **Không** gồm: partition, sharding → `minipower-architecture-db-scale` (chưa có)
- **Không** gồm: migration EF, script DB → DEV backend / DevSecOps
- Bảo mật ERD (secret / PII trong sample) do `devsecops` soát

Hướng dẫn người: [README.md](README.md).
