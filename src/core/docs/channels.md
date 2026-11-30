# Kênh — skill theo nhà cung cấp

Lá **kênh** `minipower-{docs|tasks|chat|vcs}-*` (ADR-033 QĐ-5): mỗi lá là SOP gọi MCP của **một mặt công cụ** với **một nhà cung cấp**. Lá kênh biết gọi công cụ, không chứa luật nghiệp vụ (UC/FR, quy trình đội). Dự án khai nhà cung cấp từng mặt trong `memory/profile.json` (`docs_provider` · `tasks_provider` · `chat_provider` · `code_provider`); `local` / `none` = không gọi MCP.

Cài theo agent (ADR-047 QĐ-5, QĐ-10): `install` cài skill của vai + skill tuỳ chọn khớp provider trong `memory/profile.json` (`rules.json → roles[].skills_optional`) + dùng chung `minipower-router*`, `minipower-meeting-note`. Lá kênh là skill tuỳ chọn — chỉ cài khi mặt của nó khớp provider dự án khai, vd. `minipower-tasks-openproject` khi `tasks_provider = openproject` (vai `project-manager` · `support`), `minipower-vcs-gitlab` khi `code_provider = gitlab` (vai DEV · `devsecops`).

| Mặt | Nhà cung cấp | Mục |
|---|---|---|
| `docs` | Outline | [docs — tài liệu](#docs--kênh-tài-liệu) |
| `tasks` | OpenProject · Lark · GitHub · `none` | [tasks — quản lý việc](#tasks--kênh-quản-lý-việc) |
| `chat` | Lark IM | [chat — hội thoại](#chat--kênh-hội-thoại) |
| `code` | GitLab · `local` | [vcs — mã nguồn](#vcs--kênh-mã-nguồn) |

## docs — kênh tài liệu

SOP gọi MCP mặt `docs`. Provider hiện tại: Outline. Local markdown = không gọi MCP.

| Skill | Tài liệu | Việc |
|---|---|---|
| **minipower-docs-outline** | [skills/minipower-docs-outline/README.md](../../skills/minipower-docs-outline/README.md) | Tra / xuất bản Outline; migrate local ↔ Outline từng đợt L3 |

- Wiki Lark vẫn là MCP Lark — không thuộc lá này.
- Nội dung chuẩn nghề (DOC-01…19) sống ở `src/core/templates/`; lá này chỉ là **kênh xuất bản**.

## tasks — kênh quản lý việc

SOP gọi MCP mặt `tasks`. Không chứa luật UC/FR. Provider: OpenProject · Lark · GitHub · `none` (không MCP — việc theo dõi bằng `workflows/`: bước + `status`).

Cổng: [rules/l1-l2-l3-tasks.md](../rules/l1-l2-l3-tasks.md).

| Skill | Tài liệu | Việc |
|---|---|---|
| **minipower-tasks-openproject** | [skills/minipower-tasks-openproject/README.md](../../skills/minipower-tasks-openproject/README.md) | Đọc / tìm / nháp / ghi WP OpenProject; cài MCP nếu chưa kết nối |
| **minipower-tasks-lark** | [skills/minipower-tasks-lark/README.md](../../skills/minipower-tasks-lark/README.md) | Đọc / tìm / nháp / ghi task Lark theo L1–L3; map ID Minipower, không copy FR |
| **minipower-tasks-github** | [skills/minipower-tasks-github/README.md](../../skills/minipower-tasks-github/README.md) | Đọc / tìm / nháp / ghi GitHub Issue theo L1–L3; repo đích từ `git remote`, nhãn đọc sống |

Persona là `persona.md` nằm trong thư mục lá cùng `name`. `minipower install` link cả thư mục lá nên persona đi kèm — không cài riêng.

| File | Vai trò |
|---|---|
| [skills/minipower-tasks-openproject/persona.md](../../skills/minipower-tasks-openproject/persona.md) | Ranh giới: chỉ WP OpenProject; connect MCP trước khi L1 |
| [skills/minipower-tasks-lark/persona.md](../../skills/minipower-tasks-lark/persona.md) | Ranh giới: chỉ task Lark; đọc SKILL trước khi gọi tool |
| [skills/minipower-tasks-github/persona.md](../../skills/minipower-tasks-github/persona.md) | Ranh giới: chỉ GitHub Issue; không PR/commit; repo từ `git remote` |

- Chat Lark: [chat](#chat--kênh-hội-thoại) — tin nhắn, không task.
- Quy trình đội trên board (phân rã việc, luồng trạng thái, báo cáo): tầng nghiệp vụ [work](hubs/work.md), nằm trên lá kênh này.
- Backlog của **chính repo minipower**: [`minipower-toolbox-backlog`](../../skills/minipower-toolbox-backlog/README.md) — khuôn riêng, gọi lá GitHub ở bước đọc/ghi.

## chat — kênh hội thoại

SOP gọi MCP mặt `chat`. Provider hiện tại: Lark IM. Slack = lá sau.

| Skill | Tài liệu | Việc |
|---|---|---|
| **minipower-chat-lark** | [skills/minipower-chat-lark/README.md](../../skills/minipower-chat-lark/README.md) | Đọc nhóm, soạn tin, gửi sau một lần chốt L3 |

- Task Lark: [tasks](#tasks--kênh-quản-lý-việc).
- `support` nhắc việc: soạn ở đây, **không** ghi task.

## vcs — kênh mã nguồn

SOP GitLab MCP + git local. Không scaffold .NET — đó là `minipower-backend-*`.

| Skill | Tài liệu | Việc |
|---|---|---|
| **minipower-vcs-gitlab** | [skills/minipower-vcs-gitlab/README.md](../../skills/minipower-vcs-gitlab/README.md) | Search / MR / comment GitLab; commit/push sau preview L2 |

- Code .NET: [`minipower-backend-*`](../../agents/minipower-agent-backend-developer/README.md).
- `code_provider: local` → không gọi MCP GitLab.
