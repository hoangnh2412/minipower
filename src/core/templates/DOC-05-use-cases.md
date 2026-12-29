# DOC-05 — Kịch bản sử dụng (Use Cases)

| Phiên bản | Ngày | Tác giả | Trạng thái |
|-----------|------|---------|------------|
| 0.1 | YYYY-MM-DD | | Draft |

**Tiêu chuẩn tham khảo:** UML Use Case; Cockburn (Fully Dressed / Casual).

---

## 1. Danh mục tác nhân

| Actor ID | Tên | Mô tả | Loại (Primary / Secondary / System) |
|----------|-----|-------|--------------------------------------|
| ACT-001 | | | Primary |

> **Actor không nhất thiết là người.** Chuỗi trace `FR → UC → BRQ → nguồn` không được đứt chỉ vì
> FR chạy nền, không ai thao tác — actor Loại `System` (cột *Loại* trên) là actor hợp lệ. Chuẩn
> hoá ba tên để mọi module gọi giống nhau:
>
> | Actor | Khi nào dùng | Ví dụ use case |
> |-------|--------------|-----------------|
> | **Bộ hẹn giờ** | Việc chạy theo lịch | "Tự huỷ đơn chờ thanh toán quá hạn" |
> | **Phần mềm ngoài** | Hệ thống khác gọi sang | "Phần mềm kế toán đẩy tồn kho sang" |
> | **Sự kiện nội bộ** | Việc này kích hoạt việc kia | "Đơn chuyển trạng thái giao hàng → gửi thông báo" |
>
> UC có actor chính Loại `System` ⇒ **bắt buộc** điền hai thứ ở mục 4 bên dưới: `Trigger` (cái gì
> kích hoạt, bao lâu một lần) và **Luồng ngoại lệ** (chạy hỏng thì sao — việc chạy nền hỏng âm
> thầm, không ai biết, là sự cố hay gặp nhất). Ví dụ đầy đủ: mục 4a.

## 2. Danh sách use case

| UC ID | Tên | Actor chính | Priority | Trace (BRQ/FR) |
|-------|-----|-------------|----------|----------------|
| UC-001 | | | Must | |

## 3. Sơ đồ use case (tùy chọn)

```text
[Actor] ──► (UC-001 Tên use case)
                │
                ▼ include / extend
            (UC-002 ...)
```

## 4. Đặc tả use case (Fully Dressed)

### UC-[ID] — [Tên]

| Mục | Nội dung |
|-----|----------|
| **ID** | UC-xxx |
| **Tên** | |
| **Actor chính** | |
| **Actor phụ** | |
| **Mục tiêu** | [Giá trị nghiệp vụ] |
| **Preconditions** | |
| **Postconditions (success)** | |
| **Postconditions (failure)** | |
| **Trigger** | _(bắt buộc nếu actor chính Loại `System`)_ |
| **Frequency** | |

#### Luồng chính (Basic Path)

| Step | Actor | Hành động |
|------|-------|-----------|
| 1 | | |
| 2 | Hệ thống | |

#### Luồng thay thế

| ID | Điều kiện | Steps |
|----|-----------|-------|
| AF-1 | | |

#### Luồng ngoại lệ

> Bắt buộc có ≥ 1 dòng nếu actor chính Loại `System` — "chạy hỏng thì sao" là câu hay bị bỏ trống
> nhất ở UC chạy nền.

| ID | Điều kiện | Steps | Kết quả |
|----|-----------|-------|---------|
| EF-1 | | | Error message / rollback |

#### Quy tắc nghiệp vụ

| BR ID | Áp dụng tại step |
|-------|------------------|
| BR-001 | Step 3 |

#### Truy vết

| FR ID | Ghi chú |
|-------|---------|
| FR-001 | |

### 4a. Ví dụ — UC chạy nền (actor Loại `System`)

#### ORD-UC-090 — Tự huỷ đơn chờ thanh toán quá hạn

| Mục | Nội dung |
|-----|----------|
| **ID** | ORD-UC-090 |
| **Tên** | Tự huỷ đơn chờ thanh toán quá hạn |
| **Actor chính** | Bộ hẹn giờ (Loại: System) |
| **Actor phụ** | — |
| **Mục tiêu** | Giải phóng tồn kho giữ chỗ của đơn không thanh toán, tránh tồn kho ảo |
| **Preconditions** | Đơn ở trạng thái `chờ thanh toán` |
| **Postconditions (success)** | Đơn chuyển trạng thái `đã huỷ`, tồn kho giữ chỗ được trả lại |
| **Postconditions (failure)** | Đơn giữ nguyên trạng thái, lỗi được ghi nhật ký cho người vận hành |
| **Trigger** | Mỗi giờ, quét đơn `chờ thanh toán` tạo > 48 giờ |
| **Frequency** | Mỗi giờ (cron) |

##### Luồng chính (Basic Path)

| Step | Actor | Hành động |
|------|-------|-----------|
| 1 | Bộ hẹn giờ | Kích hoạt job quét đơn mỗi giờ |
| 2 | Hệ thống | Tìm đơn `chờ thanh toán` tạo hơn 48 giờ |
| 3 | Hệ thống | Chuyển từng đơn sang trạng thái `đã huỷ`, trả lại tồn kho giữ chỗ |
| 4 | Hệ thống | Ghi nhật ký số đơn đã huỷ |

##### Luồng ngoại lệ

| ID | Điều kiện | Steps | Kết quả |
|----|-----------|-------|---------|
| EF-1 | Job quét lỗi giữa chừng (vd mất kết nối DB) | Dừng job, không huỷ dở dang | Ghi nhật ký lỗi, cảnh báo người vận hành, job chạy lại ở lượt kế tiếp |

##### Truy vết

| FR ID | Ghi chú |
|-------|---------|
| ORD-FR-055 | Tự huỷ đơn chờ thanh toán quá hạn |

Chuỗi trace khép kín như mọi UC khác: `ORD-FR-055 → ORD-UC-090 → ORD-BRQ-007 → MTG-…`.

## 5. Tóm tắt use case (Casual — cho UC đơn giản)

| UC ID | Actor | Mô tả 1 câu |
|-------|-------|-------------|
| UC-00x | | |
