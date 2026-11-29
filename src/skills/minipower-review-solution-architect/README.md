# minipower-review-solution-architect

Review SAD / ADR / ERD / API spec theo nghề SA — bốn chiều: view, ADR, ERD (DOC-11), hợp đồng API (DOC-12). Verdict do người ký.

Atomic pack `architecture/`. Không agent bàn giao agent (ADR-033 QĐ-1 · ADR-043).

**Không dùng cho:** review code C# / layer (→ `minipower-review-backend-developer-dotnet`, ArchUnit) · review FR/AC (→ `minipower-review-business-analyst`) · bảo mật thiết kế (→ `minipower-review-devsecops`).

## Prompt mẫu

```text
Review ERD docs/03-modules/core/catalog/DOC-11-erd.md theo chiều ERD — liệt kê finding theo {DOC}#{section}, không sửa file.
```
