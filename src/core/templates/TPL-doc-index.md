---
kind: doc-index
title: Hướng dẫn sử dụng
writer_default: business-analyst   # vai viết mục chưa gán
sections:
  - file: 01-gioi-thieu.md
    title: Giới thiệu
    writer: project-manager
    due: 2026-12-10
    status: done                   # todo | writing | done
  - file: 03-duyet-ho-so.md
    title: Duyệt hồ sơ
    writer: business-analyst
    due: 2026-12-10
    status: writing
---

# Đầu mục tài liệu — `_index.md`

Khuôn `docs/_shared/<tài liệu>/_index.md`: mỗi tài liệu dùng chung một folder, mỗi mục một file `NN-slug.md` cạnh file này.

- **Ai ghi:** chỉ `project-manager` — nắm đầu mục (tài liệu có mục nào, ai viết, hạn), không viết thay nội dung.
- **`writer_default`:** vai viết mục chưa gán `writer`; lấy từ `writes` của vai trong `rules.json`.
- **`sections[]`:** `file` · `title` · `writer` (id vai, tuỳ chọn) · `due` (tuỳ chọn) · `status` (`todo` | `writing` | `done`).
- File mục chưa có trong `sections` → không ai được ghi; nhắc PM thêm.
- Tên file `NN-slug.md` — số thứ tự giữ thứ tự đọc; đổi thứ tự là đổi số.
- `docs/_shared/doc-registry.md` là bảng tổng **sinh tự động** từ mọi `_index.md` — không ghi tay.
