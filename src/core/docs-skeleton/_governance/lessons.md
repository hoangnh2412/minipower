# Bài học — sổ retro của dự án

Bài học **chung cả dự án, mọi vai**. Bài học riêng một vai ghi `memory/agents/{vai}/lessons.md`. Mỗi mục một khối theo khuôn `TPL-lesson`, mới nhất lên trên:

```markdown
## LSN-NNN · YYYY-MM-DD · open
- Bối cảnh: việc đang làm khi gặp
- Sai: đã làm gì, hậu quả
- Làm đúng: "Trong tình huống X, làm Y thay vì Z"
- Skill liên quan: tên-lá version — vd minipower-analyze-srs 1.2.0
- Đã đưa vào skill: chưa
```

| Dòng | Ghi gì |
|------|--------|
| **Tiêu đề** | `LSN-NNN` số tăng dần trong dự án này · ngày `YYYY-MM-DD` · trạng thái `open` hoặc `retired` |
| **Skill liên quan** | Lá gây ra tình huống, `metadata.version` lúc đó |
| **Đã đưa vào skill** | `chưa` · `chưa — issue #NNN` (đã đăng, chờ nâng) · `chưa — không đăng (lý do)` · `x.y.z` khi skill đã nâng có bài học này |

**Vòng đời:** `open` (agent đọc trước mỗi việc) → skill sửa có bài học này → `retired` + version skill (thôi đọc, tránh áp hai lần).

**Quy tắc:** ghi bằng ngữ cảnh thật của dự án (không cần ẩn danh ở đây — ẩn danh chỉ áp khi soạn GitHub Issue gửi về tác giả). Mọi bài học rút ra từ phản hồi "làm chưa tốt" đều vào sổ, kể cả khi người dùng chọn không đăng issue. Gặp tình huống giống `LSN` đã có → cập nhật mục cũ, không mở mục mới.

Quy trình bắt bài học + đăng issue: [minipower-router-retro](../../../skills/minipower-router-retro/SKILL.md) (ADR-044).

---

*(chưa có mục nào)*
