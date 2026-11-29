# Changelog — minipower-review-backend-developer-dotnet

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
