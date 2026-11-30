# Bài học — khuôn một mục

Mỗi mục một khối `## LSN-NNN · YYYY-MM-DD · {trạng thái}`, mới nhất lên trên. Bắt ở retro, hoặc khi người nói "làm chưa tốt".

| Bài học thuộc | Ghi vào |
|---|---|
| Một vai ở dự án này | `memory/agents/{vai}/lessons.md` |
| Cả dự án, mọi vai | `docs/_governance/lessons.md` |
| Lỗi của skill minipower (đúng ở mọi dự án) | dòng ở vai **+** nháp issue gửi tác giả minipower |
| Thiếu sót của platform | `memory/agents/{vai}/platform-gaps.md` — khuôn `TPL-platform-gap` |

Vòng đời: `open` (agent đọc trước mỗi việc) → skill sửa có bài học này → `retired` + version skill (thôi đọc, tránh áp hai lần).

`Đã đưa vào skill`: `chưa` · `chưa — issue #NNN` (đã đăng, chờ nâng) · `chưa — không đăng (lý do)` · `x.y.z` — version skill đã chứa bài học, đi cùng tiêu đề `retired` · `không — chỉ dự án: {lý do}` — bài học chỉ đúng ở dự án, người chuyển `retired` kèm lý do. Chuyển `retired` ở buổi retro, người OK ([minipower-router-retro](../../skills/minipower-router-retro/SKILL.md), workflow `sweep`).

## LSN-003 · 2026-11-29 · open
- Bối cảnh: viết AC cho luồng duyệt nhiều cấp
- Sai: gộp các cấp duyệt vào một AC → QC không test tách được
- Làm đúng: mỗi cấp duyệt một AC riêng
- Skill liên quan: minipower-analyze-srs 1.2.0
- Đã đưa vào skill: chưa
