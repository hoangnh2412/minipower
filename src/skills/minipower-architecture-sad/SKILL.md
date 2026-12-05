---
name: minipower-architecture-sad
description: Viết SAD ADR integration API spec DOC-08 09 10 12. Dùng khi architecture, SAD, OpenAPI — không vibe-code .NET. ERD (DOC-11) → minipower-architecture-db.
metadata:
  workflow: github
  version: 1.3.0
---

# minipower-architecture-sad

SAD cho người đọc sau ký. Không convention .NET (lá `minipower-backend-architecture-dotnet`). Không báo giá.

Trước ký, giải pháp mức bán là [minipower-architecture-solution-lite](../minipower-architecture-solution-lite/SKILL.md) (`SOL-*`), không phải SAD đầy đủ.

**Tiên quyết:** DOC-06 + DOC-13 của module. Thiếu → [minipower-analyze-srs](../minipower-analyze-srs/SKILL.md).

**Template:** [DOC-08–12](../../core/templates/) · **Folder:** `docs/_shared/` — `sad/` (08) · `adr/` (09, mỗi ADR một file `ADR-NNN-slug.md`) · `integration/` (10) · `api/` (12), mỗi mục một file theo `_index.md`; SAD module-level → `docs/{module}/sad.md`; API / component của một feature → `docs/{module}/{feature}/sad.md`

| DOC | Nội dung |
|-----|----------|
| 08 SAD | 4+1 views |
| 09 ADR | 1 file / quyết định — không sửa Accepted. **Viết cho người không chuyên đọc hiểu** (PM, khách, người ký); đoạn chuyên sâu kỹ thuật gắn nhãn `[Kỹ thuật]` ở đầu đoạn / đầu mục để người đọc bỏ qua được |
| 10 Integration | Protocol, direction, SLA |
| 11 Data Model | → [minipower-architecture-db](../minipower-architecture-db/SKILL.md) |
| 12 API | OpenAPI — DTO ở ranh giới, camelCase, lỗi `code` + `message` đúng họ mã |

**Exit:** SAD/ADR reviewed · API trace FR · NFR in architecture

## Format phản hồi

1. Context · 2. Components · 3. Integration · 4. ADRs · 5. API · 6. NFR map · 7. Risks · 8. DOC updates · 9. Questions · 10. Tiếp → [minipower-plan-project](../minipower-plan-project/SKILL.md)

## Anti-patterns

- SAD trước SRS · sửa ADR cũ · ADR toàn thuật ngữ kỹ thuật không nhãn `[Kỹ thuật]` · API không trace FR

Hướng dẫn người: [README.md](README.md).
