# Changelog — minipower-work-profile

## 1.0.2 · 2026-11-30

- SKILL + `workflows/init.md` + `workflows/edit.md`: vai trong `members.json` là id trong 12 vai minipower (ADR-047 QĐ-3), không đặt vai riêng; lead khai ở `leads` theo nhánh, không thành vai.

## 1.0.1 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.0.0 · 2026-11-15

- Lá mới theo [ADR-046](../../../issues/archive/ADR-046-2026-11-15-tang-nghiep-vu-work-tren-la-kenh-tasks.md) QĐ-2/QĐ-3. Quản trị `memory/tasks-config/` — năm file cấu hình board của đội.
- Ba workflow: `init` (dựng lần đầu, hỏi trọn gói một lượt phần board không trả lời được) · `sync` (so cấu hình với board, `key` là hằng số, thứ mất thì đánh `active:false` chứ không xoá) · `edit` (sửa bằng lời, kiểm liên kết nội bộ trước khi ghi).
- Ranh giới: lá duy nhất được ghi `memory/tasks-config/`; không ghi board, không gọi MCP thẳng.
