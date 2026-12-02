# Khung đọc kiến trúc TOGAF 4 tầng

Khung đọc kiến trúc theo TOGAF, viết cho người **không phải kiến trúc sư** — BA, PM, người mới tham gia dự án — để hiểu vì sao có module này, vì sao có bảng/API đó, không cần đọc code.

Tài liệu tham khảo (knowledge base), không phải skill. Dùng khi giải thích kiến trúc một dự án cụ thể, hoặc khi review SAD/ADR cần kiểm tra trace đủ 4 tầng.

---

## 1. Khung 4 tầng

```
┌─────────────────────────────────────────────────────────────┐
│  1. Business Capability                                     │  Doanh nghiệp CẦN gì?
│     (năng lực nghiệp vụ)                                    │  (ổn định, ít thay đổi)
├─────────────────────────────────────────────────────────────┤
│  2. Business Process                                        │  Các năng lực PHỐI HỢP thế nào?
│     (chuỗi giá trị xuyên suốt, value stream)                │  (chuỗi giá trị xuyên suốt)
├─────────────────────────────────────────────────────────────┤
│  3. Business Application                                    │  MODULE nào cung cấp năng lực?
│     (phần mềm / module nghiệp vụ)                           │  (phần mềm, có thể thay đổi)
├─────────────────────────────────────────────────────────────┤
│  4. Technical Module                                        │  CODE nào hiện thực hoá module?
│     (project, schema DB, API cụ thể)                        │  (code, DB schema, API)
└─────────────────────────────────────────────────────────────┘
```

**Nguyên tắc sống còn:** mỗi tầng độc lập tương đối với tầng dưới. Doanh nghiệp cần một năng lực dù dùng .NET hay Java. Một module tồn tại vì doanh nghiệp cần năng lực đó, không phải vì cần thêm một project kỹ thuật.

---

## 2. Tầng 1 — Business Capability

### Định nghĩa

Capability = điều doanh nghiệp **có thể làm**, bất kể ai làm, phần mềm nào hỗ trợ, hay quy trình chạy ra sao. Capability ổn định — tổ chức thay đổi, phần mềm thay đổi, nhưng năng lực cốt lõi (vd. "quản lý nhân sự") vẫn cần thiết.

### Cách xác định

1. Từ mục tiêu kinh doanh, hỏi "để đạt mục tiêu này, doanh nghiệp cần **LÀM ĐƯỢC** gì?"
2. Phân rã 3 cấp:
   - **L1 — Domain:** nhóm năng lực lớn (vd. "Quản trị nhân lực")
   - **L2 — Capability:** năng lực cụ thể, có owner, có data (vd. "Quản lý hồ sơ nhân sự")
   - **L3 — Function:** hành động (vd. "Tạo hồ sơ", "Chốt thử việc")
3. Gán ownership — năng lực này thuộc bộ phận nào trong doanh nghiệp?

### Câu phân xử

| Test | Nếu "Có" | Nếu "Không" |
|---|---|---|
| "Nếu không có năng lực này, doanh nghiệp mất khả năng gì?" | Đây là capability thật | Có thể chỉ là feature phụ trợ |
| "Năng lực này tồn tại độc lập với phần mềm?" | Đúng là capability | Có thể là technical concern (cache, audit...) |
| "Có một người/bộ phận chịu trách nhiệm chính?" | Gán owner được | Capability quá rộng, cần tách |

Bản đồ năng lực (capability map) **không có tên module nào** — đó mới đúng là Business Capability. Tên module chỉ xuất hiện ở tầng 3.

---

## 3. Tầng 2 — Business Process

### Định nghĩa

Process = chuỗi các bước xuyên qua nhiều capability, biến đổi đầu vào thành kết quả có giá trị cho stakeholder.

### Cách xác định

1. Từ Capability Map, hỏi "để tạo ra giá trị, các năng lực này phối hợp theo **trình tự** nào?"
2. Vẽ **Value Stream** — chuỗi từ trigger đến kết quả kinh doanh
3. Tại mỗi điểm **chuyển giao** giữa 2 capability, xác định:
   - Dữ liệu gì chảy qua?
   - Ai ra quyết định?
   - Sự kiện nào trigger bước tiếp?
4. Mỗi điểm chuyển giao = một **integration point** (dùng ở tầng 3–4)

### Ví dụ minh hoạ — value stream "Bán hàng → Thu tiền"

> Viết bằng **tên năng lực**, chưa gán tên module — việc gán module + pattern giao tiếp làm ở tầng 3.

```
[Khách hàng có nhu cầu]
    │
    ▼
[Lập báo giá]  ← chọn sản phẩm/dịch vụ, giá, số lượng
    │
    ▼
[Chốt đơn bán]  ← gắn hợp đồng (nếu có)
    │
    ├──→ [Xuất kho] (nếu có hàng vật lý)
    │
    ▼
[Gửi yêu cầu xuất hoá đơn]  ← duyệt
    │
    ▼
[Phát hành hoá đơn + ghi công nợ phải thu]
    │
    ▼
[Thu tiền → phân bổ → ghi nhận doanh thu]
```

Mỗi ô `[…]` là một **activity**. Mỗi mũi tên `→` giữa hai capability khác nhau là một **integration point** — chính những chỗ này mà tầng 3 phải quyết "ai gọi ai."

---

## 4. Tầng 3 — Business Application

### Định nghĩa

Application = module phần mềm cung cấp một hoặc nhiều capability. Đây là chỗ **module cụ thể** xuất hiện.

### Cách xác định

1. Lấy Capability Map (tầng 1), gán **MỖI capability cho ĐÚNG MỘT module**
2. Lấy Business Process (tầng 2), map **MỖI activity vào module** chịu trách nhiệm
3. Tại mỗi integration point, xác định:
   - Module nào là **Owner** (sở hữu dữ liệu/hành động)?
   - Module nào là **Consumer** (gọi/đọc)?
   - Giao tiếp bằng gì? (R = Request/Response · C = Command · E = Domain Event)
4. Kiểm tra:
   - Không có capability **mồ côi** (không module nào phục vụ)
   - Không có module **mồ côi** (không phục vụ capability nào)

### Ví dụ minh hoạ — Integration Map một đoạn value stream

> Gán **tên module + pattern** vào từng bước. Mỗi mũi tên có kiểu giao tiếp: **Command** (ghi dữ liệu), **Event** (phản ứng), **Read** (chỉ đọc).

```
[SAL] Lập báo giá
  │── data: Quotation, QuotationLine
  │── Read ──→ [MDM] Product catalog
  │── Read ──→ [PTY] Party info (tên KH, địa chỉ)
  ▼
[SAL] Chốt đơn bán
  │── Command ──→ [CTR] Tạo hợp đồng bán (nếu cần)
  ▼
[INV] Xuất kho (nếu có hàng vật lý)
  │── Command ──→ [ACC] Giá trị xuất kho (bút toán)
  ▼
[SAL] Gửi yêu cầu xuất hoá đơn
  │── Command ──→ [WRK] Request duyệt
  ▼
[ACC] Phát hành hoá đơn + ghi phải thu
  │── data: CustomerInvoice → Receivable → JournalEntry
```

---

## 5. Tầng 4 — Technical Module

### Định nghĩa

Technical Module = project code cụ thể, database schema, frontend feature, package cụ thể.

### Cách xác định

1. Mỗi Business Application (tầng 3) → tách thành **Technical Module theo layer:** Domain · Application · Infrastructure · Api · Frontend
2. Mỗi integration point (từ tầng 3) → chọn **technical mechanism:** interface/contract / REST API / Domain Event / workflow orchestration
3. Mỗi data entity → chọn **vị trí vật lý:** schema nào? DB nào? tenant isolation ra sao?

### Quy tắc phụ thuộc kỹ thuật

```
Tầng 4 (kỹ thuật):   Module A → Module B → Framework
                         ↑           ↑         ↑
Tầng 3 (application): App A   →  App B   →  Hạ tầng kỹ thuật
                         ↑           ↑         ↑
Tầng 1 (capability):  Năng lực A → Năng lực B → Hạ tầng
```

**Phụ thuộc kỹ thuật ở tầng 4 phải đi cùng chiều với phụ thuộc nghiệp vụ ở tầng 1.** Nếu tầng 4 đi ngược (module hạ tầng gọi module nghiệp vụ cụ thể) → vi phạm kiến trúc, phải sửa.

---

## 6. Traceability — sợi dây xuyên suốt

### Mọi thứ phải trace được từ dưới lên trên

```
Tại sao có file/entity X ở tầng kỹ thuật?                      (tầng 4)
  → Vì module Y cần entity đó                                   (tầng 3)
    → Vì trong value stream Z, bước đó cần dữ liệu này         (tầng 2)
      → Vì doanh nghiệp có năng lực W                           (tầng 1)
```

Nếu trace bị đứt → hoặc **code thừa** (không phục vụ capability nào) hoặc **capability thiếu** (không module nào cung cấp).

### Kiểm tra trace khi thêm mới

| Muốn thêm | Phải trả lời | Nếu không trả lời được |
|---|---|---|
| Technical Module mới (tầng 4) | Thuộc Application nào? (tầng 3) | **Không được tạo** |
| Application/Module mới (tầng 3) | Phục vụ Capability nào? (tầng 1) · Nằm trong Process nào? (tầng 2) | **Không đáng tồn tại** |
| Integration point mới (tầng 2→3) | Capability A cần gì từ B? Owner là ai? Pattern gì? | Dễ coupling sai chiều |
| Capability mới (tầng 1) | Doanh nghiệp thật sự cần? Ai là owner? | Có thể là feature phụ, không phải capability |

---

## Nguồn

Rút gọn và tổng quát hoá từ `docs/_shared/sad/togaf-architecture-guide.md` của dự án Lexora (02-12-2026) — bỏ ví dụ gắn tên module/capability riêng của dự án đó, giữ lại khung phương pháp dùng chung cho mọi dự án.
