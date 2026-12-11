# Changelog — minipower-work-report

## 2.5.0 · 2026-12-11

- 6 báo cáo phân tích mới (issue #15 P0+P1), bên cạnh `daily`/`weekly`/`monthly` cũ (giữ nguyên, không thay thế): `daily-meeting` (chi tiết đủ 5 phần + headline, target 28K–38K ký tự), `weekly-analysis`, `monthly-analysis`, `project-progress`, `product-progress`, `customer-progress` (ba bản sau on-demand).
- `reference/report-sections.md` mới — định nghĩa section dùng chung cho 6 báo cáo (nguồn dữ liệu, format output), tránh chép lại ở từng workflow.
- Mô hình **Sản phẩm → Dự án ← Khách hàng**: `memory/tasks-config/customers.json` (mới, tuỳ chọn) khai `products[]` + `customers[].subscriptions[]`. Không có file ⇒ các section cần góc nhìn khách/sản phẩm bỏ qua, báo cáo khác vẫn chạy.
- `memory/tasks-config/report-config.json` (mới, tuỳ chọn) — bật/tắt section, `worklog_max_words`, `strip_commit_hash`, `target_chars`, `output`, `compare_previous` theo từng loại báo cáo. Không có file ⇒ dùng default nêu trong từng workflow.
- Provider-agnostic: 6 workflow gọi lá kênh qua tên mặt (`minipower-tasks-{provider}`), không hardcode provider.

## 2.4.1 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 2.4.0 · 2026-11-30

- Mục mới `Sổ link` cuối mọi bản (ADR-047, rà sổ link của PM): chạy `docgraph:links` ở gốc dự án (`npm run docgraph:links`; dự án khách `node .minipower/core/docgraph/bin/links.js`; MCP `docgraph_links`), chép cảnh báo theo 8 tiêu chí, nhóm theo vai `added_by`. Chỉ cảnh báo, không chặn, không mở URL. Không có `assets/links/` ⇒ `chưa có sổ link`. Cách gọi và khuôn: `reference/links.md`.
- `description` ngắn lại (361 → 316 ký tự): thêm "sổ link", gộp câu nhắc nguyên tắc theo vai.
- README ghi rõ lá `work-*` đang nằm ngoài bộ cài (`install_exclude_prefixes`, ADR-046 Todo).

## 2.3.1 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 2.3.0 · 2026-11-21

- Hai vai khi nhắc nguyên tắc. Quản lý (`branch_of` null hoặc `oversight`): ghi comment nhắc thành viên trên ticket. Thành viên: nhắc chính người đang hỏi trong bản báo cáo, không ghi lên ticket.
- Raise vấn đề phải là ticket Support, tiêu đề bắt đầu bằng `[Vấn đề]`. Mỗi vấn đề có một comment thống nhất trên ticket đó, chứa tag `[Kết luận]`.

## 2.2.0 · 2026-11-21

- Nguyên tắc chat trên ticket và chat trong thread là việc của thành viên trong team.
- Đọc 10 comment cuối, thấy comment lệch nguyên tắc thì ghi một comment trên ticket nhắc lại đúng hai câu. Không nêu tên, không nhận xét. Lời nhắc đã có trong 10 comment thì không ghi lại.

## 2.1.0 · 2026-11-21

- Chat trên ticket (comment không có reply): raise vấn đề và chốt vấn đề. Thống nhất và xác nhận chỉ lấy ở đây.
- Chat trong thread (comment có reply): trao đổi chi tiết. Không lấy raise hay chốt từ thread.

## 2.0.0 · 2026-11-21

- Đổi khuôn ba bản ngày / tuần / tháng. Cùng ba mục: Milestone và Release sắp đến hạn kèm việc phát sinh, Story / Bug / Support cập nhật trong kỳ, ticket chậm deadline.
- Đọc đúng thứ tự khóa `type_map`: `milestone` → `release` → `story` → `bug` → `support`.
- Mỗi ticket trong bản có đủ Dự án, PIC, Assign, StartDate, EndDate, Loại. Thiếu thì ghi `thiếu`.
- Story, Bug, Support cập nhật trong kỳ: tóm tắt từ 10 comment mới nhất. Có vấn đề thì ghi đã thấy thống nhất và xác nhận trong các comment đó hay chưa.
- Chậm deadline khi `due` đã qua và chưa hoàn thành. Lý do chỉ lấy từ `field_roles.note`; trống thì ghi `chưa có`.
- Bỏ đếm ticket, đếm trạng thái, đoạn tóm tắt và mọi câu nhận xét.

## 1.0.0 · 2026-11-15

- Lá mới theo [ADR-046](../../../issues/archive/ADR-046-2026-11-15-tang-nghiep-vu-work-tren-la-kenh-tasks.md) QĐ-2. Soạn báo cáo có khuôn từ dữ liệu board; chỉ đọc.
- Ba workflow với ba trục khác nhau: `daily` (việc cần hành động hôm nay) · `weekly` (gom theo mốc, nhiều dự án) · `monthly` (một người, đếm theo ngày đóng).
- **Không tự chạy theo lịch** — Minipower không phải nơi chạy nền (ADR-022 QĐ-1). Nhịp đến từ bên ngoài; lá này chỉ soạn một bản khi được gọi.
- Bốn luật giữ báo cáo dùng được: có mốc thời gian · nêu thay đổi so với kỳ trước · không suy diễn nguyên nhân · mục rỗng ghi "không có" thay vì bịa cho đầy.
- Dựng khung cho ba nhu cầu báo cáo định kỳ ở issue #15.
