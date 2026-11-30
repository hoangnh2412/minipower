# Pack manifest (đã bỏ)

**Trạng thái:** 🟣 Bỏ — ADR-047 (2026-11-30): không còn manifest pack; đơn vị cài là agent.

Bản ghi: từ ADR-022 bước 7, mỗi nhóm skill theo nghề / kênh tự khai một khối yaml ở gốc thư mục nhóm (`pack` · `roles` · `stage` · `consumes` · `produces` · `handoff-in/out` · `memory` · `mcp`) để installer `--with`, bảng router và trace liên-pack đọc. ADR-047 QĐ-1 trải phẳng skill theo loại việc, nên không còn pack để khai. Nội dung cũ xem lịch sử Git của file này.

Thay thế:

- **Đầu vào / đầu ra của một skill** — đọc từ `description` + README của lá (`src/skills/minipower-*/`).
- **Boundary H0–H6, producer / consumer theo id vai và input tối thiểu** — ở [handoff.md](handoff.md).
- **Vai, skill tham chiếu, đơn vị cài** — agent theo vai `src/agents/minipower-agent-{vai}/` (ADR-047 QĐ-2/QĐ-5).
