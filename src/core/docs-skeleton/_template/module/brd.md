---
module: "{MOD}"
version: 0.1.0
status: draft
---

# {MOD} — Yêu cầu nghiệp vụ module

> Khung module-level theo DOC-03 (`DOC-03-brd.md` trong thư mục templates của minipower, mục 7
> tách riêng). Vai viết: `business-analyst` — yêu cầu nghiệp vụ xuyên feature của module. BRD toàn
> hệ thống ở `docs/_shared/brd/` (15 mục, danh mục `BRQ-NNN` trần ở mục `07a`); quy tắc nghiệp vụ
> chi tiết + use case ở `docs/{module}/{feature}/br.md` · `uc.md`.
>
> **Khung 11 mục — máy kiểm.** `docgraph:check` (luật `doc-section-missing`) đối chiếu heading
> `## N.` của file này với khung khai ở `rules.json → document_frames.documents.brd-module`. File
> này **không khai `id`** — không phải artifact truy vết, mục 7 chỉ tóm tắt và **trỏ** `brq.md`
> (danh mục `{MOD}-BRQ-NNN` thật nằm ở đó), mục 8 chỉ tóm tắt và **trỏ** `{feature}/br.md`. Luật
> `doc-summary-too-long` FAIL khi ô bảng mục 7 / 8 dài quá ngưỡng — đó là dấu hiệu chép chi tiết
> sang chỗ thứ hai thay vì chỉ tóm tắt.
>
> **BRD mô tả yêu cầu nghiệp vụ ĐANG là gì, không mô tả kế hoạch triển khai.** Luồng nghiệp vụ vẽ
> ở mục 4 / 6, không chép từ nơi khác; lý do chọn phương án kỹ thuật → `sad.md` + ADR (ở đây không
> nhắc); việc còn mở → `memory/open-questions.md`.

## 1. Mục tiêu nghiệp vụ

Module phục vụ mục tiêu nào của dự án — tham chiếu mục tiêu ở `docs/_shared/brd/` khi có.

_(điền)_

## 2. Phạm vi

### 2.1 Trong phạm vi

- [ ]

### 2.2 Ngoài phạm vi

- [ ]

### 2.3 Biên với module khác

_(điền — module nào chịu trách nhiệm phần kề bên)_

## 3. Hiện trạng (AS-IS) — tóm tắt

Sơ đồ luồng: **mục 4**.

| Process / Area | Mô tả | Pain points | Nguồn |
|----------------|-------|--------------|-------|
| | | | MTG-… / LNK-… |

## 4. Luồng nghiệp vụ hiện tại (AS-IS)

Mỗi luồng một `BPM-NNN` (sơ đồ luồng nghiệp vụ — Mermaid, không hứa BPMN 2.0 đầy đủ).

### BPM-NNN — [Tên luồng]

- Nguồn: MTG-… / LNK-…

```mermaid
flowchart LR
  A[Bước 1] --> B[Bước 2]
```

## 5. Tương lai (TO-BE) — tóm tắt

Sơ đồ luồng: **mục 6**. Đối ứng 1-1 với mục 3.

| Process / Area | Mô tả | Lợi ích | AS-IS đối ứng | Nguồn |
|----------------|-------|---------|---------------|-------|
| | | | BPM-… | MTG-… / LNK-… |

## 6. Luồng nghiệp vụ mới (TO-BE)

Cùng khuôn mục 4.

### BPM-NNN — [Tên luồng mới]

- Nguồn: MTG-… / LNK-…
- Thay cho: BPM-…

```mermaid
flowchart LR
  A[Bước 1] --> B[Bước 2]
```

## 7. Yêu cầu nghiệp vụ (tham chiếu)

Tóm tắt 1 dòng / yêu cầu — **không chép bảng**. Danh mục đầy đủ `{MOD}-BRQ-NNN` ở `brq.md`.

| ID | Tóm tắt (1 dòng) |
|----|------------------|
| `{MOD}-BRQ-NNN` | |

## 8. Quy tắc nghiệp vụ (tham chiếu)

Tóm tắt 1 dòng / quy tắc — **không chép bảng**. Danh mục đầy đủ `{MOD}-BR-NNN` ở `{feature}/br.md`.

| ID | Tóm tắt (1 dòng) |
|----|------------------|
| `{MOD}-BR-NNN` | |

## 9. Ràng buộc

| ID | Loại | Mô tả |
|----|------|-------|
| | Regulatory / Legal / Budget / Timeline / Technology | |

## 10. Giả định

| ID | Giả định | Ảnh hưởng nếu sai |
|----|----------|---------------------|
| | | |

## 11. Phụ thuộc

Module này phụ thuộc module nào.

| Module | Phụ thuộc gì | Hỏng thì sao |
|--------|--------------|--------------|
| | | |
