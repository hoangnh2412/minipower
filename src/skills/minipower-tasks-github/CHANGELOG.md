# Changelog — minipower-tasks-github

## 1.0.4 · 2026-11-30

- README § cài (ADR-047 đợt 6, QĐ-10): lá kênh là skill tuỳ chọn — cài kèm agent có lá trong `rules.json → roles[].skills_optional` khi `memory/profile.json` khai `tasks_provider: github` (thay "cài theo `roles[].skills`"). Nội dung SOP không đổi.

## 1.0.3 · 2026-11-30

- README: cài kèm agent có lá này (`project-manager` · `support`, ADR-047 QĐ-5) thay "pack `tasks/`"; link `vcs` → `src/core/docs/channels.md` (hub kênh đã gộp). SKILL: cùng link. persona: "pack `vcs`" → "kênh `vcs`", "không agent bàn giao agent" → "không gọi agent khác".

Mới nhất lên trên. Chỉ ghi khi `metadata.version` đổi (ADR-044 §8.1).

## 1.0.2 · 2026-11-30

- Tham chiếu tới các lá vừa đổi tên / gộp / tách (ADR-047 QĐ-1, đợt 2) đổi sang tên mới; nội dung không đổi.

## 1.0.1 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.0.0 · 2026-11-08

- Phiên bản ban đầu: provider GitHub cho mặt `tasks`, L1–L3, repo đích lấy từ `git remote`, nhãn đọc sống từ GitHub.
