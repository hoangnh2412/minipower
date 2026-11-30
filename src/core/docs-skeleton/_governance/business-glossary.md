# Business Glossary — Trạng thái & thuật ngữ

| Version | Date | Author | Status |
|---------|------|--------|--------|
| — | YYYY-MM-DD | | Draft |

> Quy tắc versioning: [`doc-versioning.md`](doc-versioning.md).

**Nguồn sự thật duy nhất** cho mọi **trạng thái** và **thuật ngữ** dùng trong `docs/` — DOC, trace, DOC-16, stakeholder. Các file khác **tham chiếu** file này, không định nghĩa lại.

**Liên quan:** [`doc-versioning.md`](doc-versioning.md) · [stakeholder](../_shared/stakeholder/_index.md) (DOC-02)

---

## Mục lục

| Mục | Nội dung |
|-----|----------|
| **Trạng thái** | |
| [1](#1-doc--status) | DOC — Status |
| [2](#2-doc-16--trạng-thái-thực-thi-tc) | DOC-16 — Trạng thái thực thi TC |
| **Thuật ngữ** | |
| [3](#3-req--priority-fr--ac) | REQ — Priority (FR / AC) |
| [4](#4-dự-án--tm--sh--raci) | Dự án — TM / SH, RACI |
| [4.2](#42-raci--ma-trận-phân-công) | RACI — ma trận phân công *(chi tiết)* |
| [5](#5-doc-16--cột-catalog) | DOC-16 — Cột catalog |
| [6](#6-doc-16--layer-path-priority) | DOC-16 — Layer, Path, Priority |
| [7](#7-doc-16--defect-severity) | DOC-16 — Defect severity |

---

## 1. DOC — Status

Áp dụng: header mọi DOC và trường `status` trong frontmatter artifact.

| Giá trị | Ý nghĩa | Khi nào dùng |
|---------|---------|--------------|
| **Draft** | Bản nháp — đang soạn hoặc chỉnh sửa; chưa đủ điều kiện duyệt | Mặc định khi mở DOC mới hoặc đang cập nhật nội dung |
| **Review** | Đủ nội dung — REQ owner đang rà soát trước sign-off | Author chuyển sang Review khi sẵn sàng ký; đồng bộ header `Status` trong file DOC |
| **Approved** | Đã sign-off REQ owner | Ghi người duyệt + thời gian duyệt |
| **Accepted** | Quyết định đã chốt — **ADR** | Team implement theo ADR; đổi qua ADR mới hoặc CR |
| **Superseded** | Đã thay thế — **ADR** / DOC arch cũ | Có ADR/DOC kế nhiệm; giữ trace lịch sử |
| **Deprecated** | Không dùng nữa — **legacy** | Chỉ tham chiếu |

**Luồng thông thường:** `Draft` → `Review` → *(REQ owner sign-off)* → `Approved`

**ADR:** `Draft` → `Accepted` → `Superseded`

**Version:** `version` trong frontmatter tăng mỗi lần đổi nội dung; duyệt ghi `approved_by` / `approved_at` — [`doc-versioning.md`](doc-versioning.md).

---

## 2. DOC-16 — Trạng thái thực thi TC

Áp dụng: cột **Trạng thái** catalog; mục chi tiết TC (**Status**). Cột catalog → [Cột catalog](#5-doc-16--cột-catalog).

| Giá trị | Ý nghĩa |
|---------|---------|
| *(trống)* | Chưa thực thi |
| **Pass** | Đạt kết quả mong muốn |
| **Fail** | Không đạt — tạo defect |
| **Blocked** | Không chạy được (môi trường, dependency, data) |
| **Skip** | Bỏ qua có chủ đích — ghi lý do trong DOC-16 / test report |

Trace matrix (DOC-16 mục trace): **Pass** / **Fail** trên từng dòng FR↔TC.

---

## 3. REQ — Priority (FR / AC)

Áp dụng: cột Priority trong DOC-06, DOC-07.

| Giá trị | Ý nghĩa |
|---------|---------|
| **Must** | Bắt buộc cho release đầu; chặn UAT & go-live nếu chưa đáp ứng |
| **Should** | Quan trọng; có thể hoãn release nhỏ nếu trade-off |
| **Could** | Mong muốn; không chặn UAT / sign-off |

---

## 4. Dự án — TM / SH, RACI

| Ký hiệu | Ý nghĩa |
|---------|---------|
| **TM-xxx** | Thành viên dự án (nội bộ) — [Đăng ký stakeholder](../_shared/stakeholder/02-dang-ky-stakeholder.md) |
| **SH-xxx** | Stakeholder bên ngoài / persona vận hành — [Đăng ký stakeholder](../_shared/stakeholder/02-dang-ky-stakeholder.md) |

### 4.2 RACI — ma trận phân công

Áp dụng: bảng RACI trong [stakeholder — RACI](../_shared/stakeholder/04-raci-so-bo.md) và ma trận tương tự trong dự án.

| Ký hiệu | Tiếng Anh | Tiếng Việt | Vai trò |
|---------|-----------|------------|---------|
| **R** | Responsible | **Người thực hiện** | Làm trực tiếp công việc / deliverable; có thể nhiều **R** trên một hàng |
| **A** | Accountable | **Người chịu trách nhiệm** | **Một** người chốt kết quả; quyền quyết định cuối |
| **C** | Consulted | **Tham vấn** | Cho ý kiến **hai chiều** trước hoặc trong khi làm |
| **I** | Informed | **Được thông báo** | Nhận cập nhật **một chiều** sau khi có quyết định / tiến độ |

**Quy ước đọc bảng RACI:**

| Ghi chú | Ý nghĩa |
|---------|---------|
| **A/R** | Cùng một người vừa **chịu trách nhiệm** vừa **tự thực hiện** |
| Một hàng — một **A** | Mỗi deliverable chỉ **một** Accountable |
| **R** vs **C** | **R** = làm xong việc; **C** = góp ý, không owner công việc |
| **C** vs **I** | **C** = hỏi ý kiến trước khi chốt; **I** = báo cáo sau khi đã chốt |

**Ma trận stakeholder (Ảnh hưởng × Quan tâm):**

| Giá trị | Ý nghĩa |
|---------|---------|
| **Quản lý chặt** | Ảnh hưởng cao, quan tâm cao |
| **Giữ hài lòng** | Ảnh hưởng cao, quan tâm thấp hơn |
| **Thông báo** | Cần đồng bộ định kỳ |
| **Theo dõi** | Giám sát nhẹ |

**Mức Ảnh hưởng / Quan tâm:** Cao · Trung bình (TB) · Thấp.

---

## 5. DOC-16 — Cột catalog

Áp dụng: bảng catalog trong mọi `tc.md` (`docs/{module}/{feature}/tc.md`, DOC-16).

```text
| TC ID | AC | Mô tả | Kết quả mong muốn | Layer | Path | Priority | Test tự động | Trạng thái |
```

| Cột | Ý nghĩa |
|-----|---------|
| **TC ID** | `{MOD}-TC-{NNN}` |
| **AC** | `{MOD}-AC-{NNN}` dòng này kiểm — doc-graph nối TC → AC (cạnh `tests`); TC hiệu năng trỏ thêm `{MOD}-NFR-{NNN}` có ngưỡng |
| **Mô tả** | Tóm tắt kịch bản |
| **Kết quả mong muốn** | Expected outcome ngắn — kiểm được bằng máy |
| **Layer** | [Layer, Path, Priority](#6-doc-16--layer-path-priority) |
| **Path** | [Layer, Path, Priority](#6-doc-16--layer-path-priority) |
| **Priority** | [Layer, Path, Priority](#6-doc-16--layer-path-priority) *(kế thừa FR/AC hoặc quy tắc gán)* |
| **Test tự động** | `{file}#{TC ID}` dưới `autotest/` — hoặc `không tự động được: {lý do} — đề xuất: {cách tự động hoá}` |
| **Trạng thái** | Kết quả thực thi lấy từ CI — [Trạng thái thực thi TC](#2-doc-16--trạng-thái-thực-thi-tc) |

---

## 6. DOC-16 — Layer, Path, Priority

### Layer — tầng kiểm thử chính

| Giá trị | Ý nghĩa |
|---------|---------|
| `E2E` | Kiểm thử qua UI portal (FE + BE) |
| `FE` | Client validation; không gọi API |
| `BE/API` | API / integration; không qua UI |
| `FE/BE` | Validation FE **và** BE — ghi rõ trong DOC-16 chi tiết nếu chỉ một tầng |
| `PERF` | Hiệu năng — thời gian phản hồi, tải, người dùng đồng thời; ngưỡng lấy từ NFR (cột **AC** trỏ `{MOD}-NFR-…`), không tự đặt |

> Cột **Layer** = tầng **chính** khi thực thi catalog (một TC có thể chạy nhiều tầng).

### Path — loại luồng

| Giá trị | Ý nghĩa |
|---------|---------|
| `Happy` | Luồng thành công |
| `Unhappy` | Từ chối / lỗi nghiệp vụ / unauthorized |
| `Validation` | Input không hợp lệ (subset Unhappy) — **Priority** mặc định **Must** |

### Priority — catalog TC

| Giá trị | Ý nghĩa |
|---------|---------|
| `Must` | Map FR/AC **Must** — bắt buộc pass trước UAT / sign-off |
| `Should` | Map FR/AC **Should** hoặc TC edge bổ sung |
| `Could` | Map FR/AC/BR **Could** — không chặn UAT; chạy khi còn capacity |

**Quy tắc gán Priority (TC):**

1. TC có **FR / AC** → kế thừa priority DOC-06 / DOC-07.
2. **Path** = `Validation` → **Must** (trừ khi DOC-16 ghi khác).
3. TC chỉ **BR / UC** (edge) → mặc định **Should**.
4. TC không map requirement → **Could**.
5. Smoke / UAT: **Must** trước → **Should** regression → **Could** tùy chọn.

---

## 7. DOC-16 — Defect severity

| Severity | Ý nghĩa | SLA fix (tham chiếu) |
|----------|---------|------------------------|
| **Critical** | Chặn production / go-live | 24h |
| **High** | Tính năng chính hỏng | 3 ngày |
| **Medium** | Có workaround | Sprint kế |
| **Low** | Cosmetic | Backlog |

---

## Change Log

| Version | Thay đổi | Tác giả |
|---------|----------|---------|
| — | *(chưa có — chờ approve lần đầu)* | — |
