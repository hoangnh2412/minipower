# Changelog — minipower-review-quality-control

## 3.0.2 · 2026-12-23

- Quy ước tên folder workflow đổi sang `WF-yyyyMMddHHmm-slug` (timestamp UTC lúc tạo) thay cho số tuần tự (#37) — chỉ đổi câu chữ, không đổi output của lá.

## 3.0.1 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 3.0.0 · 2026-11-30

- `Vị trí` viết chuẩn (`{đường dẫn}#{ID}` hoặc `#§{số mục}`) để agent chính gộp góp ý trùng được — lượt review thật: ba vai nêu cùng chỗ bằng ba cách viết, không gộp được (ADR-047 5.R).
- Review theo vai chủ / vai tiêu thụ (ADR-047 QĐ-6, đợt 5). Hai tiêu chí cũ ("TEST có trỏ AC", "không đánh pass giả") thành dòng của workflow vai chủ: `workflows/own-tc.md` (`mỗi-ac-có-test-tự-động` · `ca-âm-ca-biên`) · `workflows/own-autotest.md` (`test-chạy-trong-ci` · `không-pass-giả`) — đủ bốn slug `review_owns`, mỗi dòng có cách kiểm / lệnh và mức mặc định.
- Thêm hai workflow vai tiêu thụ theo `review_consumes`: `consume-ac` (AC tự động hoá được — H5) · `consume-code` (code testable).
- Output mới (major): bảng góp ý `| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |`, mức phải sửa / nên sửa / ghi chú, dòng cuối đề xuất kết luận đạt / chưa đạt — người duyệt ký. `description` viết lại theo vai.

## 2.0.1 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `review` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).

## 2.0.0 · 2026-11-30

- Đổi tên từ `minipower-qa-review` (ADR-047 QĐ-1 — lá review mang tên vai đầy đủ). Ai gọi lá theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi đổi tên -->

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
