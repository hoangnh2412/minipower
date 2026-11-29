# Changelog — minipower-backend-entityframework-dotnet

## 1.1.0 · 2026-11-30

- Nhận hai lá `minipower-backend-entityframework-dotnet-migration` + `minipower-backend-entityframework-dotnet-auto-migrate` (ADR-047 QĐ-10 — gộp theo sản phẩm đầu ra; đợt 2). Nội dung giữ nguyên chữ, chỉ dời chỗ: migration → `workflows/migration.md` (mục lục dự kiến đổi sang `workflows/migration-*` · `reference/migration-layout.md` để không trùng `workflows/add.md` sẵn có); auto migrate → `workflows/auto-migrate.md`. Ai gọi theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi gộp lá -->
- `description` nới để kích hoạt cả việc migration / `dotnet ef` / auto migrate; `SKILL.md` thêm hai dòng workflow vào bảng "Khi nào dùng workflow nào"; `README.md` thêm § Migration · § Auto migrate.
- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới.

### Lịch sử minipower-backend-entityframework-dotnet-migration (đã gộp) <!-- nhắc có chủ đích: tên cũ, bản ghi gộp lá -->

#### 1.0.1 · 2026-11-23

- Rút gọn `description` 425 → 339 ký tự: bỏ chi tiết thi hành, giữ từ khoá kích hoạt (A17).

#### 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).

### Lịch sử minipower-backend-entityframework-dotnet-auto-migrate (đã gộp) <!-- nhắc có chủ đích: tên cũ, bản ghi gộp lá -->

#### 1.0.1 · 2026-11-23

- Rút gọn `description` 171 → 243 ký tự: bỏ chi tiết thi hành, giữ từ khoá kích hoạt (A17).

#### 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
