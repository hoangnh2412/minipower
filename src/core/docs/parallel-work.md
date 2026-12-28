# Làm việc song song (multi-BA / SA / PM)

[← Pipeline](pipeline.md) · [README](../../agents/README.md#skill-dùng-chung-agent-chính)

Dự án lớn thường chia **theo bounded context (module)** và **theo vai trò**. Minipower hỗ trợ song song khi có **hợp đồng tại biên** (integration spec, entity dùng chung, API contract).

> **Hai kiểu song song:** (1) **nhiều người** (multi-BA/SA/PM) — trang này; (2) **AI fan-out** theo module, hoặc theo task độc lập (`∥`) của kế hoạch người đã OK (ADR-043) — harness client (1 subagent / chiều, / module hoặc / task), đích về agent chính; Minipower không viết runtime fan-out. Cả hai **dùng chung** quy tắc bên dưới: một module = một owner, tránh sửa file chung đồng thời.
>
> **Mô hình: pipeline theo module, không phải barrier** (ADR-020 QĐ-14). Mỗi module một nhịp riêng; module xong trước đi tiếp trước, **không chờ nhau**. Người duyệt workflow mở từng nhánh; trong workflow đã duyệt, agent chính gọi vai kế khi bước kế có trong kế hoạch và đủ đầu vào tối thiểu — agent vai không gọi agent khác.
>
> **Mỗi module một nhịp riêng** ([ADR-020](../../../issues/archive/ADR-020-2026-08-20-minipower-3-che-do-du-an-gate-bang-hook.md) QĐ-14): module xong trước đi tiếp trước, **không** chờ nhau ở vạch đích nào. Con người quyết từng nhánh đã đủ thông tin để chảy tiếp chưa — đó chính là mô hình cả trang này mô tả.

## Phân vai mẫu

| Vai trò | Phase chính | Folder sở hữu | Ví dụ công việc |
|---------|-------------|---------------|-----------------|
| **BA1** — `business-analyst` | Requirements | `docs/{module-a}/` (`br` · `uc` · `fr` · `ac` · `nfr`) | Thu thập, phân tích module A |
| **BA2** — `business-analyst` | Requirements | `docs/{module-b}/` (`br` · `uc` · `fr` · `ac` · `nfr`) | Thu thập, phân tích module B |
| **SA** — `solution-architect` | Architecture | `docs/_shared/sad/` · `adr/` · `integration/` · `db/` · `api/` · `nfr/` + `sad.md` của feature | SAD, ERD, API, integration — phần dùng chung |
| **PM** — `project-manager` | Discovery, Planning | `docs/_shared/project-plan/` · `wbs/` · `*/_index.md` (đầu mục), `memory/` (DEC / open-Q) | Scope, WBS, timeline, milestone |

```mermaid
flowchart LR
  subgraph BA1["BA1 — Module A"]
    MOD_A["docs/{module-a}/"]
  end
  subgraph BA2["BA2 — Module B"]
    MOD_B["docs/{module-b}/"]
  end
  subgraph SA_ROLE["SA — Platform"]
    PLT["docs/_shared/ DOC-08–12"]
  end
  subgraph PM_ROLE["PM — Planning"]
    PLAN["DOC-14/15 · memory/"]
  end
  subgraph SYNC["Đồng bộ"]
    TM["docgraph (traces)"]
    MEM["memory/"]
  end
  BA1 --> TM
  BA2 --> TM
  SA_ROLE --> TM
  PM_ROLE --> TM
  BA1 --> MEM
  BA2 --> MEM
  SA_ROLE --> MEM
  PM_ROLE --> MEM
  MOD_A -.->|shared API / data| PLT
  MOD_B -.->|integration contract| PLT
  MOD_A -.->|FR Must · scope| PLAN
  MOD_B -.->|FR Must · scope| PLAN
  PLT -.->|assumption · TBD| PLAN
```

## SA không cần chờ BA xong toàn bộ

Trong lúc BA đang elicit từng module, SA có thể **song song** thiết kế:

| Hạng mục | Khi nào làm | Ghi chú |
|----------|-------------|---------|
| **Core base** | Sớm — sau DOC-03 + vài FR Must đầu tiên | Auth, tenant, logging, error model, pattern API chung |
| **Shared data model** | Khi có FR Must từ ≥1 module | Entity dùng chung; phần chưa rõ → **TBD** trong `memory/open-questions.md` |
| **Integration contract** | Khi 2 module cần gọi nhau | DOC-10 / sequence — nháp trong file bước `workflows/WF-yyyyMMddHHmm-slug/`, chốt vào `docs/_shared/integration/` |
| **API slice theo module** | Khi module có DOC-06 Must | OpenAPI từng phần — không chờ hết 18 DOC |

SA **không ghi đè** requirements trong `docs/{module}/` (`br` · `uc` · `fr` · `ac`) — thiếu FR thì ghi assumption / TBD, yêu cầu BA bổ sung.

## PM estimate & plan

PM **không cần chờ** toàn bộ SRS hoàn chỉnh để bắt đầu planning sơ bộ:

| Input từ | Dùng cho |
|----------|----------|
| DOC-03 scope + danh sách module | WBS khung, phân phase |
| DOC-06 Must-have (từng module) | Estimate từng khối |
| SA assumption / TBD platform | Buffer rủi ro kiến trúc |
| Complexity (planning skill) | Roadmap, milestone |

Cập nhật DOC-14/15 và `memory/memory.md` / open-questions **lặp lại** khi BA/SA làm rõ thêm — plan là living document đến khi duyệt bước bàn giao.

## Quy tắc song song

| # | Quy tắc |
|---|---------|
| 1 | **Một module = một owner** — chỉ owner sửa DOC-04–07 trong folder module đó |
| 2 | **SA chỉ phần của SA** — `docs/_shared/sad/` · `adr/` · `integration/` · `db/` · `api/` · `nfr/` và `sad.md` của feature; không sửa FR/UC của BA; thiếu thì TBD + note |
| 3 | **File dùng chung — tránh sửa cùng lúc:** mục của BRD (DOC-03), `_index.md` của tài liệu dùng chung (PM ghi). `docs/_shared/doc-registry.md` sinh tự động, không ai sửa tay |
| 4 | **Cross-module** — thống nhất qua `memory/open-questions.md` / DEC, DOC-10, không meeting dài không ghi |
| 5 | **MOD prefix cố định** — khai báo trong danh sách module của BRD (`{MOD}-FR-001`, …) |
| 6 | **Đăng ký module mới** — thêm vào DOC-03 trước khi tạo folder `docs/{module}/` |
| 7 | **DOC versioning** — đổi nội dung thì sửa tại chỗ, tăng `version` trong frontmatter; duyệt thì `status: approved` + `approved_by` / `approved_at` — [`doc-versioning.md`](../docs-skeleton/_governance/doc-versioning.md) |

## Điểm đồng bộ (sync)

| File / nơi | Vai trò |
|------------|---------|
| `memory/memory.md` | Entry cá nhân — hiện trạng + nhắc việc |
| `memory/decision-log.md` · `open-questions.md` | DEC / hỏi đội |
| docgraph (`docgraph_chain` · `docgraph_coverage`) | Trace UC → FR → AC — đọc từ `traces` trong frontmatter, không có file trace viết tay |
| `docs/_shared/doc-registry.md` | Bảng tổng tài liệu, mục, người viết — sinh từ các `_index.md` (`npm run docgraph:registry`) |
| `docs/_shared/brd/` | Module index, in/out scope |

**Sync ngắn định kỳ (~15 phút):** module nào đã có FR Must? Module mới trong DOC-03? SA có assumption cần BA xác nhận? FR nào còn thiếu AC (`docgraph_coverage`)?

## Mức tối thiểu để dev bắt đầu (không chờ hết 18 DOC)

| Mức | Artifact | Đủ cho |
|-----|----------|--------|
| 1 | DOC-06 FR + DOC-07 AC (một module) | Dev implement module đó |
| 2 | DOC-12 API slice (theo module) | Hai module gọi nhau qua contract |
| 3 | DOC-10 sequence hoặc DOC-08 process view | UC cross-module phức tạp |

## Xung đột thường gặp

| Tình huống | Sai | Đúng |
|------------|-----|------|
| Hai BA cùng sửa một file trace chung | Conflict | Không có file trace chung — mỗi người ghi `traces` trong artifact của module mình; docgraph gộp |
| SA chốt API trước FR | Lệch nghiệp vụ | Chờ FR liên quan hoặc draft + TBD + assumption |
| Dev cần contract giữa 2 module | Chờ SAD đầy đủ | SA xuất sequence / DOC-10 slice |
| Thay đổi UC đã duyệt của vai khác | Sửa trực tiếp DOC-05 | Ghi góp ý; owner sửa tại chỗ, tăng `version` (CR khi người yêu cầu) |

## Ví dụ prompt song song

```text
/minipower
Phase: requirements — module {module-a}, cập nhật DOC-05/06, owner BA1
```

```text
/minipower
Phase: architecture — shared data model + API contract giữa {module-a} và {module-b};
đọc FR Must hiện có, phần chưa rõ ghi TBD trong memory/open-questions.md
```

```text
/minipower
Phase: planning — WBS sơ bộ từ DOC-03 và FR Must đã có; ghi assumption vào memory/open-questions.md hoặc decision-log.md
```
