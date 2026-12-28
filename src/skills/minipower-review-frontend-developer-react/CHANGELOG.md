# Changelog — minipower-review-frontend-developer-react

## 3.1.1 · 2026-12-23

- Quy ước tên folder workflow đổi sang `WF-yyyyMMddHHmm-slug` (timestamp UTC lúc tạo) thay cho số tuần tự (#37) — chỉ đổi câu chữ, không đổi output của lá.

## 3.1.0 · 2026-12-03

- Bảng finding §Output thêm cột `AC` (`{MOD}-AC-…` bị vi phạm; thiếu AC phủ → `gap AC`) (#25). Ví dụ bảng cập nhật.

## 3.0.1 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 3.0.0 · 2026-11-30

- `Vị trí` viết chuẩn (`{đường dẫn}#{ID}` hoặc `#§{số mục}`) để agent chính gộp góp ý trùng được — lượt review thật: ba vai nêu cùng chỗ bằng ba cách viết, không gộp được (ADR-047 5.R).
- Review theo vai chủ / vai tiêu thụ (ADR-047 QĐ-6, đợt 5). Workflow + nguyên tắc review diff trong SKILL.md dời sang `workflows/own-frontend-code.md`, bốn tiêu chí `review_owns`: `hooks-effect-async` · `checklist-react` · `luật-kit-platform-core` · `dùng-platform-trước`.
- Checklist React / TypeScript trong SKILL.md dời nguyên chữ sang `reference/react-checklist.md` (mục *Hooks & effect* · *Bất đồng bộ* thuộc `hooks-effect-async`, mục còn lại thuộc `checklist-react`); luật "chỉ yêu cầu thêm test khi…" vào mục *Test* của file đó.
- `reference/kit-checklist.md`: hai dòng "sửa source page của kit thay vì slot / callback / controlled" và "tự viết dialog / toast / phân trang khi kit đã có" dời vào dòng `dùng-platform-trước`.
- Thêm hai workflow vai tiêu thụ theo `review_consumes`: `consume-design` (prototype hiện thực được bằng kit) · `consume-api` (API contract đủ cho UI — H4).
- Output đổi (major): bỏ các section Critical Issues / Suggestions / Best Practices / Summary (`merge-ready` / `needs changes` / `blocked`) → bảng góp ý `| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |`, mức phải sửa (Critical) / nên sửa (Suggestions) / ghi chú (Best Practices), dòng cuối đề xuất kết luận đạt / chưa đạt — người duyệt ký. Bỏ section Commit Message tuỳ chọn — soạn commit / MR message thuộc `minipower-vcs-gitlab`. `description` viết lại theo vai.

## 2.0.1 · 2026-11-30

- Sửa link: hub theo vai `src/core/docs/hubs/*.md` đã gộp về README agent `src/agents/minipower-agent-*/README.md` (ADR-047 đợt 4); nội dung không đổi.

## 2.0.0 · 2026-11-30

- Đổi tên từ `minipower-frontend-review-react` (ADR-047 QĐ-1 — lá review mang tên vai đầy đủ). Ai gọi lá theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi đổi tên -->

## 1.1.0 · 2026-11-13

- Checklist *Dữ liệu & hiển thị*: thêm dòng "FE bọc lại lỗi backend", trỏ convention § 5.1.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
