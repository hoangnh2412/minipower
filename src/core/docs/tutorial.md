# Tutorial — Từ file mô tả sơ đến bộ tài liệu dự án

[← README](README.md) · Xem thêm: [pipeline.md](pipeline.md) · [handoff](../../../contracts/handoff.md)

Hướng dẫn này trả lời câu hỏi: **“Tôi chỉ có một file mô tả sơ (không phải URD chuẩn chỉnh) — dùng Minipower thì làm gì tiếp, mỗi bước ra tài liệu gì?”**

Minipower không yêu cầu bạn có URD hoàn chỉnh ngay từ đầu. File mô tả sơ là **đầu vào hợp lệ** — nó đi vào `assets/`, được distill qua discovery thành DOC-01–03, rồi fan-out theo module.

---

## Tóm tắt một dòng

```text
File thô (assets/) → Discovery (DOC-01–03) → Requirements theo module (DOC-04–07, 19, 13)
→ Architecture (DOC-08–12) → Planning (DOC-14–15) → Delivery (DOC-16–17) → Duyệt bàn giao → CR khi người yêu cầu (DOC-18)
```

Con người chốt ở từng chặng; AI chuẩn bị nháp. Thiếu thì ghi `TBD`, không bịa.

---

## Trước khi bắt đầu

### Cài Minipower vào IDE

```bash
node cli/minipower.mjs install --agents business-analyst,project-manager
```

Chọn client (Cursor / Claude / OpenCode). Cài **theo agent** (ADR-047 QĐ-5): agent của vai bạn giữ + skill vai đó tham chiếu + `minipower-router*` dùng chung; không có `--agents` thì đọc `roles` trong `memory/profile.user.json` (chưa có cả hai → dừng). Skill không nạp sẵn vào agent — agent gọi skill khi cần. Chi tiết: [README gốc § Hướng dẫn bắt đầu](../../../README.md#hướng-dẫn-bắt-đầu).

### Khởi tạo dự án

Trong folder dự án (ví dụ `acme-order/`):

```bash
node .minipower/bin/minipower init
```

Script hỏi provider và bề mặt (`docs`, `backend`, `frontend`…). Kết quả:

| Thư mục | Vai trò |
|---------|---------|
| `assets/` | **Giữ bản gốc** — file mô tả sơ của bạn đặt ở đây (`client/`, `survey/`, `meeting-note/`, `links/`, `archive/`), không sửa |
| `workflows/` | Mỗi việc một `WF-yyyyMMddHHmm-slug/` — kế hoạch đã duyệt + sản phẩm từng bước; chưa phải artifact chính thức |
| `docs/` | Artifact chính thức (DOC-01 → DOC-18): `_shared/` dùng chung, `{module}/{feature}/` theo feature, `_governance/` quy tắc dự án |
| `delivery/` | Gói bàn giao biên dịch từ `docs/` |
| `memory/` | Sổ đội: `decision-log.md`, `open-questions.md`, `doc-debt.md`; `agents/` bài học từng vai |

Cấu trúc `docs/` copy từ [docs-skeleton](../docs-skeleton/README.md); DOC nào sống ở đâu theo `rules.json → doc_paths`. Mọi dự án dùng **cùng khung folder**. Tài liệu xây dần theo tiến trình, cuối cùng tổng hợp; chỗ chưa điền ghi `memory/doc-debt.md`.

---

## Ví dụ đầu vào

Giả sử bạn có file `assets/client/yeu-cau-ban-hang.md`:

```markdown
# Yêu cầu sơ — Module bán hàng

Khách hàng ABC muốn team sales tạo đơn hàng trên web, gửi duyệt cho trưởng phòng,
sau đó đẩy sang kế toán. Hiện đang dùng Excel, hay sai số, không biết đơn nào đã duyệt.

Cần làm trong Q2. Ngân sách chưa chốt. Tích hợp ERP sau — đợt 1 chỉ cần export CSV.
```

Đây **chưa phải** URD, BRD hay SRS — và **không cần** chuẩn hóa trước khi đưa vào Minipower.

---

## Bước 0 — Lưu file gốc, không sửa

| Việc | Ai | Đầu ra |
|------|-----|--------|
| Copy file mô tả sơ vào `assets/client/` (khách gửi) hoặc `assets/survey/` (khảo sát) | Bạn | File gốc nguyên vẹn |
| (Tuỳ chọn) Ghi chú phiên làm việc vào file bước của workflow đang làm, vd `workflows/WF-202612120930-ban-hang/01-discovery.md` | Bạn + AI | Nháp trao đổi |

**Quy tắc:** `assets/` = bản gốc tham chiếu. Nội dung chốt distill vào `docs/`, không sửa file trong `assets/`.

---

## Bước 1 — Discovery: từ file thô → phạm vi dự án

**Skill:** `minipower-discovery-survey`  
**Prompt mẫu:**

> `@assets/client/yeu-cau-ban-hang.md` — Khảo sát painpoint, lập DOC-01 đến 03. Chưa viết FR/AC.

**Trước khi elicit:** AI chạy premise gate (`minipower-router-deliberation`) — xác nhận *có đáng làm không* (PROCEED / RESHAPE / STOP). Verdict do **bạn** quyết.

### Đầu ra

Mỗi tài liệu dùng chung là một folder: đầu mục `_index.md` (PM ghi), mỗi mục một file `NN-slug.md`; khung nội dung theo template DOC cùng số.

| DOC | Folder | Nội dung chính |
|-----|--------|----------------|
| **DOC-01** | `docs/_shared/vision/` | Vì sao làm, mục tiêu kinh doanh, success metrics |
| **DOC-02** | `docs/_shared/stakeholder/` | Stakeholder, RACI sơ bộ |
| **DOC-03** | `docs/_shared/brd/` | **In/out scope**, danh sách module, assumption |

Ví dụ sau discovery, DOC-03 có thể khai báo:

```text
Module in scope:
- ORD — Đơn hàng (Must, đợt 1)
- RPT — Báo cáo export CSV (Should, đợt 1)

Out of scope:
- Tích hợp ERP realtime (đợt 2)
```

### Điểm chốt (H1 — Discovery → Requirements)

Bạn review DOC-03: scope và danh sách module đã đúng chưa?  
Chưa ổn → sửa DOC-01–03, **không** nhảy sang viết FR.

**QC (tuỳ chọn):** `minipower-review-business-analyst` — soi gói khảo sát (đã nhảy giải pháp sớm chưa?).

### Nếu cần báo giá trước ký hợp đồng (H0)

Luồng presales — **sau** discovery, **trước** SRS đầy đủ:

1. `minipower-architecture-solution-lite` → phương án mức bán (`SOL-*`)
2. `minipower-presales-estimation-ulnl` → estimate
3. `minipower-presales-quotation` → tờ giá

Presales **không** khảo sát lại và **không** thay BA viết FR.

---

## Bước 2 — Requirements: từng module một

**Skill:** `minipower-analyze-srs`  
**Tiên quyết:** DOC-03 đã review (H1).  
**Folder:** `docs/{module}/{feature}/` — mỗi module một owner; feature copy từ `docs/_template/feature/`.

**Prompt mẫu (module ORD):**

> Module ORD trong DOC-03. Viết DOC-04 → 05 → 19 → 06 → 07 cho luồng tạo và duyệt đơn. Prefix ID: ORD.

### Thứ tự khuyến nghị và đầu ra

| Bước | DOC | File (trong `docs/ord/tao-duyet-don/`) | Nội dung |
|------|-----|----------------------------------------|----------|
| 1 | **DOC-04** | `br.md` | Rule nghiệp vụ: trạng thái đơn, ai duyệt, giới hạn số tiền… |
| 2 | **DOC-05** | `uc.md` | Actor, UC: `ORD-UC-001` Tạo đơn, `ORD-UC-002` Duyệt đơn… |
| 3 | **DOC-19** | `design/ord/` (ngoài `docs/`) | Wireframe / luồng màn hình (cổng chốt trước SRS chi tiết) |
| 4 | **DOC-06** | `fr.md` | Functional requirements: `ORD-FR-001`, `ORD-FR-002`… trace UC/BR |
| 5 | **DOC-07** | `ac.md` | AC Gherkin: `ORD-AC-001` trỏ `ORD-FR-001` |
| 6 | **DOC-13** | `nfr.md` (theo feature) · `docs/_shared/nfr/` (cả dự án) | NFR: performance, security, audit… |

Trace ghi ngay trong frontmatter `traces` của từng file (`ORD-AC-001` `satisfies` `ORD-FR-001`); docgraph đi chuỗi UC → FR → AC (`docgraph_chain`), không có bảng trace viết tay.

### Điểm chốt trong module

- Prototype (DOC-19) đã phản ánh đúng luồng nghiệp vụ?
- FR Must-have đủ để SA thiết kế slice đầu tiên?

**QC (tuỳ chọn):** `minipower-review-business-analyst` — trace UC→FR→AC, negative case.

### Nhiều module — không chờ nhau

`ORD` có thể qua H2 (sang kiến trúc) trong khi `RPT` còn đang viết UC. Mỗi module một nhịp — xem [parallel-work.md](parallel-work.md).

| Boundary | Điều kiện tối thiểu (per module) |
|----------|-----------------------------------|
| **H2** Requirements → Architecture | DOC-06 + DOC-13 draft của module đó |
| **H3** Requirements → Planning | DOC-06 Must-have của module đó |

---

## Bước 3 — Architecture: giải pháp kỹ thuật

**Skill:** `minipower-architecture-sad`  
**Tiên quyết:** DOC-06 + DOC-13 của module đang thiết kế (H2).  
**Folder:** `docs/_shared/` (phần dùng chung) · `docs/{module}/{feature}/sad.md` (ERD, API, component của feature)

**Prompt mẫu:**

> Thiết kế SAD và API slice cho module ORD. Trace `ORD-FR-001`… `ORD-FR-00N`. Viết DOC-08, 09, 10, 11, 12.

### Đầu ra

| DOC | Folder | Nội dung |
|-----|--------|----------|
| **DOC-08** | `docs/_shared/sad/` | SAD 4+1 views |
| **DOC-09** | `docs/_shared/adr/ADR-NNN-slug.md` | Quyết định kiến trúc — 1 ADR / quyết định |
| **DOC-10** | `docs/_shared/integration/` | Tích hợp (đợt 1: export CSV) |
| **DOC-11** | `docs/_shared/db/` | ERD, entity Order, OrderLine… |
| **DOC-12** | `docs/_shared/api/` | OpenAPI: `POST /orders`, `PATCH /orders/{id}/approve`… |

API và data model **phải trace** về FR (`ORD-FR-*`).

### Điểm chốt (H4 — Architecture → Implementation)

Đủ DOC-08 + DOC-11 + DOC-12 **slice** cho module → dev có thể bắt đầu code (repo code riêng, nếu có).

Trước khi code, AI có thể chạy `minipower-router-readiness` — liệt kê **một lượt** tiền đề còn thiếu; bạn chọn trả lời / hoãn ghi nợ / bỏ qua.

**QC (tuỳ chọn):** `minipower-review-solution-architect` · bảo mật thiết kế: `minipower-review-devsecops`.

---

## Bước 4 — Planning: kế hoạch và ước lượng

**Skill:** `minipower-plan-project`  
**Tiên quyết:** DOC-03 + FR Must-have (H3).

| DOC | Folder | Nội dung |
|-----|--------|----------|
| **DOC-14** | `docs/_shared/wbs/` | WBS, Story Point / estimate |
| **DOC-15** | `docs/_shared/project-plan/` | Lịch, milestone, rủi ro tiến độ |

PM **không** sửa FR — chỉ lập kế hoạch từ SRS đã có.

---

## Bước 5 — Delivery: test và triển khai

### QA

**Skill:** `minipower-test-strategy`

| DOC | File | Nội dung |
|-----|------|----------|
| **DOC-16** | `docs/ord/tao-duyet-don/tc.md` | Chiến lược test, test case `ORD-TC-001` → `ORD-AC-001` |

**Boundary H5:** DOC-07 AC + DOC-16 → QA bắt đầu viết/ chạy test.

### Ops

**Skill:** `minipower-ops-deploy`

| DOC | File | Nội dung |
|-----|------|----------|
| **DOC-17** | `docs/_shared/deploy/` | Runbook deploy, cutover checklist |

**Boundary H6:** build artifact + DOC-17 → go-live.

---

## Bước 6 — Duyệt bàn giao

Khi DOC-01–07 + chuỗi trace UC → FR → AC khép (`docgraph_coverage`) + review DOC-08–12 đạt mức duyệt:

1. PM/sponsor duyệt — artifact ghi `status: approved` + `approved_by` / `approved_at`
2. Sinh lại bảng tổng `docs/_shared/doc-registry.md` (`npm run docgraph:registry`) — không sửa tay

Sau khi duyệt, thay đổi mặc định **sửa tại chỗ** (cập nhật nội dung, tăng `version`, báo vai bị ảnh hưởng); CR chỉ mở khi người yêu cầu rõ ràng.

**Rà còn thiếu:** `minipower-doc-registry` — nhắc DOC chưa điền (không sửa nội dung FR).

---

## Bước 7 — Change Request (khi người yêu cầu)

**Skill:** `minipower-analyze-cr` (nội dung) + `minipower-plan-cr-track` (ticket)

| DOC | File | Nội dung |
|-----|------|----------|
| **DOC-18** | `docs/_shared/changes/cr-register.md` | Sổ CR |
| CR | `docs/_shared/changes/CR-003.md` | Mô tả, ID artifact bị ảnh hưởng (`docgraph_impact`), quyết định — artifact sửa tại chỗ, tăng `version` |

---

## Sơ đồ luồng đầy đủ

```mermaid
flowchart TB
  subgraph input [Đầu vào]
    RAW["File mô tả sơ\nassets/"]
  end

  subgraph discovery [Discovery]
    D1[DOC-01 Vision]
    D2[DOC-02 Stakeholder]
    D3[DOC-03 BRD + module list]
  end

  subgraph req [Requirements — per module]
    R4[DOC-04 BR]
    R5[DOC-05 UC]
    R19[DOC-19 Prototype]
    R6[DOC-06 FR]
    R7[DOC-07 AC]
    R13[DOC-13 NFR]
  end

  subgraph arch [Architecture]
    A8[DOC-08 SAD]
    A9[DOC-09 ADR]
    A10[DOC-10 Integration]
    A11[DOC-11 Data]
    A12[DOC-12 API]
  end

  subgraph plan [Planning]
    P14[DOC-14 WBS]
    P15[DOC-15 Plan]
  end

  subgraph delivery [Delivery]
    Q16[DOC-16 Test]
    O17[DOC-17 Deploy]
  end

  RAW --> D1 & D2 & D3
  D3 -->|H1 chốt scope| R4
  R4 --> R5 --> R19 --> R6 --> R7
  R6 --> R13
  R6 -->|H2| A8
  A8 --> A9 & A10 & A11 & A12
  A12 -->|H4 code| IMPL[Implementation]
  D3 -->|H3| P14 --> P15
  R7 --> Q16
  A12 --> O17
  D1 & D2 & D3 & R6 & R7 & A8 & A12 --> APPR["Đã duyệt (approved)"]
  APPR -.->|CR khi người yêu cầu| CR["docs/_shared/changes/ (DOC-18)"]
```

---

## Bảng tra nhanh: bước → skill → DOC

| # | Bạn có gì | Làm gì tiếp | Skill | DOC ra |
|---|-----------|-------------|-------|--------|
| 0 | File mô tả sơ | Copy vào `assets/` | — | — |
| 1 | File trong `assets/` | Khảo sát, chốt scope | `minipower-discovery-survey` | 01, 02, 03 |
| 1b | Cần báo giá | Phương án mức bán + giá | `architecture-solution-lite` → presales | SOL-* (không phải DOC) |
| 2 | DOC-03 đã review | Viết SRS theo module | `minipower-analyze-srs` | 04, 05, 19, 06, 07, 13 |
| 3 | FR draft module X | Thiết kế kiến trúc slice X | `minipower-architecture-sad` | 08, 09, 10, 11, 12 |
| 4 | FR Must-have | Lập kế hoạch | `minipower-plan-project` | 14, 15 |
| 5a | AC + test cần | Chiến lược test | `minipower-test-strategy` | 16 |
| 5b | Sắp deploy | Runbook | `minipower-ops-deploy` | 17 |
| 6 | Gói đủ duyệt | Duyệt bàn giao | (thủ công + doc-registry) | `status: approved` |
| 7 | Người yêu cầu CR | CR | `analyze-cr` + `plan-cr-track` | 18 + `docs/_shared/changes/` |

---

## Cách gọi AI trong từng bước

| Cách | Ví dụ |
|------|-------|
| Chat Agent + mô tả việc | *“Khảo sát file trong assets, lập DOC-01 đến 03”* |
| `/minipower-router` + mô tả | Dispatcher chọn lá phù hợp; việc nhiều bước → kế hoạch `workflow.yaml` |
| `/minipower-discovery-survey` | Gọi thẳng lá discovery |
| `@` file SKILL | `@src/skills/minipower-discovery-survey/SKILL.md` |
| `@` file DOC đang sửa | Hook `auto-routing` gắn phase theo DOC |

Agent sẽ thông báo: *Sẽ chạy `minipower-…` để xử lý …* trước khi làm.

---

## Việc không nên làm

| Sai | Đúng |
|-----|------|
| Viết FR ngay từ file thô, bỏ qua DOC-03 | Discovery trước → chốt scope → rồi SRS |
| Sửa file trong `assets/` | Distill vào `docs/`; `assets/` giữ nguyên |
| Chờ mọi module xong mới thiết kế kiến trúc | Module xong trước đi trước (H2/H4 per module) |
| Bịa nghiệp vụ khi thiếu thông tin | Ghi `TBD` + câu hỏi vào `memory/open-questions.md` |
| Sửa artifact `approved` của vai khác | Ghi góp ý cho owner, không sửa |

---

## Liên kết

- [pipeline.md](pipeline.md) — nguyên tắc pipeline 6 phase
- [parallel-work.md](parallel-work.md) — nhiều module song song
- [Template DOC-01→19](../templates/README.md) — khung copy-paste
- [docs-skeleton](../docs-skeleton/README.md) — cấu trúc folder `docs/`
- [handoff](../../../contracts/handoff.md) — boundary H0–H6
- [trace-spine](../../../contracts/trace-spine.md) — quy tắc ID UC/FR/AC
