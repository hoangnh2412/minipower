---
id: "{MOD}-CMP-NNN"
kind: CMP
module: "{MOD}"
version: 0.1.0
status: draft
traces:
  refines:
    - "{MOD}-FR-NNN"
---

# {MOD}-CMP-NNN — {Kiến trúc module}

> Khung module-level theo DOC-08 (`DOC-08-sad.md` trong thư mục templates của minipower). Vai viết: `solution-architect` — kiến trúc xuyên feature của module. Kiến trúc toàn hệ thống ở `docs/_shared/sad/`; thiết kế riêng feature ở `docs/{module}/{feature}/sad.md`; quyết định lớn → ADR ở `docs/_shared/adr/`.
>
> **Khung 10 mục — máy kiểm.** `docgraph:check` (luật `doc-section-missing`) đối chiếu heading `## N.` của file này với khung khai ở `rules.json → document_frames.documents.sad`. **Cả 10 mục đều bắt buộc**, mục 8 phải đủ 6 tiểu mục `8.1`–`8.6`, mục 9 không phụ thuộc `nfr.md`. Mục chưa tới lượt thì giữ nguyên heading, điền `_(điền)_` và ghi nợ ở `memory/doc-debt.md` — **không xoá heading**. Bảng có **`▸ full`** điền khi tiến trình cần tới (bàn giao / nghiệm thu).
>
> **SAD mô tả hệ thống ĐANG là gì, không mô tả đường đi tới đó.** Lý do chọn phương án và phương án bị loại → ADR (ở đây chỉ **trỏ** ID) · việc còn mở → `memory/open-questions.md` · ngày tháng → frontmatter. Luật `doc-forbidden-section` + `doc-expiring-info` FAIL khi vi phạm.

## 1. Phạm vi & ranh giới

- Module này **làm** gì:
- Module này **không** làm gì:
- Ranh giới với module nào (ai chịu trách nhiệm phần kề bên):

## 2. Ràng buộc kiến trúc

| ID | Ràng buộc bắt buộc tuân theo | Nguồn |
|----|------------------------------|-------|
| | | ADR-NNN / nền tảng / hợp đồng |

## 3. Bối cảnh & phụ thuộc

Ai gọi module này, module này gọi ai, hợp đồng với bên ngoài.

```text
[Dependency graph — upstream → module → downstream]
```

| Phụ thuộc | Chiều | Hợp đồng | Hỏng thì sao |
|-----------|-------|----------|--------------|
| | gọi ra / bị gọi | API / event / DB | |

## 4. Mô hình dữ liệu

Bảng, khoá, ràng buộc, index — và **vì sao** ràng buộc đó cần. Module có `db.md` riêng thì ở đây
giữ phần đủ để đọc hiểu kiến trúc và **trỏ** `db.md`, không chép lại từ điển dữ liệu.

```text
[ERD]
```

| Bảng | Khoá | Ràng buộc / index | Vì sao cần |
|------|------|-------------------|------------|
| | | | |

## 5. Thành phần & trách nhiệm

| Component | Trách nhiệm | Công nghệ | Trace FR |
|-----------|-------------|-----------|----------|
| `{MOD}-CMP-NNN` | | | `{MOD}-FR-NNN` |

## 6. Luồng chạy chính

Sequence cho use case quan trọng, **đường nóng ở đâu**.

```text
[Sequence — UC quan trọng nhất]
```

| Luồng | UC | Đường nóng | Ghi chú |
|-------|----|------------|---------|
| | `{MOD}-UC-NNN` | | |

## 7. Giao diện lập trình

Module có `api.md` riêng thì ở đây chỉ giữ endpoint mà kiến trúc dựa vào và **trỏ** `api.md`.

| Endpoint / API | Vào | Ra | Quyền |
|----------------|-----|-----|-------|
| | | | |

**Mã lỗi** — hợp đồng cho consumer: ▸ full

| Mã | HTTP | Khi nào | Consumer xử lý thế nào |
|----|------|---------|------------------------|
| | | | |

## 8. Mối quan tâm xuyên suốt

Sáu tiểu mục cố định — để không module nào bỏ sót. Phần nào module không dùng thì viết **một câu
nói rõ không dùng và vì sao**, không xoá tiểu mục.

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

**Bắt buộc, không phụ thuộc `nfr.md`.** Module chưa có `nfr.md` riêng thì khai NFR trực tiếp tại đây;
có rồi thì mỗi dòng **trỏ** ID của `nfr.md`. Mỗi dòng phải có **ngưỡng đo được** và **đo bằng gì** —
không có thì QC không nghiệm thu được.

| ID | Yêu cầu | Cơ chế đáp ứng | Ngưỡng đo được | Đo bằng |
|----|---------|----------------|----------------|---------|
| `{MOD}-NFR-NNN` | | | p95 < 50ms với ≤ 500 bản ghi | metric `{module}_duration_ms` |

## 10. Quyết định & rủi ro

**Trỏ** ADR, không chép lý do.

| ADR ID | Quyết định | Trạng thái |
|--------|------------|------------|
| ADR-NNN | | Accepted |

Rủi ro kỹ thuật **đang tồn tại** (việc còn mở ghi ở `memory/open-questions.md`): ▸ full

| ID | Rủi ro | Cơ chế giảm thiểu |
|----|--------|-------------------|
| | | |
