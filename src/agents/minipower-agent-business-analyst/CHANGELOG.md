# Changelog — minipower-agent-business-analyst

## 1.4.0 · 2026-12-31

- Luật chung sinh lại: thêm *"Sửa file bằng tool sửa file, KHÔNG bằng lệnh shell"* (#69) — **luật mềm**, cổng máy để sau.
- Phần cứng sinh lại: nhận `docs/_governance/business-glossary.md` (#56). Từ điển thuật ngữ nghiệp vụ là tài sản của BA — BA là vai định nghĩa khái niệm — trước đó nằm trong `docs/_governance/**` của `project-manager`. Chủ dự án chốt 2026-12-31: *"PM chịu trách nhiệm quản lý chung, các quy ước đặc thù của kỹ thuật hoặc BA, QC thì phân bổ cho từng vai"*.

## 1.3.0 · 2026-12-29

- Phần cứng sinh lại: vùng ghi (`writes`) thêm `docs/*/brd.md` · `docs/*/brq.md` (BRD tầng module, 11 mục) và hai khuôn `docs/_template/module/brd.md` · `docs/_template/module/brq.md` — tầng BRD module giữa BRD dự án và tài liệu tầng feature (#61).

## 1.2.0 · 2026-12-23

- Phần cứng sinh lại: thêm dòng `must_read` — quy ước phải đọc trước khi ghi (WRK-005 · #50). Quy ước thư mục workflow đổi sang `WF-yyyyMMddHHmm-slug` (giờ UTC), `id` ≡ tiền tố folder (WRK-005 · #37).

## 1.1.0 · 2026-12-01

- Luật chung: `done` nghĩa là đã có bằng chứng — xong bước, agent vai ghi mục `## Bằng chứng` vào file bước `NN-name.md` rồi mới báo về; agent chính (không phải agent vai) đánh `done`. `workflow:check` và hook `workflow-gate` chặn bước `done` thiếu bằng chứng.

## 1.0.3 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 1.0.2 · 2026-11-30

- Luật chung: đi chuỗi xuống (UC → FR → AC → TC) dùng `docgraph_impact`, đi lên dùng `docgraph_chain` (cạnh trace đi từ artifact khai `traces` lên artifact nó dựa vào — `convention.md` § Chiều trace); `minipower-meeting-note` vào dòng skill dùng chung.
- Luật chung sinh lại từ `_common.md` (ADR-047 đợt 6, task 6.3): mục *Trước mỗi việc* có câu chuẩn đọc mục `open` trong `memory/agents/{vai}/lessons.md` của vai mình (và `platform-gaps.md` nếu là vai kỹ thuật), trước cả skill; thêm câu cần skill chưa cài (skill tuỳ chọn theo provider) → nói rõ với người, không tự làm thay; mục *Bài học khi chưa kịp sửa skill* nêu ai ghi và dòng `Đã đưa vào skill: chưa — issue #NNN`.
- Bảng Phần cứng sinh lại (ADR-047 đợt 6, task 6.1 · 6.2): lá kênh `minipower-docs-outline` chuyển từ *Skill* sang dòng mới *Skill tuỳ chọn* — chỉ cài khi `memory/profile.json` khớp provider (`roles[].skills_optional`, QĐ-10); `minipower-meeting-note` bỏ khỏi *Skill dự kiến* — lá đã có, cài kèm mọi agent (`agent_shared_prefixes`).
- Luật chung sinh lại từ `_common.md` (ADR-047 đợt 6, dọn trước 6.R): bảng MCP — `docgraph_check` kiểm *ID khai trùng / file không index được* (bỏ chữ "ID sai" — không máy nào kiểm); sửa xong file trong `docs/` → gọi `docgraph_index` không tham số (luôn index lại toàn bộ — bỏ `{file}`).
- Mục *Skill* (phần lời): `minipower-docs-outline` ghi rõ *tuỳ chọn — cài khi dự án dùng Outline* (`docs_provider: outline`, QĐ-10).

## 1.0.1 · 2026-11-30

- README: tên workflow lá review theo khuôn mới (`own-discovery`, `own-requirements`).

- Bảng Phần cứng sinh lại (ADR-047 đợt 5): `review_consumes` in dạng có cấu trúc — mỗi phần tử `` `id` — check · `glob` `` (nguồn `rules.json → roles[].review_consumes`); nghĩa không đổi.

## 1.0.0 · 2026-11-30

- Phiên bản đầu (ADR-047 đợt 4, task 4.1): `AGENT.md` — phần cứng sinh từ `rules.json → roles`, luật chung sinh từ `_common.md`, 12 mục chuẩn từ nháp 12 vai.
- `README.md` gộp hub `analyst` + `discovery` cũ; mang sang phần còn đúng của file vai cũ `BA.md` (vấn đề gốc, AC có ca âm, giả định ghi rõ).
