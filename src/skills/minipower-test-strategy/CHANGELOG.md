# Changelog — minipower-test-strategy

## 3.0.3 · 2026-12-23

- Quy ước tên folder workflow đổi sang `WF-yyyyMMddHHmm-slug` (timestamp UTC lúc tạo) thay cho số tuần tự (#37) — chỉ đổi câu chữ, không đổi output của lá.

## 3.0.2 · 2026-12-03

- §Tự kiểm thêm bullet: mọi dòng catalog TC có cột `AC` trỏ đúng `{MOD}-AC-…` — dòng thiếu = gap (#25).

## 3.0.1 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 3.0.0 · 2026-11-30

- Viết lại cho kiểm thử tự động (vai `quality-control` chỉ kiểm thử tự động — ADR-047). Đổi output, consumer phải đổi theo:
  - ID test case `{MOD}-TC-NNN` theo khuôn DOC-16 — không còn id `TEST`.
  - `docs/{module}/{feature}/tc.md`: catalog thêm cột `AC` và `Test tự động` (`{file}#{TC ID}` dưới `autotest/`); frontmatter `traces.tests` liệt kê AC; `Trạng thái` lấy từ CI.
  - File bước `NN-test.md`: lần chạy CI, TC đỏ và vai nhận, ca chờ người duyệt quyết.
- Hai workflow: `strategy` (tầng unit / API / UI / hiệu năng — DEV viết unit, QC viết API / UI / hiệu năng; lệnh chạy; môi trường) · `test-case` (AC → TC → test tự động → kết quả CI).
- Luật: mỗi AC Must ≥ 1 TC, mỗi TC một test chạy trong CI, ca âm / ca biên, không pass giả. Ca không tự động được: ghi lý do + đề xuất, người duyệt quyết.
- Tiêu chí review trỏ sang `minipower-review-quality-control` (`own-tc` · `own-autotest`), không chép.
- `description` ngắn lại (138 → 137 ký tự).
- Bảng *Tầng test* (dọn trước 6.R): tầng hiệu năng ghi Layer `PERF` (khớp `business-glossary` §6) thay "Layer theo đường gọi"; cột `AC` trỏ thêm `{MOD}-NFR-…` có ngưỡng.

## 2.0.1 · 2026-11-30

- README: dòng "Atomic pack" → lá đơn lẻ, loại việc `test` (ADR-047 QĐ-1 — không còn pack); câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).

## 2.0.0 · 2026-11-30

- Đổi tên từ `minipower-qa-strategy` (ADR-047 QĐ-1 — tên theo loại việc). Ai gọi lá theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi đổi tên -->

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
