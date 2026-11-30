# minipower-chat-lark

SOP **Lark IM**. Tách khỏi task (ADR-033: hai lá).

## L1 / L2 / L3

Đọc list/search tin = L1. Mọi `message_create` / `chat_create` = L3.

## Cài

Lá kênh `chat`, đơn lẻ — skill tuỳ chọn: cài kèm agent có lá này trong `rules.json → roles[].skills_optional` khi `memory/profile.json` khai `chat_provider: lark` (cùng skill của vai + dùng chung `minipower-router*`, `minipower-meeting-note`). Cùng MCP Lark với tasks nếu máy đã login — vẫn load skill này riêng.

## Không làm

- Tạo/sửa task Lark
- Import docx / wiki
