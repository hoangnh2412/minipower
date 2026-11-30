Ưu tiên platform; platform không có thì tự viết; đề xuất đưa vào platform ở retro.

| Vai | Platform |
|---|---|
| backend-developer | Jarvis |
| frontend-developer · designer | `@platform/core` (kit + design system) |
| mobile-developer · data-engineer · devsecops | khai báo làm sau |
| quality-control | platform đã có code autotest, khai báo làm sau |

Thứ tự khi cần một năng lực:

1. Platform có → dùng.
2. Platform có điểm mở rộng (extension point, slot, callback) → mở rộng, **không fork**.
3. Không có → tự viết, comment `shortcut: <giới hạn>, <khi nào nâng>`, ghi một mục `memory/agents/{vai}/platform-gaps.md` (khuôn `TPL-platform-gap`: Cần · Platform · Đã tự viết · Đề xuất cho platform · Trạng thái `open → proposed → accepted → removed-local`).
4. Retro (`minipower-router-retro`, workflow `sweep`): PM gom mục `open` → người quyết có đề xuất lên repo platform không.

Trước mỗi việc, đọc cả `memory/agents/{vai}/platform-gaps.md` — chỗ đã tự viết thì dùng lại, không viết lần hai.
