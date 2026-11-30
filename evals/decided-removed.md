# Sổ đã quyết bỏ

Sổ này ghi những **cơ chế đã quyết gỡ khỏi Minipower**. Check [A12](checks/a12-decided-removed.mjs) đọc nó rồi soát xem repo còn sót dấu vết hay không.

Vì sao cần sổ: khi một cơ chế bị gỡ, phần code thường đi trước phần chữ. Tài liệu, `description` của lá, hợp đồng, README còn mô tả thứ không còn tồn tại — và **không test nào đỏ, không link nào gãy**. Agent đọc những chỗ đó rồi hành xử theo hệ đã chết.

## Cách ghi

Mỗi dòng một cơ chế, đúng khuôn sau — A12 chỉ đọc dòng khớp khuôn này:

```
- `<từ khoá>` — <trạng thái> — <ghi chú>
```

- **từ khoá**: chuỗi tìm được bằng `grep`, đặt trong dấu nháy ngược. Chọn chuỗi đặc trưng nhất (`project_mode` tốt hơn `mode`).
- **trạng thái**: `đang gỡ` → A12 **im** (còn sót là bình thường, việc chưa xong) · `đã gỡ` → A12 **báo** mọi chỗ còn sót.
- **ghi chú**: quyết định ở đâu, ngày nào — để người sau biết tra đâu.

A12 **không** soát `issues/archive/`, `staging/` và chính sổ này: archive là bản ghi lịch sử, `staging/` là kho tạm (kế hoạch, nháp mô tả chính việc gỡ, không cài vào dự án khách) — nhắc tên cơ chế đã chết ở đó là đúng.

## Sổ

- `sdlc/` — đã gỡ — ADR-037 xoá thư mục gốc `sdlc/`; runtime + skeleton + template chuyển sang `src/router/`.
- `mvp` — đã gỡ — khái niệm chế độ dự án, bỏ 2026-11-24 cùng `project_mode`; tài liệu xây dần theo tiến trình. (`maintain`/`standard` không vào sổ: là từ tiếng Anh thường gặp — `maintainer`, `standard` trong presales — A12 so chuỗi con sẽ báo oan; nghiệm thu hai chữ đó bằng grep nguyên từ.)
- `project_mode` — đã gỡ — S7 (#13) thi hành 2026-11-24; mức gate thành số khai `rules.json → gate_levels`; ADR-020 → cancel.
- `baseline-guard` — đã gỡ — ADR-047 QĐ-11 (2026-11-30): bỏ khái niệm baseline; hook chặn đọc/ghi `docs/02-baseline/` và `_legacy` gỡ cùng đường nối slot `pre_tool`.
- `token-guard-read` — đã gỡ — ADR-047 QĐ-11 (2026-11-30): read guard chỉ còn hai luật baseline + `_legacy`, gỡ cả lib/bin/test.
- `02-baseline` — đã gỡ — ADR-047 QĐ-11 (2026-11-30): bỏ thư mục snapshot đã ký; minipower chỉ ghi `approved_by` / `approved_at`.
- `legacy_read` — đã gỡ — ADR-047 QĐ-11 (2026-11-30): bỏ số khai mở đọc `_legacy`; `gate_levels` chỉ còn `prereq`.
- `_legacy` — đã gỡ — ADR-047 QĐ-11 (2026-11-30): bỏ thư mục tài liệu hệ cũ trong `03-modules`; tài liệu hệ cũ ở `assets/archive/`.
- `PACK.md` — đã gỡ — ADR-047 QĐ-1/QĐ-5 (2026-11-30): bỏ manifest từng pack; đầu vào / đầu ra đọc từ `description` + README của lá, đơn vị cài là agent (đợt 4). `contracts/pack-manifest.md` giữ làm bản ghi, trạng thái 🟣 Bỏ.
- `module-registry` — đã gỡ — ADR-047 QĐ-1/QĐ-5 (2026-11-30): bỏ registry module của CLI cùng `--with` / `--list-modules`; `install` cài theo agent (đợt 4, QĐ-5).
- `SKILL_PACKS` — đã gỡ — ADR-047 QĐ-1/QĐ-5 (2026-11-30): bỏ danh sách pack trong `skill-catalog.js` / `facts.js`; lá quét phẳng từ `src/skills/`.
- `sdlcLinkName` — đã gỡ — ADR-047 QĐ-1/QĐ-5 (2026-11-30): bỏ khoá `cli/clients.json` link cả thư mục router vào `.cursor/skills/minipower-router`; hook Cursor chạy qua link `.minipower/core` → `src/core/`.
- `src/router/` — đã gỡ — ADR-047 QĐ-1/QĐ-5 (2026-11-30): cây phẳng — lá ở `src/skills/`, hạ tầng (hook, docgraph, template, skeleton) ở `src/core/`.
- `pack nghề` — đã gỡ — ADR-047 QĐ-1 (2026-11-30): bỏ pack làm đơn vị tổ chức skill; chữ "pack" chung chung trong lá / contracts / docs đã đổi theo hệ mới (loại việc / agent / bộ cài) ở task 4.5.
- `trace.db` — đã gỡ — ADR-047 đợt 4 (2026-11-30): SQLite theo dõi việc khi `tasks_provider: none` không còn code nào ghi — việc theo dõi bằng `workflows/` (bước + `status`), trace đi bằng docgraph. Lời dọn ở task 4.5; code (CLI, `profile-guard`, `.gitignore` skeleton) dọn trước 4.R.
- `trace.sql` — đã gỡ — ADR-047 đợt 4 (2026-11-30): khuôn SQLite của `trace.db`, cùng số phận. Lời dọn ở task 4.5; code dọn trước 4.R.
- `trace_store` — đã gỡ — ADR-047 đợt 4 (2026-11-30): khoá `memory/profile.json` chọn kho trace, không còn kho nào để chọn. `profile-guard` / `init` không đọc, không ghi, không chặn khoá này (profile cài trước còn trường vẫn hợp lệ); chỉ test tương thích nhắc tên, kèm marker.
- `03-modules` — đã gỡ — ADR-047 (2026-11-30): cây tài liệu docgraph thay cây 00–06; lệnh `migrate` nhắc tên có chủ đích.
- `01-project/` — đã gỡ — ADR-047 (2026-11-30): cây tài liệu docgraph thay cây 00–06; lệnh `migrate` nhắc tên có chủ đích.
- `00-governance` — đã gỡ — ADR-047 (2026-11-30): cây tài liệu docgraph thay cây 00–06; lệnh `migrate` nhắc tên có chủ đích.
- `04-platform` — đã gỡ — ADR-047 (2026-11-30): cây tài liệu docgraph thay cây 00–06; lệnh `migrate` nhắc tên có chủ đích.
- `05-traceability` — đã gỡ — ADR-047 (2026-11-30): cây tài liệu docgraph thay cây 00–06; lệnh `migrate` nhắc tên có chủ đích.
- `06-changes` — đã gỡ — ADR-047 (2026-11-30): cây tài liệu docgraph thay cây 00–06; lệnh `migrate` nhắc tên có chủ đích.
- `brainstorm/` — đã gỡ — ADR-047 (2026-11-30): cây tài liệu docgraph thay cây 00–06 và thư mục nháp `brainstorm/` — kết quả deliberation ghi `workflows/WF-NNN-slug/00-deliberation.md`; lệnh `migrate` nhắc tên có chủ đích.
- `agent bàn giao` — đã gỡ — ADR-047 đợt 4 (2026-11-30, task 4.5 — triết lý mới trong AGENTS.md): agent chỉ tự chạy / giao việc trong workflow người đã duyệt; agent vai không gọi agent khác, chuyển bước qua agent chính. Chữ cũ «không agent bàn giao (cho) agent» bỏ khỏi lá, rules, docs.
- `src/core/roles/` — đã gỡ — ADR-047 QĐ-3 (2026-11-30): vai = agent ở `src/agents/minipower-agent-{vai}/`; chỉ mục vai sinh vào `src/agents/README.md`, phần còn đúng của bảy file vai cũ đã mang sang `AGENT.md` tương ứng.
- `-TEST-` — đã gỡ — ADR-047 đợt 6 (2026-11-30): ID test case một tên `{MOD}-TC-NNN` (khuôn DOC-16, `minipower-test-strategy` 3.0.0); docgraph bỏ loại `TEST` khỏi parser + `convention.md`. Từ khoá mang hai gạch nối để không báo oan chữ `TEST` thường (môi trường TEST, «Verify TEST»); test parser canh ID cũ bị từ chối nhắc tên có chủ đích.
