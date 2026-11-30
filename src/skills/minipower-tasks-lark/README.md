# minipower-tasks-lark

SOP **Lark Tasks** (đọc / tìm / nháp / ghi nếu MCP có tool). `minipower install` cài lá này kèm agent có nó trong skill tuỳ chọn (`rules.json → roles[].skills_optional`: `project-manager` · `support`) — chỉ khi `memory/profile.json` khai `tasks_provider: lark` — CLI symlink thư mục skill, không cần sửa CLI.

Persona (tuỳ phiên): [agents/minipower-tasks-lark.md](persona.md).

## L1 / L2 / L3

| Mức | Làm gì | Cổng người |
|-----|--------|------------|
| L1 | Tìm, lọc, list, get, 10 comment mới nhất | Không |
| L2 | Bảng đề xuất | Chờ một lần OK |
| L3 | Tool ghi: tạo, sửa, chuyển section, nối phụ thuộc | Chỉ dòng còn tick |

**MCP Lark ghi được task** — catalog đầy đủ có khoảng 50 tool task. Nếu phiên nào chỉ thấy tool đọc thì là **cờ `-t` khai thiếu**, không phải Lark không hỗ trợ.

## Cài MCP (máy người)

Gói **cố định**, không thay bằng nguồn khác: `@larksuiteoapi/lark-mcp` — [larksuite/lark-openapi-mcp](https://github.com/larksuite/lark-openapi-mcp).

Các bước đầy đủ (đăng ký app, lấy App ID / App Secret, chọn scope, snippet cấu hình, OAuth login, verify): [workflows/connect.md](workflows/connect.md).

Tóm tắt: app Feishu/Lark tự dựng → scope task → release version → dán `mcp.json` → `lark-mcp login` lấy user token. Server tên `user-lark-mcp` / `lark-mcp` trong Settings → MCP. Skill không giả kết quả khi server thiếu.

Hai chỗ dễ sai, chi tiết ở `connect.md` §4: preset task **thay thế** chứ không cộng dồn `preset.default`; tên tool khai bằng **dấu chấm** nhưng gọi bằng **gạch dưới**.

`minipower install` cài theo agent (ADR-047 QĐ-5, QĐ-10): skill của vai + skill tuỳ chọn khớp provider trong `memory/profile.json` (`roles[].skills_optional` — lá này khi `tasks_provider: lark`) + dùng chung `minipower-router*`, `minipower-meeting-note` — không khai tay trong CLI.

Persona [persona.md](persona.md) nằm trong thư mục lá, không cài riêng; phiên Agent Chat khớp `description` là đủ. Muốn persona cứng: `@` file persona hoặc Custom Agent Cursor trỏ cùng file — thủ công, không đợt CLI.

## Tạo ticket — thiếu thì không ghi

Bắt buộc đủ **Dự án**, **Loại ticket**, **Assign**, **PIC**, **Start Date**, **Due Date**. Start và Due là timeline thực hiện. Chưa có deadline thực hiện thì gán đúng ngày người đưa, comment `Ngày … là mốc phản hồi deadline thực hiện`, và thêm subtask `Due thực tế` để chốt ngày thực hiện. Luật đầy đủ: [workflows/l3-write.md](workflows/l3-write.md).

## Không làm

- `im_v1_message_create` (`minipower-chat-lark`)
- Wiki / Bitable / Drive / Outline
- OpenProject (lá `minipower-tasks-openproject` khi có SOP)
- Đổi `tasks_provider` (người + `minipower init`)
