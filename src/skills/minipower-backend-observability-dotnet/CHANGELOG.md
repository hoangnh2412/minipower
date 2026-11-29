# Changelog — minipower-backend-observability-dotnet

## 1.1.0 · 2026-11-30

- Nhận hai lá `minipower-backend-healthcheck-dotnet` + `minipower-backend-telemetry-dotnet` (ADR-047 QĐ-10 — gộp theo sản phẩm đầu ra; đợt 2). Nội dung giữ nguyên chữ, chỉ dời chỗ: telemetry → `workflows/telemetry.md` · `telemetry-init.md` · `telemetry-add.md` · `reference/telemetry.md` · `templates/telemetry-*` · `providers/telemetry-*`; health check → `workflows/health.md` · `health-init.md` · `health-add.md` · `health-ui.md` · `templates/health-*` · `providers/health-*`. Provider con đổi `name` thành `minipower-backend-observability-dotnet-{telemetry|health}-…`. Ai gọi theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi gộp lá -->
- `description` nới để kích hoạt cả việc telemetry / health check; `SKILL.md` thêm các dòng workflow mới vào bảng "Khi nào dùng workflow nào"; `README.md` thêm § Telemetry · § Health check.
- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới.

### Lịch sử minipower-backend-healthcheck-dotnet (đã gộp) <!-- nhắc có chủ đích: tên cũ, bản ghi gộp lá -->

#### 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).

### Lịch sử minipower-backend-telemetry-dotnet (đã gộp) <!-- nhắc có chủ đích: tên cũ, bản ghi gộp lá -->

#### 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
