# Changelog — minipower-router-retro

## 2.0.1 · 2026-11-30

- README: dòng "Atomic pack" → loại việc `router`; link hub router (đã gộp) → [src/agents/README.md § Skill dùng chung](../../agents/README.md#skill-dùng-chung-agent-chính).
- `workflows/capture.md`: mục Bối cảnh / Mức ảnh hưởng "pack" → "agent / loại việc" (form `lesson.yml` trên GitHub còn chữ cũ — sửa ngoài lá).

## 2.0.0 · 2026-11-30

- **Major — đổi khuôn output:** sổ bài học dự án dời sang `docs/_governance/lessons.md` (ADR-047 đợt 3 — cây dự án theo doc-graph) và ghi mỗi bài học thành một mục theo khuôn `TPL-lesson` (`## LSN-NNN · ngày · open` + Bối cảnh · Sai · Làm đúng · Skill liên quan · Đã đưa vào skill) thay cho dòng bảng. Trạng thái đăng issue ghi ở dòng `Đã đưa vào skill`.

## 1.1.2 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.1.1 · 2026-11-24

- Workflow capture: bối cảnh bài học không còn hỏi chế độ dự án.

## 1.1.0 · 2026-11-08

- Nhãn chuyển sang nguồn chân lý GitHub: bỏ bảng sinh tự động từ `rules.json`, skill đọc nhãn thật trước khi gắn.
- Khai rõ repo đích là hằng số `hoangnh2412/minipower`, phân biệt với `minipower-tasks-github` lấy repo từ `git remote`.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu (ADR-044).
