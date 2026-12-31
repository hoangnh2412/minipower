# Changelog — minipower-agent-project-manager

## 1.4.0 · 2026-12-31

- Phần cứng sinh lại: nhận ba tài liệu điều hướng gốc dự án — `README.md` · `FAQ.md` · `INIT.md` (#56). Trước đó không vai nào sở hữu, nên việc hợp lệ bị `role-write-guard` chặn (vai là chặn-mặc-định). Ba file này đồng thời nằm trong `main_agent_writes`: hai tầng độc lập — agent chính ghi được, PM là vai chịu trách nhiệm nội dung.
- `docs/_governance/**` tách thành khai tường minh: PM giữ `docs-convention.md` · `doc-versioning.md` · `lessons.md`; `business-glossary.md` chuyển sang `business-analyst`. Chủ dự án chốt 2026-12-31: *"PM chịu trách nhiệm quản lý chung, các quy ước đặc thù của kỹ thuật hoặc BA, QC thì phân bổ cho từng vai"*. Khai bằng glob thì từ điển khớp cả hai vai và luật C5 `doc-no-owner` báo *"chủ sở hữu phải là một"*; hệ quả đã chấp nhận: file governance mới chưa khai chủ sẽ bị C5 báo, buộc người thêm file phải chọn chủ.
- Luật chung sinh lại: thêm *"Sửa file bằng tool sửa file, KHÔNG bằng lệnh shell"* (#69) — **luật mềm**, cổng máy để sau.
- `AGENTS.md` và `CLAUDE.md` **không** giao vai nào, nhưng vào `main_agent_writes` — chủ dự án chốt 2026-12-31: *"các file gốc của dự án thì agent chính được đọc, ghi"*. Khác `.minipower/core/**` (khoá với mọi caller): ở đây chỉ agent vai bị chặn-mặc-định, vì quy ước làm việc không thuộc phạm vi một vai nào (#56).

## 1.3.0 · 2026-12-31

- Phần cứng sinh lại: thêm vùng ghi `workflows/*/??-selfcheck.md` và `workflows/*/??-evident.md` (#52). Khuôn `TPL-workflow.yaml` vốn đã giao hai bước kiểm này cho PM, nhưng không mẫu `writes` nào khớp ⇒ giao bước cho agent PM thật thì `role-write-guard` chặn ghi chính file bằng chứng của bước (vai là chặn-mặc-định). Chủ dự án chốt 2026-12-31: hai bước kiểm thuộc PM vì cùng làn quản trị tiến trình với `??-plan.md` / `??-deliver-docs.md`; `quality-control` giữ phạm trù chất lượng sản phẩm.

## 1.2.0 · 2026-12-23

- Phần cứng sinh lại: thêm dòng `must_read` — quy ước phải đọc trước khi ghi (WRK-005 · #50). Quy ước thư mục workflow đổi sang `WF-yyyyMMddHHmm-slug` (giờ UTC), `id` ≡ tiền tố folder (WRK-005 · #37).

## 1.1.0 · 2026-12-01

- Luật chung: `done` nghĩa là đã có bằng chứng — xong bước, agent vai ghi mục `## Bằng chứng` vào file bước `NN-name.md` rồi mới báo về; agent chính (không phải agent vai) đánh `done`. `workflow:check` và hook `workflow-gate` chặn bước `done` thiếu bằng chứng.

## 1.0.3 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 1.0.2 · 2026-11-30

- Luật chung: đi chuỗi xuống (UC → FR → AC → TC) dùng `docgraph_impact`, đi lên dùng `docgraph_chain` (cạnh trace đi từ artifact khai `traces` lên artifact nó dựa vào — `convention.md` § Chiều trace); `minipower-meeting-note` vào dòng skill dùng chung.
- Luật chung sinh lại từ `_common.md` (ADR-047 đợt 6, task 6.3): mục *Trước mỗi việc* có câu chuẩn đọc mục `open` trong `memory/agents/{vai}/lessons.md` của vai mình (và `platform-gaps.md` nếu là vai kỹ thuật), trước cả skill; thêm câu cần skill chưa cài (skill tuỳ chọn theo provider) → nói rõ với người, không tự làm thay; mục *Bài học khi chưa kịp sửa skill* nêu ai ghi và dòng `Đã đưa vào skill: chưa — issue #NNN`.
- Bảng Phần cứng sinh lại (ADR-047 đợt 6, task 6.1 · 6.2): lá kênh `minipower-tasks-openproject` · `minipower-tasks-lark` · `minipower-tasks-github` · `minipower-chat-lark` · `minipower-docs-outline` chuyển từ *Skill* sang dòng mới *Skill tuỳ chọn* — chỉ cài khi `memory/profile.json` khớp provider (`roles[].skills_optional`, QĐ-10); `minipower-meeting-note` bỏ khỏi *Skill dự kiến* — lá đã có, cài kèm mọi agent (`agent_shared_prefixes`).
- Luật chung sinh lại từ `_common.md` (ADR-047 đợt 6, dọn trước 6.R): bảng MCP — `docgraph_check` kiểm *ID khai trùng / file không index được* (bỏ chữ "ID sai" — không máy nào kiểm); sửa xong file trong `docs/` → gọi `docgraph_index` không tham số (luôn index lại toàn bộ — bỏ `{file}`).
- Mục *Skill* (phần lời): lá kênh tách dòng, ghi rõ tuỳ chọn theo provider (QĐ-10) — `minipower-tasks-openproject` · `-lark` · `-github` theo `tasks_provider`, `minipower-chat-lark` khi `chat_provider: lark`, `minipower-docs-outline` khi `docs_provider: outline`.

## 1.0.1 · 2026-11-30

- Bảng Phần cứng sinh lại (ADR-047 đợt 5): `review_consumes` in dạng có cấu trúc — mỗi phần tử `` `id` — check · `glob` `` (nguồn `rules.json → roles[].review_consumes`); nghĩa không đổi.

## 1.0.0 · 2026-11-30

- Phiên bản đầu (ADR-047 đợt 4, task 4.1): `AGENT.md` — phần cứng sinh từ `rules.json → roles`, luật chung sinh từ `_common.md`, 12 mục chuẩn từ nháp 12 vai.
- `README.md` gộp hub `pm` cũ + bảng `minipower-doc-*` của hub `support` cũ (lá đã chuyển sang PM); mang sang phần còn đúng của `PM.md` (ước lượng gắn giả định, đường găng, rubric độ phức tạp).
