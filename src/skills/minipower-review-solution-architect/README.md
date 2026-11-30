# minipower-review-solution-architect

Review SAD / ADR / ERD / API spec theo nghề SA — bốn chiều: view, ADR, ERD (DOC-11), hợp đồng API (DOC-12). Verdict do người ký.

Lá đơn lẻ, loại việc `review` (ADR-047 QĐ-1). Agent vai không gọi agent khác; chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4 · ADR-043).

**Không dùng cho:** review code C# / layer (→ `minipower-review-backend-developer-dotnet`, ArchUnit) · review FR/AC (→ `minipower-review-business-analyst`) · bảo mật thiết kế (→ `minipower-review-devsecops`).

## Prompt mẫu

```text
Review ERD docs/catalog/product/sad.md theo chiều ERD — liệt kê finding theo {DOC}#{section}, không sửa file.
```
