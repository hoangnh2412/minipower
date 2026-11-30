---
name: minipower-analyze-srs
description: Viết use case FR BR AC SRS NFR prototype DOC-04 đến 07 13 19. Dùng khi requirements, SRS, acceptance criteria, business rules — không viết code, không SAD.
metadata:
  workflow: github
  version: 2.1.2
---

# minipower-analyze-srs

Không viết code. Không SAD. Không board task trong SRS (QĐ-8).

**Tiên quyết:** DOC-03 scope. Thiếu → [minipower-discovery-survey](../minipower-discovery-survey/SKILL.md), không soạn khảo sát ở đây.

**ID:** `{MOD}-UC-001`, `{MOD}-FR-001`, `{MOD}-BR-001`, `{MOD}-AC-001`, `{MOD}-NFR-001`. AC phải trỏ FR.

**Template:** [DOC-04–07, 13, 19](../../core/templates/) · **Folder:** `docs/{module}/{feature}/` — `br.md` · `uc.md` · `fr.md` · `ac.md` · `nfr.md` (khuôn `docs/_template/feature/`, frontmatter `id` / `kind` / `traces`) · NFR xuyên hệ thống: `docs/_shared/nfr/` (vai solution-architect) · Prototype DOC-19: `design/{module}/`

Trước khi đề xuất slice DOC-06, chạy [minipower-router-readiness](../minipower-router-readiness/SKILL.md) — liệt kê tiền đề thiếu một lượt (module index, UC, BR, ghi nợ/BYPASS). Không nhảy soạn FR khi skeleton trống.

## Quy trình

| Bước | Nội dung | Artifact |
|------|----------|----------|
| 3 | Actor | DOC-05 |
| 4 | Use Case | DOC-05 |
| 5 | Business Rules | DOC-04 |
| 6 | Prototype / Wireframe — cổng chốt trước SRS | DOC-19 |
| 7 | FR (SRS) | DOC-06 |
| 8 | NFR | DOC-13 |
| 9 | Acceptance Criteria | DOC-07 |

> **Thứ tự khuyến nghị:** DOC-04 Business Rules → DOC-19 Prototype → DOC-06 SRS. Đây là thứ tự tốt, không phải cổng chặn ([ADR-020](../../../issues/archive/ADR-020-2026-08-20-minipower-3-che-do-du-an-gate-bang-hook.md) QĐ-11). `prereq-gate` nhắc khi thiếu DOC upstream của đúng module (mức khai `rules.json → gate_levels.prereq`); người quyết đi tiếp thì ghi nợ `doc-debt.md`. Chốt bước nào thì ghi DEC làm bản ghi ([SAMPLE mục 6](../../core/templates/SAMPLE-agents.md)). Wireframe HTML sinh qua MCP ngoài (hoãn).

**NFR:** Performance · SLA · Security · Audit · HA/DR

**Exit:** FR đã duyệt · AC trace FR (`traces` trong frontmatter) · `docgraph_coverage` không còn FR thiếu AC

CR nội dung đổi FR/AC: [minipower-analyze-cr](../minipower-analyze-cr/SKILL.md). Ticket: [minipower-plan-cr-track](../minipower-plan-cr-track/SKILL.md).

## Format phản hồi

1. Đã hiểu · 2. Còn thiếu · 3. Câu hỏi · 4. Requirements · 5. Actor · 6. UC · 7. BR · 8. Rủi ro · 9. Complexity · 10. DOC-XX

## Anti-patterns

- FR không trace UC/BR · thiếu negative AC · SRS monolith — tách module

**Tiếp:** [minipower-architecture-sad](../minipower-architecture-sad/SKILL.md)

Hướng dẫn người: [README.md](README.md).
