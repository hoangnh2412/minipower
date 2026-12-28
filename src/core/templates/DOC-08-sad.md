# DOC-08 — Tài liệu Kiến trúc Giải pháp (SAD)

| Phiên bản | Ngày | Tác giả | Trạng thái |
|-----------|------|---------|------------|
| 0.1 | YYYY-MM-DD | | Draft |

**Tiêu chuẩn tham khảo:** **ISO/IEC/IEEE 42010**; **SEI** — *Documenting Software Architectures: Views and Beyond*

---

> **Khung 10 mục — máy kiểm.** `docgraph:check` (luật `doc-section-missing`) đối chiếu heading `## N.`
> của `docs/{module}/sad.md` với khung khai ở `rules.json → document_frames.documents.sad`.
> **Cả 10 mục đều bắt buộc**, mục 8 phải đủ 6 tiểu mục `8.1`–`8.6`; mục chưa tới lượt thì giữ
> nguyên heading, điền `_(điền)_` và ghi nợ `memory/doc-debt.md` — **không xoá heading**.
>
> **Hai mức điền —「lõi」và「full」** chỉ áp cho **bảng con bên trong** một mục, không áp cho 10 mục:
> bảng có **`▸ full`** điền khi tiến trình cần tới (bàn giao / nghiệm thu); chưa cần thì ghi nợ.

> **SAD mô tả hệ thống ĐANG là gì, không mô tả đường đi tới đó.** Không viết vào đây: kế hoạch
> chuyển đổi / migration (→ `docs/_shared/changes/` hoặc workflow) · việc còn mở, TODO, ô đánh dấu
> tiến độ (→ `memory/open-questions.md`, `memory/doc-debt.md`) · **lý do** chọn phương án và phương
> án bị loại (→ ADR, SAD chỉ **trỏ** ID) · so sánh với bản trước (→ ADR hoặc Change Log) · ngày tháng
> trong thân bài (→ frontmatter). Luật `doc-forbidden-section` + `doc-expiring-info` FAIL khi vi phạm.

> **Trace của SAD trỏ FR, không trỏ BR.** SAD là thiết kế **hiện thực FR**, nên `traces.refines` của
> component (`{MOD}-CMP-NNN`) trỏ `{MOD}-FR-NNN`. BR là đầu vào của FR, không phải của SAD.

## 1. Phạm vi & ranh giới

- Module này **làm** gì:
- Module này **không** làm gì:
- Ranh giới với module nào (ai chịu trách nhiệm phần kề bên):

## 2. Ràng buộc kiến trúc

| ID | Ràng buộc bắt buộc tuân theo | Nguồn |
|----|------------------------------|-------|
| AC-001 | | ADR-xxx / nền tảng / hợp đồng |

## 3. Bối cảnh & phụ thuộc

Ai gọi module này, module này gọi ai, hợp đồng với bên ngoài — biết module nằm đâu trong hệ
**trước** khi đọc mô hình dữ liệu và API.

```text
[Dependency graph — upstream → module → downstream]
```

| Phụ thuộc | Chiều | Hợp đồng | Hỏng thì sao |
|-----------|-------|----------|--------------|
| | gọi ra / bị gọi | API / event / DB | |

## 4. Mô hình dữ liệu

Bảng, khoá, ràng buộc, index — và **vì sao** ràng buộc đó cần.

```text
[ERD]
```

| Bảng | Khoá | Ràng buộc / index | Vì sao cần |
|------|------|-------------------|------------|
| | | | |

## 5. Thành phần & trách nhiệm

| Component | Trách nhiệm | Công nghệ | Trace FR |
|-----------|-------------|-----------|----------|
| `{MOD}-CMP-001` | | | `{MOD}-FR-001` |

## 6. Luồng chạy chính

Sequence cho use case quan trọng, **đường nóng ở đâu**.

```text
[Sequence — UC quan trọng nhất]
```

| Luồng | UC | Đường nóng | Ghi chú |
|-------|----|------------|---------|
| | `{MOD}-UC-001` | | |

## 7. Giao diện lập trình

| Endpoint / API | Vào | Ra | Quyền |
|----------------|-----|-----|-------|
| | | | |

**Mã lỗi** — hợp đồng cho consumer:

| Mã | HTTP | Khi nào | Consumer xử lý thế nào |
|----|------|---------|------------------------|
| | | | |

## 8. Mối quan tâm xuyên suốt

Sáu tiểu mục cố định — để không module nào bỏ sót.

### 8.1 Bảo mật & phân quyền

Mã quyền, policy, realm.

### 8.2 Đa tenant & phạm vi

Dữ liệu cô lập thế nào.

### 8.3 Cache

Cache gì, khoá gì, khi nào xoá.

### 8.4 Giao dịch & nhất quán

Ranh giới transaction, xử lý ghi một nửa.

### 8.5 Cấu hình quản lý được

Khoá cấu hình, giá trị mặc định, cái gì **không** được cố định trong mã.

### 8.6 Observability

Metric expose, healthcheck (liveness / readiness / startup), alert khi nào.

## 9. Đáp ứng yêu cầu chất lượng

**Bắt buộc, không phụ thuộc `nfr.md`.** Module chưa có `nfr.md` riêng thì khai NFR trực tiếp tại đây.
Mỗi dòng phải có **ngưỡng đo được** và **đo bằng gì** — không có thì QC không nghiệm thu được.

| ID | Yêu cầu | Cơ chế đáp ứng | Ngưỡng đo được | Đo bằng |
|----|---------|----------------|----------------|---------|
| `{MOD}-NFR-001` | | | p95 < 50ms với ≤ 500 bản ghi | metric `{module}_duration_ms` |

## 10. Quyết định & rủi ro

**Trỏ** ADR, không chép lý do.

| ADR ID | Quyết định | Trạng thái |
|--------|------------|------------|
| ADR-001 | | Accepted |

Rủi ro kỹ thuật **đang tồn tại** (không phải việc còn mở — việc còn mở ghi ở `memory/open-questions.md`): ▸ full

| ID | Rủi ro | Cơ chế giảm thiểu |
|----|--------|-------------------|
| | | |
