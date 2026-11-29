# Changelog — minipower-router-plan

## 1.1.1 · 2026-11-30

- Ví dụ kế hoạch trong README trỏ theo cây dự án doc-graph (`docs/{module}/{feature}/`) — ADR-047 đợt 3; luật không đổi.

## 1.1.0 · 2026-11-30

- Bỏ manifest pack (ADR-047 QĐ-1, đợt 2): đầu vào / đầu ra của lá đọc từ `description` + README của lá; TPL-plan mục *Input tối thiểu* trỏ thêm boundary ở `contracts/handoff.md`.
- Task review cuối theo vai (ADR-047 QĐ-6): lá `minipower-review-{vai}` của vai chủ artifact, nhiều vai → mỗi vai một task review; vai chưa có lá review ghi `(chưa có — self-check)`.

## 1.0.5 · 2026-11-30

- Tham chiếu tới các lá vừa đổi tên / gộp / tách (ADR-047 QĐ-1, đợt 2) đổi sang tên mới; nội dung không đổi. `description` trỏ lá WBS theo tên mới (`minipower-plan-project`).

## 1.0.4 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.0.3 · 2026-11-30

- Gỡ baseline theo ADR-047 QĐ-11: bỏ ranh giới «không ghi `docs/02-baseline/`» và dấu hiệu Full «đụng baseline» trong README.

## 1.0.2 · 2026-11-29

- `trace:check` → `doc:check` (alias cũ đã gỡ, doc-graph thay thế).

## 1.0.1 · 2026-11-24

- README: ví dụ kế hoạch bỏ «Mode standard».

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
