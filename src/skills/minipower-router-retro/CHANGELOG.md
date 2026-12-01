# Changelog — minipower-router-retro

## 2.1.1 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 2.1.0 · 2026-11-30

- **Minor — bốn nơi ghi bài học (ADR-047 QĐ-7, QĐ-8, đợt 6 task 6.3):** bước 4 phân loại mỗi bài học về vai (`memory/agents/{vai}/lessons.md`) · dự án (`docs/_governance/lessons.md`) · lỗi skill minipower (sổ của vai đã chạy skill + nháp issue, `Đã đưa vào skill: chưa — issue #NNN`) · platform (`memory/agents/{vai}/platform-gaps.md`, khuôn `TPL-platform-gap`); AI đề xuất, người chốt. Nháp issue (bước 5–8) chỉ còn cho loại lỗi skill, trừ khi người muốn gửi thêm.
- Vòng đời `open → retired` khai trong SKILL.md; workflow mới `workflows/sweep.md` — soát bài học `open` cũ (skill đã có version chứa nó → đề xuất `retired` kèm bằng chứng CHANGELOG) và gom platform gap `open` để người quyết có đề xuất lên platform không. Người OK từng dòng.
- Ai ghi: retro do agent chính chạy cùng người; agent vai tự ghi được bài học của vai mình (`role_common_writes`).
- Đang ở chính repo minipower: nháp issue đi qua `minipower-toolbox-backlog` intake (loại Bài học) thay cho MCP `feedback`.
- Workflow `sweep` (dọn trước 6.R): bài học **chỉ đúng ở dự án** (không skill nào chứa) không còn giữ `open` mãi — sweep in bảng riêng, hỏi người **từng dòng**: chuyển `retired` kèm lý do người nêu (`Đã đưa vào skill: không — chỉ dự án: {lý do}`) hay giữ `open`; AI không tự điền lý do. SKILL.md (Vòng đời) + README cùng ý.

## 2.0.1 · 2026-11-30

- README: dòng "Atomic pack" → loại việc `router`; link hub router (đã gộp) → [src/agents/README.md § Skill dùng chung](../../agents/README.md#skill-dùng-chung-agent-chính).
- `workflows/capture.md`: mục Bối cảnh / Mức ảnh hưởng "pack" → "agent / loại việc" (form `lesson.yml` trên GitHub còn chữ cũ — sửa ngoài lá).

## 2.0.0 · 2026-11-30

- **Major — đổi khuôn output:** sổ bài học dự án dời sang `docs/_governance/lessons.md` (ADR-047 đợt 3 — cây dự án theo docgraph) và ghi mỗi bài học thành một mục theo khuôn `TPL-lesson` (`## LSN-NNN · ngày · open` + Bối cảnh · Sai · Làm đúng · Skill liên quan · Đã đưa vào skill) thay cho dòng bảng. Trạng thái đăng issue ghi ở dòng `Đã đưa vào skill`.

## 1.1.2 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.1.1 · 2026-11-24

- Workflow capture: bối cảnh bài học không còn hỏi chế độ dự án.

## 1.1.0 · 2026-11-08

- Nhãn chuyển sang nguồn chân lý GitHub: bỏ bảng sinh tự động từ `rules.json`, skill đọc nhãn thật trước khi gắn.
- Khai rõ repo đích là hằng số `hoangnh2412/minipower`, phân biệt với `minipower-tasks-github` lấy repo từ `git remote`.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu (ADR-044).
