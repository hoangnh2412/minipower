# Template tài liệu chuẩn (DOC-01 → DOC-19)

Mỗi file là khung copy-paste khi sinh artifact. Tham chiếu tiêu chuẩn/nguồn chính:

| ID | File | Tiêu chuẩn / nguồn |
|----|------|-------------------|
| DOC-01 | [DOC-01-vision-business-case.md](DOC-01-vision-business-case.md) | Khung Business Case (PMI, BABOK) |
| DOC-02 | [DOC-02-stakeholder-analysis.md](DOC-02-stakeholder-analysis.md) | Stakeholder register (PMBOK, BABOK) |
| DOC-03 | [DOC-03-brd.md](DOC-03-brd.md) | BRD industry practice |
| DOC-04 | [DOC-04-business-rules.md](DOC-04-business-rules.md) | Business Rules / DMN-inspired |
| DOC-05 | [DOC-05-use-cases.md](DOC-05-use-cases.md) | UML Use Case, Cockburn |
| DOC-06 | [DOC-06-srs.md](DOC-06-srs.md) | **IEEE 830**, **ISO/IEC/IEEE 29148** |
| DOC-07 | [DOC-07-acceptance-criteria.md](DOC-07-acceptance-criteria.md) | **Gherkin / BDD** |
| DOC-08 | [DOC-08-sad.md](DOC-08-sad.md) | **SEI** Views and Beyond, 4+1 |
| DOC-09 | [DOC-09-adr.md](DOC-09-adr.md) | **Michael Nygard ADR** |
| DOC-10 | [DOC-10-integration-specification.md](DOC-10-integration-specification.md) | Integration patterns, SAD adjunct |
| DOC-11 | [DOC-11-data-model.md](DOC-11-data-model.md) | **UML**, **ERD** |
| DOC-12 | [DOC-12-api-specification.md](DOC-12-api-specification.md) | **OpenAPI (OAS)** |
| DOC-13 | [DOC-13-nfr.md](DOC-13-nfr.md) | ISO 25010, van Lamsweerde |
| DOC-14 | [DOC-14-wbs-estimate.md](DOC-14-wbs-estimate.md) | **PMBOK WBS**, Story mapping |
| DOC-15 | [DOC-15-project-plan.md](DOC-15-project-plan.md) | **IEEE 1058 SPMP** |
| DOC-16 | [DOC-16-test-strategy.md](DOC-16-test-strategy.md) | Test Strategy & Test Cases — catalog Layer/Path/Priority |
| DOC-17 | [DOC-17-deployment-guide.md](DOC-17-deployment-guide.md) | Runbook / cutover checklist |
| DOC-18 | [DOC-18-change-request-register.md](DOC-18-change-request-register.md) | Change Management / RFC |
| DOC-19 | [DOC-19-prototype.md](DOC-19-prototype.md) | Prototype / Wireframe (phase requirements; HTML wireframe qua MCP ngoài — hoãn) |

## Template phụ trợ (ngoài bộ DOC-01→19)

Dùng khi vận hành/quản trị, **không** đánh số DOC (N5, ADR 2026-07-20 §3.5).

| Template | File | Khi nào dùng |
|----------|------|--------------|
| Agent profile | [TPL-agent-profile.md](TPL-agent-profile.md) | Schema profile **v3** + khung `AGENTS.md` (mục 0–8). Bản đã điền: [SAMPLE-agents.md](SAMPLE-agents.md) |
| Kế hoạch nhiều task | [TPL-plan.md](TPL-plan.md) | Yêu cầu PHỨC chạm ≥ 2 skill (ADR-043) **ở repo minipower** (`issues/WRK-NNN-slug/plan.md`): task có tiêu chí đo được, người OK rồi mới chạy |
| Kế hoạch workflow | [TPL-workflow.yaml](TPL-workflow.yaml) | Cùng việc đó **ở dự án khách**: `workflows/WF-yyyyMMddHHmm-slug/workflow.yaml` — bước có vai, `approvals`, `runs`; kiểm bằng `workflow:check` (ADR-047) |
| RFC | [TPL-rfc.md](TPL-rfc.md) | Đề xuất thay đổi cần lấy ý kiến trước khi quyết; chốt → ADR (DOC-09) |
| Đầu mục tài liệu | [TPL-doc-index.md](TPL-doc-index.md) | `docs/_shared/<tài liệu>/_index.md` — tài liệu có mục nào, ai viết, hạn; PM ghi (ADR-047) |
| Biên bản họp | [TPL-meeting-note.md](TPL-meeting-note.md) | `assets/meeting-note/` — mục tiêu, quyết định, việc cần làm, câu hỏi mở, link, tài liệu bị ảnh hưởng |
| Link online | [TPL-link.md](TPL-link.md) | `assets/links/LNK-NNN-slug.md` — mỗi link khách một file: nguồn, bên giữ, quyền, lần kiểm gần nhất |
| Bài học | [TPL-lesson.md](TPL-lesson.md) | Một mục `LSN-NNN` trong `lessons.md` của vai / dự án — vòng đời `open → retired` |
| Khoảng trống platform | [TPL-platform-gap.md](TPL-platform-gap.md) | Một mục `PG-NNN` trong `memory/agents/{vai}/platform-gaps.md` — platform chưa có, đã tự viết |
| Bàn giao vai | [TPL-handover.md](TPL-handover.md) | `memory/agents/{vai}/handover-YYYY-MM-DD.md` — khi vai đổi người |
| Incident Report | [TPL-incident-report.md](TPL-incident-report.md) | Ghi nhận sự cố vận hành (SEV1–3) |
| Postmortem | [TPL-postmortem.md](TPL-postmortem.md) | Phân tích blameless sau sự cố nghiêm trọng/lặp lại |
| Hồ sơ công việc | [TPL-wrk-issue.md](TPL-wrk-issue.md) | `issues/WRK-NNN-slug/issue.md` — bối cảnh + mục tiêu + quyết định, gắn GitHub Issue |
| Nghiên cứu | [TPL-wrk-research.md](TPL-wrk-research.md) | `issues/WRK-NNN-slug/research.md` — phân tích, trade-off, spike, số liệu |
| Checklist công việc | [TPL-wrk-tasks.md](TPL-wrk-tasks.md) | `issues/WRK-NNN-slug/tasks.md` — checklist, tiến độ, điều chỉnh phạm vi |

## Governance (`docs-skeleton/_governance/`)

| File | Mô tả |
|------|-------|
| [business-glossary.md](../docs-skeleton/_governance/business-glossary.md) | SSOT trạng thái & thuật ngữ — DOC Status, DOC-16 catalog (Layer/Path/Priority) |
| [doc-versioning.md](../docs-skeleton/_governance/doc-versioning.md) | Version, header, Change Log |
| [lessons.md](../docs-skeleton/_governance/lessons.md) | Sổ bài học cả dự án (retro) |

Bảng tổng tài liệu `docs/_shared/doc-registry.md` sinh tự động từ các `_index.md`; chuỗi UC → FR → AC → TC do docgraph đi — không còn bảng registry / trace viết tay.

**Cấu trúc folder dự án:** copy [docs-skeleton](../docs-skeleton/README.md) → `{project-root}/docs/`.
