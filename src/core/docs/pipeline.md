# Pipeline & luồng artifact

[← README](../../agents/README.md#skill-dùng-chung-agent-chính) · Tiếp: [Làm việc song song](parallel-work.md)

Minipower mô hình hóa vòng đời dự án hệ thống doanh nghiệp theo thứ tự **nghiệp vụ trước — giải pháp sau**:

```text
Business Goal → Stakeholder → Process → Requirement → Solution → Planning → Delivery
```

| Giai đoạn | Vai trò chính | Đầu ra chính |
|-----------|---------------|--------------|
| Discovery | `business-analyst` · `project-manager` | Phạm vi, stakeholder, BRD, danh sách module |
| Requirements | `business-analyst` (theo module) · `designer` (prototype) | UC, BR, Prototype, FR, AC, NFR |
| Architecture | `solution-architect` | SAD, ADR, tích hợp, data model, API |
| Planning | `project-manager` · `business-analyst` | WBS, ước lượng, kế hoạch, roadmap |
| Delivery | `quality-control` · `business-analyst` · `devsecops` | Test strategy, triển khai, go-live |
| Change control | `business-analyst` · `solution-architect` · `project-manager` | CR, delta |

Pipeline **không bắt buộc tuần tự tuyệt đối** sau khi đã có scope (DOC-03): nhiều module requirements và phần platform có thể tiến **song song** nếu tuân quy tắc ownership và điểm đồng bộ — xem [parallel-work.md](parallel-work.md).

## Nguyên tắc

| # | Nguyên tắc | Ý nghĩa |
|---|------------|---------|
| 1 | **Không nhảy giải pháp sớm** | Chưa rõ scope / FR thì không chốt kiến trúc chi tiết |
| 2 | **Ghi assumption** | Mọi giả định ghi rõ; đánh dấu TBD thay vì bịa |
| 3 | **Tìm requirement thiếu** | Chủ động hỏi negative case, edge case, NFR |
| 4 | **Đánh giá rủi ro** | Mỗi phase nêu rủi ro và phụ thuộc |
| 5 | **Một module — một owner** | Tránh nhiều người sửa cùng folder module |
| 6 | **Distill, không nhồi draft** | File bước trong `workflows/` + memory = working; `docs/` = artifact chính thức |
| 7 | **Trace xuyên suốt** | UC → FR → AC → test; cập nhật `traces` trong frontmatter khi có thay đổi — docgraph đi chuỗi (`docgraph_chain`) |
| 8 | **Thay đổi có kiểm soát** | Sau khi duyệt — sửa tại chỗ, tăng `version`, báo vai bị ảnh hưởng; CR chỉ khi người yêu cầu |

## Luồng artifact

```mermaid
flowchart LR
  A["assets/"] --> B["workflows/WF-yyyyMMddHHmm-slug/"]
  B --> C["docs/"]
  C --> D["delivery/"]
  C -.->|CR khi người yêu cầu| E["docs/_shared/changes/CR-NNN.md"]
```

| Bước | Thư mục | Ai làm | Mô tả |
|------|---------|--------|--------|
| 1 | `assets/` | `presales` · `business-analyst` · `project-manager` · `support` | Lưu bản gốc tài liệu khách, khảo sát, biên bản họp, link online — **không sửa** |
| 2 | `workflows/WF-yyyyMMddHHmm-slug/` | Vai sở hữu bước | `workflow.yaml` (kế hoạch đã duyệt) + file từng bước, kể cả `00-deliberation.md`; phân tích tự do → workflow loại `research` |
| 3 | `memory/memory.md` + DEC/open-Q | mọi vai (`memory/agents/{vai}/` riêng từng vai) | Entry cá nhân + sổ đội phẳng |
| 4 | `docs/` | vai chủ của từng tài liệu / mục (`writes` trong `rules.json → roles`) | Artifact chính thức — distill từ file bước / memory |
| 5 | `delivery/` | `project-manager` | Gói bàn giao biên dịch từ `docs/` |
| 6 | `docs/_shared/changes/` | `business-analyst` (CR) · `project-manager` (sổ CR) | CR (khi người yêu cầu) — một CR một file, trỏ ID artifact bị ảnh hưởng |

## Phase → DOC

Đường dẫn từng DOC: `rules.json → doc_paths`.

| Phase | Skill / prompt | Memory | Docs | DOC |
|-------|----------------|--------|------|-----|
| Discovery | `Phase: discovery` | `memory/` | `docs/_shared/vision/` · `stakeholder/` · `brd/` | 01–03 |
| Requirements | `Phase: requirements` | `memory/` | `docs/{module}/{feature}/` (`br` · `uc` · `fr` · `ac`) · `docs/_shared/nfr/` · `design/{module}/` | 04–07, 13, 19 |
| Architecture | `Phase: architecture` | `memory/` | `docs/_shared/sad/` · `adr/` · `integration/` · `db/` · `api/` | 08–12 |
| Planning | `Phase: planning` | `memory/` | `docs/_shared/wbs/` · `project-plan/` | 14–15 |
| Delivery | `Phase: delivery` | `memory/` | `docs/{module}/{feature}/tc.md` · `docs/_shared/deploy/` | 16–17 |
| Change control | `Phase: change-control` | `memory/` | `docs/_shared/changes/` | 18 |

**Tiên quyết phase:**

- Requirements: DOC-03 scope đã review; module đăng ký trong BRD
- Architecture: DOC-06 + DOC-13 **draft tối thiểu** theo module đang thiết kế
- Planning: DOC-03 + đủ FR Must-have (ít nhất sơ bộ) để ước lượng
- Duyệt bàn giao: DOC-01–07 + chuỗi trace UC → FR → AC khép (`docgraph_coverage`) + review DOC-08–12

## Luồng trong một module (BA)

```mermaid
flowchart LR
  BR[DOC-04 BR] --> UC[DOC-05 UC] --> PROTO[DOC-19 Prototype] --> FR[DOC-06 FR] --> AC[DOC-07 AC]
  UC -.->|traces| TM["docgraph (docgraph_chain)"]
  PROTO -.->|cổng chốt| G["SAMPLE mục 6"]
  FR -.-> TM
  AC -.-> TM
```

> **Điểm chốt của người ([ADR-020](../../../issues/archive/ADR-020-2026-08-20-minipower-3-che-do-du-an-gate-bang-hook.md) QĐ-11):** giữa các bước có những điểm **nên** có người chốt và ghi DEC — nhưng **không hook nào chặn trên chữ ký**. Cái chặn được bằng máy là *tồn tại DOC tiền đề* (`prereq-gate`, theo module), và cả nó cũng mở bằng `BYPASS`. Bảng điểm chốt: [SAMPLE mục 6](../templates/SAMPLE-agents.md) — **dữ liệu tham chiếu**, không phải rào. Mỗi module đi theo nhịp riêng (QĐ-14). Prototype (DOC-19) sinh HTML wireframe qua MCP ngoài (hoãn).

## Luồng kiến trúc (SA)

```mermaid
flowchart LR
  MOD["docs/{module}/{feature}/ FR·UC"]
  SAD[DOC-08 SAD] --> ADR[DOC-09 ADR] --> INT[DOC-10 Integration] --> DM[DOC-11 Data Model] --> API[DOC-12 API]
  MOD -->|trace FR/UC| SAD
  MOD -->|thống nhất biên module| API
```
