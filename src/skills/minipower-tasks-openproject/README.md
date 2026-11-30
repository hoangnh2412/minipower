# minipower-tasks-openproject

SOP **OpenProject work package** (đọc / tìm / nháp / ghi nếu MCP có tool). `minipower install` cài lá này kèm agent có nó trong skill tuỳ chọn (`rules.json → roles[].skills_optional`: `project-manager` · `support`) — chỉ khi `memory/profile.json` khai `tasks_provider: openproject`.

Persona (tuỳ phiên): [agents/minipower-tasks-openproject.md](persona.md).

## L1 / L2 / L3

| Mức | Làm gì | Cổng người |
|-----|--------|------------|
| L1 | Tìm, lọc, list/get WP | Không |
| L2 | Bảng đề xuất | Chờ một lần OK |
| L3 | Tool ghi **nếu catalog có** | Chỉ dòng còn tick |

## WP loại gì, log giờ đâu

Luật phân rã việc là của `pm/` ([work-breakdown](../minipower-plan-project/reference/work-breakdown.md)); [reference/openproject-mapping.md](reference/openproject-mapping.md) chỉ ánh xạ sang type / status / parent / time entry của OpenProject. Convention riêng của dự án (custom field, project id) nằm ở `docs/_governance/` của dự án.

## Cài MCP (máy người)

Skill [workflows/connect.md](workflows/connect.md) hướng dẫn khi MCP chưa sẵn sàng.

**Khuyến nghị (stdio, npx):** [@crunchymonkies/mcp-openproject](https://github.com/CrunchyMonkies/mcp-openproject) — env `OPENPROJECT_BASE_URL`, `OPENPROJECT_API_TOKEN`.

**Enterprise:** instance có endpoint `/mcp` — cấu hình HTTP trong Cursor (xem [tài liệu OpenProject MCP](https://www.openproject.org/docs/system-admin-guide/integrations/mcp-server/)).

Token: OpenProject → **My account → Access tokens** (quyền đọc/ghi theo nhu cầu).

Sau cài: `memory/profile.json`:

```json
"tasks_provider": "openproject",
"mcp": { "tasks": "openproject" }
```

Tên `"openproject"` phải **khớp** key trong `~/.cursor/mcp.json`. Đổi tên server → cập nhật `mcp.tasks`.

`minipower install` cài theo agent (ADR-047 QĐ-5, QĐ-10): skill của vai + skill tuỳ chọn khớp provider trong `memory/profile.json` (`roles[].skills_optional` — lá này khi `tasks_provider: openproject`) + dùng chung `minipower-router*`, `minipower-meeting-note`. Persona không qua CLI registry.

## Không làm

- Outline / GitLab / Lark
- SDK hoặc script REST OpenProject trong repo Minipower
- Ghi secret vào `profile.json` commit
