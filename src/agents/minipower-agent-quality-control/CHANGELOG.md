# Changelog — minipower-agent-quality-control

## 1.4.0 · 2026-12-31

- Luật chung sinh lại: thêm *"Sửa file bằng tool sửa file, KHÔNG bằng lệnh shell"* (#69). Cổng phân quyền chỉ gác tool sửa file; ghi bằng `>` · `sed -i` · `cp` · `mv` · `Set-Content` · `git checkout --` lọt qua cổng, nên vai ghi đâu cũng được mà không ai thấy. **Luật mềm, chưa máy nào chặn** — chủ repo chốt 2026-12-31 dùng luật mềm trước, cổng máy để sau.

## 1.3.0 · 2026-12-31

- Phần cứng sinh lại: thêm vùng ghi `workflows/*/??-test-*.md` và `workflows/*/??-autotest.md` (#52). Chủ dự án chốt 2026-12-31: **mọi bước test thuộc quality-control**. Khuôn `TPL-workflow.yaml` trước đây giao `04-test-backend` và `05-autotest` cho `backend-developer`, nay đổi sang `quality-control`; mẫu `??-test-*.md` phủ luôn `test-frontend` / `test-mobile` để bước test của bề mặt khác không lặp lại lỗi "vai không ghi nổi file bằng chứng của bước".

## 1.2.0 · 2026-12-23

- Phần cứng sinh lại: thêm dòng `must_read` — quy ước phải đọc trước khi ghi (WRK-005 · #50). Quy ước thư mục workflow đổi sang `WF-yyyyMMddHHmm-slug` (giờ UTC), `id` ≡ tiền tố folder (WRK-005 · #37).

## 1.1.0 · 2026-12-01

- Luật chung: `done` nghĩa là đã có bằng chứng — xong bước, agent vai ghi mục `## Bằng chứng` vào file bước `NN-name.md` rồi mới báo về; agent chính (không phải agent vai) đánh `done`. `workflow:check` và hook `workflow-gate` chặn bước `done` thiếu bằng chứng.

## 1.0.3 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 1.0.2 · 2026-11-30

- Luật chung: đi chuỗi xuống (UC → FR → AC → TC) dùng `docgraph_impact`, đi lên dùng `docgraph_chain` (cạnh trace đi từ artifact khai `traces` lên artifact nó dựa vào — `convention.md` § Chiều trace); `minipower-meeting-note` vào dòng skill dùng chung.
- Luật chung sinh lại từ `_common.md` (ADR-047 đợt 6, task 6.3): mục *Trước mỗi việc* có câu chuẩn đọc mục `open` trong `memory/agents/{vai}/lessons.md` của vai mình (và `platform-gaps.md` nếu là vai kỹ thuật), trước cả skill; thêm câu cần skill chưa cài (skill tuỳ chọn theo provider) → nói rõ với người, không tự làm thay; mục *Bài học khi chưa kịp sửa skill* nêu ai ghi và dòng `Đã đưa vào skill: chưa — issue #NNN`.
- Mục *Platform trước, tự viết sau* sinh lại từ `_engineer.md`: retro gom platform gap qua `minipower-router-retro` workflow `sweep`; trước mỗi việc đọc cả `memory/agents/{vai}/platform-gaps.md`.
- Bảng Phần cứng sinh lại (ADR-047 đợt 6, task 6.1 · 6.2): thêm dòng *Skill tuỳ chọn* (vai này chưa có — `roles[].skills_optional`, QĐ-10); `minipower-meeting-note` bỏ khỏi *Skill dự kiến* — lá đã có, cài kèm mọi agent (`agent_shared_prefixes`).
- README: dòng lá test viết lại theo `minipower-test-strategy` 3.0.0 — một lá, hai workflow `strategy` · `test-case` (thay câu «lá scenario / testcase / suite / autotest / report … chưa tách lá riêng»).
- Luật chung sinh lại từ `_common.md` (ADR-047 đợt 6, dọn trước 6.R): bảng MCP — `docgraph_check` kiểm *ID khai trùng / file không index được* (bỏ chữ "ID sai" — không máy nào kiểm); sửa xong file trong `docs/` → gọi `docgraph_index` không tham số (luôn index lại toàn bộ — bỏ `{file}`).

## 1.0.1 · 2026-11-30

- Bảng Phần cứng sinh lại (ADR-047 đợt 5): `review_consumes` in dạng có cấu trúc — mỗi phần tử `` `id` — check · `glob` `` (nguồn `rules.json → roles[].review_consumes`); nghĩa không đổi.

## 1.0.0 · 2026-11-30

- Phiên bản đầu (ADR-047 đợt 4, task 4.1): `AGENT.md` — phần cứng sinh từ `rules.json → roles`, luật chung sinh từ `_common.md`, luật "platform trước" sinh từ `_engineer.md`, 12 mục chuẩn từ nháp 12 vai.
- `README.md` gộp hub `qa` cũ; mang sang phần còn đúng của `QC.md` (ca đồng thời, TC mồ côi, kịch bản kiểm NFR).
