---
id: "{MOD}-FR-NNN"
kind: FR
module: "{MOD}"
feature: "{feature-slug}"
version: 0.1.0
status: draft
traces:
  satisfies:
    - "{MOD}-AC-NNN"
  refines:
    - "{MOD}-UC-NNN"
---

# {MOD}-FR-NNN — {Tên yêu cầu}

> Khung feature theo DOC-06 (`DOC-06-srs.md` trong thư mục templates của minipower). Vai viết: `business-analyst`. Heading `▸ full` điền khi tiến trình cần tới; chưa cần thì ghi nợ `memory/doc-debt.md`, không xoá heading. Nhiều FR trong cùng feature → thêm mục `### {MOD}-FR-NNN` ở §3.
>
> **Frontmatter phải điền, không để nguyên placeholder:** `id` là FR **chính** của file — FR đầu tiên ở §3; các FR còn lại khai bằng mục `### {MOD}-FR-NNN` trong thân. `traces.refines` liệt kê **mọi** UC mà các FR trong file này làm rõ, mỗi UC một dòng (không chỉ UC của FR chính) — cạnh FR → UC **chỉ** sinh từ frontmatter, ID nhắc trong thân không sinh cạnh, nên UC bị bỏ sót sẽ bị `docgraph:check` báo `uc-no-fr`. `traces.satisfies` cũng vậy với AC (`fr-no-ac`).

## 1. Giới thiệu ▸ full

_(điền)_

## 2. Mô tả tổng quan ▸ full

_(điền)_

## 3. Yêu cầu chức năng

| FR ID | Mô tả | Priority | Source (UC/BR) | Verification method |
|-------|-------|----------|----------------|---------------------|
| {MOD}-FR-NNN | Hệ thống shall … | Must | {MOD}-UC-NNN | Test |

## 4. Yêu cầu giao diện bên ngoài ▸ full

_(điền)_

## 5. Yêu cầu phi chức năng khác (tóm tắt) ▸ full

_(NFR theo feature → `nfr.md` cùng folder)_

## 6. Phụ lục ▸ full

_(điền)_

## 7. Phê duyệt ▸ full

_(người duyệt + thời gian duyệt ghi ở bước `review` của workflow)_
