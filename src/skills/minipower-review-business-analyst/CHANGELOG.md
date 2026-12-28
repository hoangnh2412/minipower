# Changelog — minipower-review-business-analyst

## 3.0.2 · 2026-12-23

- Quy ước tên folder workflow đổi sang `WF-yyyyMMddHHmm-slug` (timestamp UTC lúc tạo) thay cho số tuần tự (#37) — chỉ đổi câu chữ, không đổi output của lá.

## 3.0.1 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 3.0.0 · 2026-11-30

- `Vị trí` viết chuẩn (`{đường dẫn}#{ID}` hoặc `#§{số mục}`) để agent chính gộp góp ý trùng được — lượt review thật: ba vai nêu cùng chỗ bằng ba cách viết, không gộp được (ADR-047 5.R).
- Review theo vai chủ / vai tiêu thụ (ADR-047 QĐ-6, đợt 5). Workflow đổi tên theo khuôn `own-*`: `workflows/discovery.md` → `workflows/own-discovery.md` (`nguồn-có-thật` · `scope-không-nhảy-giải-pháp`) · `workflows/requirements.md` → `workflows/own-requirements.md` (`id-đúng-hệ` · `trace-uc-fr-ac` · `ac-đo-được` · `priority-đủ`). Ai trỏ tên workflow cũ phải đổi.
- Tiêu chí cũ "testable" gộp vào `ac-đo-được`; thêm `priority-đủ` theo `review_owns`. Mỗi tiêu chí một dòng: soát gì · cách kiểm / lệnh · mức mặc định.
- Thêm ba workflow vai tiêu thụ theo `review_consumes`: `consume-tc` (tc.md đúng nghiệp vụ) · `consume-design` (prototype đúng luồng UC) · `consume-nfr-shared` (NFR xuyên hệ thống đủ cho nghiệp vụ).
- Output đổi (major): bảng góp ý `| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |`, mức phải sửa / nên sửa / ghi chú, dòng cuối đề xuất kết luận đạt / chưa đạt — người duyệt ký. `description` viết lại theo vai.

## 2.0.1 · 2026-11-30

- README: câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).

## 2.0.0 · 2026-11-30

- Gộp hai lá `minipower-analyst-review` + `minipower-discovery-review` thành một lá (ADR-047 QĐ-1 — lá review mang tên vai đầy đủ; chỉ khác góc nhìn ⇒ một skill). Hai workflow: `workflows/discovery.md` (DOC-01/02/03) · `workflows/requirements.md` (SRS / FR / AC); tiêu chí của hai lá cũ giữ nguyên chữ, chỉ dời chỗ. Ai gọi theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi gộp lá -->
- Lịch sử bên dưới chép nguyên từ hai lá cũ.

## 1.0.0 · 2026-11-07 — `minipower-analyst-review` <!-- nhắc có chủ đích: tên cũ, bản ghi gộp lá -->

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).

## 1.0.0 · 2026-11-07 — `minipower-discovery-review` <!-- nhắc có chủ đích: tên cũ, bản ghi gộp lá -->

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
