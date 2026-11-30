# Changelog — minipower-tasks-openproject

## 1.0.5 · 2026-11-30

- README § cài (ADR-047 đợt 6, QĐ-10): lá kênh là skill tuỳ chọn — cài kèm agent có lá trong `rules.json → roles[].skills_optional` khi `memory/profile.json` khai `tasks_provider: openproject` (thay "cài theo `roles[].skills`"). Nội dung SOP không đổi.

## 1.0.4 · 2026-11-30

- README: cài theo agent (ADR-047 QĐ-5) thay "pack `tasks`". SKILL: `none` → việc theo dõi bằng `workflows/` (bỏ SQLite `artifact`). persona: "không agent bàn giao agent" → "không gọi agent khác".

## 1.0.3 · 2026-11-30

- Chỗ để convention OpenProject riêng của dự án trỏ theo cây dự án doc-graph: `docs/_governance/` (ADR-047 đợt 3); nội dung không đổi.

## 1.0.2 · 2026-11-30

- Tham chiếu tới các lá vừa đổi tên / gộp / tách (ADR-047 QĐ-1, đợt 2) đổi sang tên mới; nội dung không đổi.

## 1.0.1 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
