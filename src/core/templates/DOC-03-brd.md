# DOC-03 — Tài liệu Yêu cầu Nghiệp vụ (BRD)

| Phiên bản | Ngày | Tác giả | Trạng thái |
|-----------|------|---------|------------|
| 0.1 | YYYY-MM-DD | | Draft |

**Tiêu chuẩn tham khảo:** BRD industry practice; align với BABOK business requirements.

**Mục `NN-slug.md` của tài liệu này KHÔNG khai `id` ở frontmatter** (#44 F7): file đã khai `id`
thì parser chỉ nhận thêm ID **cùng loại** trong thân bài, nên bảng `BRQ-*` / sơ đồ `BPM-*` sẽ
không được tính là khai. `writer` của mục lấy từ `_index.md`, không khai lại.

Một mục cần nhiều file thì dùng **hậu tố chữ** — `05a`, `05b`, … — không tạo thư mục con.

**Khuyến nghị** (không có máy kiểm, người review soát):

- Ngày tháng chỉ ghi ở **Mục 1** (Kiểm soát tài liệu) và **Mục 13** (Phê duyệt) — các mục khác
  nhắc ngày thì đi lệch nhau mỗi lần sửa.
- **Mục 8** chỉ tóm tắt 1 dòng + link sang DOC-04, **không chép** nội dung luật.
- Cột *Nguồn* ghi ID (`MTG-*` · `LNK-*` · `BPM-*`), không chép nội dung nguồn.

---

## 1. Kiểm soát tài liệu

| Phiên bản | Ngày | Tác giả | Thay đổi |
|-----------|------|---------|----------|
| 0.1 | | | Initial draft |

## 2. Tóm tắt điều hành

[Tóm tắt dự án, phạm vi, kết quả mong đợi]

## 3. Mục tiêu nghiệp vụ

| ID | Objective | Success Metric | Priority |
|----|-----------|----------------|----------|
| BO-001 | | | Must / Should / Could |

## 4. Phạm vi

### 4.1 Trong phạm vi

- [ ]

### 4.2 Ngoài phạm vi

- [ ]

### 4.3 Biên giới & Giao diện

[Hệ thống / quy trình / tổ chức liên quan]

## 5. Hiện trạng (AS-IS) — tóm tắt

Sơ đồ luồng: **Mục 5a**. Viết: business-analyst.

| Process / Area | Mô tả | Pain points | Nguồn | Luồng |
|----------------|-------|-------------|-------|-------|
| | | | MTG-… / LNK-… | BPM-… |

## 5a. Luồng nghiệp vụ hiện tại (AS-IS)

Mỗi luồng một `BPM-NNN` (dãy 001–099 cho AS-IS). Mermaid nhúng thẳng — `git diff` đọc được
từng dòng; **không** hứa BPMN 2.0 đầy đủ (Mermaid không có lane/pool, gateway, event biên):
gọi là *sơ đồ luồng nghiệp vụ*, dùng `subgraph` làm lane. Cần BPMN chuẩn thì để file công cụ
ngoài trong `assets/` + một bản ghi `LNK` `provider: file`.

### BPM-001 — [Tên luồng]

- Nguồn: MTG-… / LNK-…
- Ngoài phần mềm: [bước nào đang làm tay / trên giấy / qua email]

```mermaid
flowchart LR
  subgraph KH[Khách hàng]
    A[Gửi yêu cầu]
  end
  subgraph NV[Nhân viên nghiệp vụ]
    B[Nhập liệu vào phần mềm]
    C{Duyệt?}
  end
  A -->|email, ngoài phần mềm| B --> C
  C -->|đạt| D[Ghi nhận]
  C -->|không đạt| A
```

## 6. Tương lai (TO-BE) — tóm tắt

Sơ đồ luồng: **Mục 6a**. Viết: solution-architect. Mỗi dòng TO-BE đối ứng 1-1 một dòng Mục 5.

| Process / Area | Mô tả | Lợi ích | AS-IS đối ứng | Nguồn | Luồng |
|----------------|-------|---------|---------------|-------|-------|
| | | | BPM-… | MTG-… / LNK-… | BPM-… |

## 6a. Luồng nghiệp vụ mới (TO-BE)

Cùng khuôn Mục 5a, dãy `BPM-101`+ cho TO-BE. Ghi rõ bước nào **chuyển vào** phần mềm so với AS-IS.

### BPM-101 — [Tên luồng mới]

- Nguồn: MTG-… / LNK-…
- Thay cho: BPM-…
- Ngoài phần mềm (còn lại): […]

```mermaid
flowchart LR
  A[Khách tự gửi yêu cầu trên cổng] --> B[Phần mềm kiểm tự động] --> C{Duyệt?}
  C -->|đạt| D[Ghi nhận]
  C -->|không đạt| A
```

## 7. Yêu cầu nghiệp vụ

Lời dẫn + khung văn bản — **không chứa bảng** (#61). Nguồn ghi bằng ID (`MTG-*` biên bản họp ·
`LNK-*` file / link khách gửi · `BPM-*` luồng). Chi tiết hoá tiếp thành `BR` / `UC` / `FR` / `AC` —
các file đó khai `traces.derived_from: [BRQ-NNN]`. Danh mục đầy đủ → **Mục 7a**.

## 7a. Danh mục yêu cầu nghiệp vụ (BRQ)

| ID | Requirement | Rationale | Stakeholder | Priority | Nguồn |
|----|-------------|-----------|-------------|----------|-------|
| BRQ-001 | | | | MoSCoW | MTG-… / LNK-… / BPM-… |

## 8. Quy tắc nghiệp vụ (tham chiếu)

→ Chi tiết tại **DOC-04**. Tóm tắt:

| ID | Rule (tóm tắt) |
|----|----------------|
| BR-001 | |

## 9. Ràng buộc

| ID | Loại | Mô tả |
|----|------|-------|
| | Regulatory / Legal / Budget / Timeline / Technology | |

## 10. Giả định

| ID | Assumption | Impact if wrong |
|----|------------|-----------------|
| A-001 | | |

## 11. Phụ thuộc

| ID | Dependency | Owner | Impact |
|----|------------|-------|--------|
| | | | |

## 12. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|-----------|------------|
| | |

## 13. Phê duyệt

| Vai trò | Họ tên | Ngày | Đã duyệt |
|---------|--------|------|----------|
| Business Owner | | | ☐ |
| Sponsor | | | ☐ |
