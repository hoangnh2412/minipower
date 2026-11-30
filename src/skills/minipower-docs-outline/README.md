# minipower-docs-outline

SOP **Outline** cho mặt `docs`. Lá tự chứa SOP; không phụ thuộc lá khác.

## L1 / L2 / L3

Đọc tự do (L1). Mọi ghi collection/document = L3 sau một bảng.

Nếu MCP Outline không lên catalog: báo người sửa kết nối — skill không fallback sang Lark wiki.

## Cài

Lá kênh `docs`, đơn lẻ — skill tuỳ chọn: cài kèm agent có lá này trong `rules.json → roles[].skills_optional` khi `memory/profile.json` khai `docs_provider: outline` (cùng skill của vai + dùng chung `minipower-router*`, `minipower-meeting-note`). Điền `mcp.docs` trong `memory/profile.json`.

## Không làm

- Sửa template DOC trong `router/templates/`
- Coi Outline là nơi viết FR lần đầu khi dự án đang `docs_provider: local`
