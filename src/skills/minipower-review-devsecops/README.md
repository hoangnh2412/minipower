# minipower-review-devsecops

Review bảo mật thiết kế trên SAD / ERD / API spec (DOC-08 · DOC-11 · DOC-12) — client không tin cậy, tách tenant, một nguồn danh tính, lỗi an toàn, kênh ra/vào, sample không secret / PII. Verdict do người ký.

Không agent bàn giao agent (ADR-033 QĐ-1 · ADR-043).

**Không dùng cho:** view / ADR / ERD / hợp đồng API (→ `minipower-review-solution-architect`) · review code (→ `minipower-review-backend-developer-dotnet` · `minipower-review-frontend-developer-react`).

## Prompt mẫu

```text
Review bảo mật thiết kế docs/03-modules/core/catalog/DOC-11-erd.md — liệt kê finding theo {DOC}#{section}, không sửa file.
```
