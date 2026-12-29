---
id: "{MOD}-UC-NNN"
kind: UC
module: "{MOD}"
feature: "{feature-slug}"
version: 0.1.0
status: draft
traces:
  refines:
    - "{MOD}-BR-NNN"
---

# {MOD}-UC-NNN — {Tên use case}

> Khung feature theo DOC-05 (`DOC-05-use-cases.md` trong thư mục templates của minipower). Vai viết: `business-analyst`. Nhiều use case trong cùng feature → thêm mục `### {MOD}-UC-NNN` bên dưới.

## 1. Danh mục tác nhân

| Actor ID | Tên | Mô tả | Loại (Primary / Secondary / System) |
|----------|-----|-------|--------------------------------------|
| | | | Primary |

> **Actor không nhất thiết là người.** FR chạy nền (đồng bộ định kỳ, ghi nhật ký tuân thủ, tự huỷ
> theo thời gian) vẫn phải có use case — actor Loại `System`, không phải "không có actor". Chuẩn
> hoá ba tên để mọi feature gọi giống nhau:
>
> | Actor | Khi nào dùng | Ví dụ |
> |-------|--------------|-------|
> | **Bộ hẹn giờ** | Việc chạy theo lịch | Tự huỷ đơn chờ thanh toán quá hạn |
> | **Phần mềm ngoài** | Hệ thống khác gọi sang | Phần mềm kế toán đẩy tồn kho sang |
> | **Sự kiện nội bộ** | Việc này kích hoạt việc kia | Đơn chuyển trạng thái giao hàng → gửi thông báo |
>
> Actor chính Loại `System` ⇒ **bắt buộc** điền `Trigger` (cái gì kích hoạt, bao lâu một lần) và
> mục **Luồng ngoại lệ** (chạy hỏng thì sao) ở mục 4. Ví dụ:
>
> | UC ID | Tên | Actor chính | Loại | Trigger |
> |-------|-----|--------------|------|---------|
> | `ORD-UC-090` | Tự huỷ đơn chờ thanh toán quá hạn | Bộ hẹn giờ | System | Mỗi giờ, quét đơn `chờ thanh toán` tạo > 48 giờ |
>
> Đặc tả đầy đủ (luồng ngoại lệ, postconditions…) — xem ví dụ ở `DOC-05-use-cases.md`.

## 2. Danh sách use case

| UC ID | Tên | Actor chính | Priority | Trace (BR/FR) |
|-------|-----|-------------|----------|---------------|
| {MOD}-UC-NNN | | | Must | |

## 3. Sơ đồ use case (tùy chọn)

_(điền nếu cần)_

## 4. Đặc tả use case (Fully Dressed)

_(điền — actor, tiền điều kiện, luồng chính, luồng thay thế, ngoại lệ, hậu điều kiện)_

## 5. Tóm tắt use case (Casual — cho UC đơn giản)

_(điền nếu UC đơn giản)_
