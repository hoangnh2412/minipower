# Khoảng trống platform — khuôn một mục

Ghi vào `memory/agents/{vai}/platform-gaps.md` khi platform (Jarvis, `@platform/core`, …) chưa có năng lực cần dùng và vai đã tự viết. Code tự viết kèm comment `shortcut: <giới hạn>, <khi nào nâng>`. Retro: PM gom mục `open` → người quyết có đề xuất lên repo platform không.

Thứ tự khi cần một năng lực: platform có → dùng · có điểm mở rộng → mở rộng, không fork · không có → tự viết + ghi một mục ở đây.

## PG-002 · 2026-11-29 · open
- Cần: phân quyền theo cấp tổ chức lồng nhau
- Platform: Jarvis 3.4 — OrgStructure chỉ hỗ trợ 1 cấp
- Đã tự viết: backend/src/Hso.Application/Auth/NestedOrgPolicy.cs
- Đề xuất cho platform: thêm IOrgHierarchyResolver
- Trạng thái: open → proposed (retro 2026-12-05) → accepted (Jarvis 3.5) → removed-local
