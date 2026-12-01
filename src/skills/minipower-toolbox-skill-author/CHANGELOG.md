# Changelog — minipower-toolbox-skill-author

## 1.4.1 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 1.4.0 · 2026-11-30

- **Minor — đổi chỗ ghi kết quả** (cùng quy ước bump 1.3.0): workflow `upgrade-from-lesson` bước 8 cập nhật cả sổ bài học của vai `memory/agents/{vai}/lessons.md` (nơi retro ghi bài học lỗi skill, tìm theo `#NNN`) — tiêu đề `open` → `retired`, `Đã đưa vào skill: x.y.z` — không chỉ `docs/_governance/lessons.md` (ADR-047 QĐ-7, đợt 6). Không truy cập được dự án → sweep của retro ở dự án đó chuyển `retired`.

## 1.3.2 · 2026-11-30

- `reference/anatomy.md`: ví dụ lá tối giản đổi sang `minipower-ops-incident` — lá review backend nay có `workflows/` (ADR-047 đợt 5).

## 1.3.1 · 2026-11-30

- Sửa link hub `backend` / `ops` sang README agent (ADR-047 đợt 4). Câu chữ luật bảng skill (SKILL.md · `new-skill` bước 7 · `extend-skill`): lá thuộc vai có dòng ở README agent `src/agents/minipower-agent-{vai}/README.md`, lá không thuộc vai ở hub `src/core/docs/hubs/` — `leaf-types.test.js` quét cả hai.
- Chỗ bảng skill của lá không thuộc vai: `src/agents/README.md` (dùng chung `minipower-router*`) · `src/core/docs/channels.md` (kênh) · hub còn giữ toolbox / work (chủ repo chốt gộp hub theo nhóm) — SKILL.md · `new-skill` · `extend-skill` · `templates/README.md.tpl`. `upgrade-from-lesson`: kế thừa ADR-047 QĐ-4 thay ADR-022 QĐ-1.

## 1.3.0 · 2026-11-30

- Workflow `upgrade-from-lesson` bước 8: cập nhật mục `LSN` ở `docs/_governance/lessons.md` (ADR-047 đợt 3 — cây dự án theo docgraph) theo khuôn `TPL-lesson` — tiêu đề `open` → `retired`, `Đã đưa vào skill: x.y.z` — thay cho cột trạng thái của bảng cũ.

## 1.2.0 · 2026-11-30

- Hướng dẫn tạo lá theo cây phẳng (ADR-047 QĐ-1, đợt 2): lá mới ở `src/skills/minipower-{loại-việc}-{capability}/`, câu 2 của bảng lọc ra **loại việc mới** thay cho module mới; bỏ `PACK.md`, hub `{module}/README.md` và test canh pack — máy kiểm bằng `minipower-catalog.test.js` + `leaf-types.test.js` (hub `src/core/docs/hubs/` + README gốc).
- Vai không khai trong skill nữa — vai là agent `minipower-agent-{vai}` (QĐ-2, đợt 4); lá review theo vai `minipower-review-{vai}` (QĐ-6). Thêm luật tên theo sản phẩm đầu ra.
- Cây file tối thiểu là ba file (thêm `CHANGELOG.md`); template `SKILL.md.tpl` có sẵn `metadata.version`, placeholder `{module}` → `{loại-việc}`. Lệnh kiểm `cd src/core/hooks`.
- `description`: «chọn module theo ADR-022» → «chọn loại việc», «test canh» → «README gốc», «mở module mới» → «mở loại việc mới».

## 1.1.3 · 2026-11-30

- Tham chiếu tới các lá vừa đổi tên / gộp / tách (ADR-047 QĐ-1, đợt 2) đổi sang tên mới; nội dung không đổi.
- Ví dụ lá "đầy đủ" và ví dụ tên provider con đổi sang lá nhận `minipower-backend-observability-dotnet` sau khi lá health check gộp vào đó (ADR-047 QĐ-10, đợt 2).

## 1.1.2 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.1.1 · 2026-11-23

- Dọn tham chiếu `sdlc/` đã chết (ADR-037): đổi sang `src/router/`, đổi tiêu đề `## sdlc khác gì` → `## Skill router khác gì` cùng anchor trỏ tới nó.

## 1.1.0 · 2026-11-07

- Thêm workflow `upgrade-from-lesson` (hai chế độ: đánh giá / thi hành) + `templates/CHANGELOG.md.tpl` (ADR-044 §8.2).

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
