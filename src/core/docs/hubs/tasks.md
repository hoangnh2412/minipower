# tasks — kênh quản lý việc

Lá **kênh** `minipower-tasks-*` (ADR-033 QĐ-5): SOP gọi MCP mặt `tasks`. Không chứa luật UC/FR. Provider: OpenProject · Lark · GitHub · `none` (SQLite).

Cổng: [rules/l1-l2-l3-tasks.md](../../rules/l1-l2-l3-tasks.md).

## Skill

| Skill | Tài liệu | Việc |
|---|---|---|
| **minipower-tasks-openproject** | [skills/minipower-tasks-openproject/README.md](../../../skills/minipower-tasks-openproject/README.md) | Đọc / tìm / nháp / ghi WP OpenProject; cài MCP nếu chưa kết nối |
| **minipower-tasks-lark** | [skills/minipower-tasks-lark/README.md](../../../skills/minipower-tasks-lark/README.md) | Đọc / tìm / nháp / ghi task Lark theo L1–L3; map ID Minipower, không copy FR |
| **minipower-tasks-github** | [skills/minipower-tasks-github/README.md](../../../skills/minipower-tasks-github/README.md) | Đọc / tìm / nháp / ghi GitHub Issue theo L1–L3; repo đích từ `git remote`, nhãn đọc sống |

## Agent-file (persona)

Persona là `persona.md` nằm trong thư mục lá cùng `name`. `minipower install` link cả thư mục lá nên persona đi kèm — không cài riêng.

| File | Vai trò |
|---|---|
| [skills/minipower-tasks-openproject/persona.md](../../../skills/minipower-tasks-openproject/persona.md) | Ranh giới: chỉ WP OpenProject; connect MCP trước khi L1 |
| [skills/minipower-tasks-lark/persona.md](../../../skills/minipower-tasks-lark/persona.md) | Ranh giới: chỉ task Lark; đọc SKILL trước khi gọi tool |
| [skills/minipower-tasks-github/persona.md](../../../skills/minipower-tasks-github/persona.md) | Ranh giới: chỉ GitHub Issue; không PR/commit; repo từ `git remote` |

## Liên quan

- Chat Lark: [`chat/`](chat.md) — tin nhắn, không task
- Task local (`tasks_provider: none`): SQLite `memory/trace.db` (`artifact` type=task), không MCP
- Backlog của **chính repo minipower**: [`minipower-toolbox-backlog`](../../../skills/minipower-toolbox-backlog/README.md) — khuôn riêng, gọi lá GitHub ở bước đọc/ghi
