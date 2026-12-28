# Changelog — minipower-review-backend-developer-dotnet

## 3.1.1 · 2026-12-23

- Quy ước tên folder workflow đổi sang `WF-yyyyMMddHHmm-slug` (timestamp UTC lúc tạo) thay cho số tuần tự (#37) — chỉ đổi câu chữ, không đổi output của lá.

## 3.1.0 · 2026-12-03

- Bảng finding §Output thêm cột `AC` (`{MOD}-AC-…` bị vi phạm; thiếu AC phủ → `gap AC`) (#25). Ví dụ bảng cập nhật.

## 3.0.1 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 3.0.0 · 2026-11-30

- `Vị trí` viết chuẩn (`{đường dẫn}#{ID}` hoặc `#§{số mục}`) để agent chính gộp góp ý trùng được — lượt review thật: ba vai nêu cùng chỗ bằng ba cách viết, không gộp được (ADR-047 5.R).
- Review theo vai chủ / vai tiêu thụ (ADR-047 QĐ-6, đợt 5). Workflow + nguyên tắc review diff trong SKILL.md dời sang `workflows/own-backend-code.md`, bốn tiêu chí `review_owns`: `rủi-ro-production` (bucket Critical cũ) · `checklist-dotnet` (`reference/dotnet-checklist.md` + `reference/jarvis-checklist.md`) · `đúng-layer` · `dùng-platform-trước`.
- `reference/jarvis-checklist.md`: mục *Layer & composition* và *Kiến trúc* dời vào dòng `đúng-layer`; dòng "scaffold / add module qua skill `*-dotnet`" dời vào `dùng-platform-trước`. `reference/dotnet-checklist.md`: thêm mục *Test* (luật "chỉ yêu cầu thêm test khi…" chuyển từ SKILL.md).
- Thêm hai workflow vai tiêu thụ theo `review_consumes`: `consume-sad` (SAD code được không — H4) · `consume-tc` (test chạy được trên API).
- Output đổi (major): bỏ các section Critical Issues / Suggestions / Best Practices / Summary (`merge-ready` / `needs changes` / `blocked`) → bảng góp ý `| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |`, mức phải sửa (Critical) / nên sửa (Suggestions) / ghi chú (Best Practices), dòng cuối đề xuất kết luận đạt / chưa đạt — người duyệt ký. Bỏ section Commit Message tuỳ chọn — soạn commit / MR message thuộc `minipower-vcs-gitlab`. `description` viết lại theo vai.

## 2.0.0 · 2026-11-30

- Đổi tên từ `minipower-backend-review-dotnet` (ADR-047 QĐ-1 — lá review mang tên vai đầy đủ). Ai gọi lá theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi đổi tên -->
- Tham chiếu tới lá telemetry / health check vừa gộp (ADR-047 QĐ-10, đợt 2) trỏ sang lá nhận `minipower-backend-observability-dotnet` (README § Telemetry · § Health check, `workflows/telemetry.md`, `providers/telemetry-redis`); nội dung không đổi.

## 1.1.1 · 2026-11-23

- Rút gọn `description` 111 → 153 ký tự: bỏ chi tiết thi hành, giữ từ khoá kích hoạt (A17).

## 1.1.0 · 2026-11-14

- Checklist: thêm 2 dòng — controller tự xử lý lỗi (`try`/`catch`, `throw`, trả lỗi tay) và service ném exception hệ thống cho lỗi nghiệp vụ ra API (500 lộ `ex.Message`). Trỏ convention § 3.1.
- Checklist: thêm dòng mã lỗi sai format Platform (5 chữ số, không trùng, đúng dải, implement `IErrorCode`). Trỏ convention § 14.1.

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
