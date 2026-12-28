# Changelog — minipower-review-solution-architect

## 3.0.2 · 2026-12-23

- Quy ước tên folder workflow đổi sang `WF-yyyyMMddHHmm-slug` (timestamp UTC lúc tạo) thay cho số tuần tự (#37) — chỉ đổi câu chữ, không đổi output của lá.

## 3.0.1 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 3.0.0 · 2026-11-30

- `Vị trí` viết chuẩn (`{đường dẫn}#{ID}` hoặc `#§{số mục}`) để agent chính gộp góp ý trùng được — lượt review thật: ba vai nêu cùng chỗ bằng ba cách viết, không gộp được (ADR-047 5.R).
- Review theo vai chủ / vai tiêu thụ (ADR-047 QĐ-6, đợt 5). Bốn chiều trong SKILL.md tách thành workflow vai chủ, chữ tiêu chí giữ nguyên: chiều View → `workflows/own-sad.md` (`view-4+1-nhất-quán` · `component-trace-fr`) · ADR → `own-adr.md` (`adr-đủ-header`) · ERD → `own-erd.md` (`erd-theo-khung`) · API → `own-api.md` (`api-contract-theo-khung`).
- Thêm `own-db-strategy.md` cho phần thiết kế dữ liệu nhận từ DBA cũ (`index-partition-có-lý-do` · `retention-trỏ-nfr`).
- Thêm bốn workflow vai tiêu thụ theo `review_consumes`: `consume-fr-nfr` (khả thi — H2) · `consume-code` (lệch kiến trúc) · `consume-ef-migration` (khớp ERD + chiến lược index) · `consume-ops-db` (khớp chiến lược).
- Bỏ luật "một subagent / chiều": fan-out nay là một subagent / vai, agent chính gộp góp ý trùng theo `Vị trí`.
- Output đổi (major): bảng góp ý `| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |`, mức phải sửa / nên sửa / ghi chú, dòng cuối đề xuất kết luận đạt / chưa đạt — người duyệt ký. `description` viết lại theo vai.

## 2.0.2 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `review` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).

## 2.0.1 · 2026-11-30

- Đường dẫn convention riêng của dự án và prompt mẫu trỏ theo cây dự án docgraph (`docs/_governance/`, `docs/{module}/{feature}/sad.md`) — ADR-047 đợt 3; tiêu chí không đổi.

## 2.0.0 · 2026-11-30

- Đổi tên từ `minipower-architecture-review` (ADR-047 QĐ-1 — lá review mang tên vai đầy đủ). Ai gọi lá theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi đổi tên -->
- Tách chiều **Bảo mật thiết kế** sang lá mới [minipower-review-devsecops](../minipower-review-devsecops/SKILL.md) — năm chiều còn bốn (view · ADR · ERD · API); `description` bỏ «kiểm bảo mật thiết kế», thêm «không bảo mật thiết kế».

## 1.1.0 · 2026-11-14

- Chiều **API**: `code` theo format mã lỗi Platform (5 chữ số, dải Platform `9xxxx` / sản phẩm khối 10.000 / `99xxx` bọc HTTP status) thay họ `{MOD}-VAL-` / `-BR-` / `-API-` / `SYS-`. Template DOC-12 *Phản hồi lỗi chuẩn* cập nhật cùng.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
