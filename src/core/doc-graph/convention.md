# Doc-Graph Convention

Quy ước cấu trúc tài liệu dự án dùng doc-graph.

## Cấu trúc 4 folder

```
project-root/
├── assets/           ← INPUT: tài nguyên thu thập
│   ├── archive/      ← lưu trữ, nghiên cứu cũ, snapshot link (LNK-NNN-YYYY-MM-DD.pdf)
│   ├── links/        ← sổ link online của khách — mỗi link 1 file LNK-NNN-slug.md (indexed)
│   ├── meeting-note/ ← biên bản họp YYYY-MM-DD-{loại}-{slug}.md (indexed)
│   ├── survey/       ← kết quả khảo sát
│   └── client/       ← tài liệu từ khách hàng
│
├── workflows/        ← PROCESS: workspace theo từng công việc
│   └── WF-NNN-slug/  ← mỗi workflow 1 folder
│       ├── workflow.yaml
│       └── NN-step-name.md
│
├── docs/             ← TRUTH: tài liệu sống, chuẩn minipower
│   ├── _shared/      ← tài liệu dùng chung mọi vai — mỗi tài liệu 1 folder, mỗi mục 1 file
│   │   ├── {tài liệu}/          ← vd vision/, guide/user-guide/
│   │   │   ├── _index.md        ← đầu mục (kind: doc-index) — PM ghi
│   │   │   └── NN-slug.md       ← 1 file / mục
│   │   └── doc-registry.md      ← bảng tổng, SINH từ mọi _index.md (npm run doc:registry)
│   ├── _governance/  ← quy tắc riêng dự án (doc-graph indexed)
│   └── {module}/     ← mỗi module 1 folder
│       └── {feature}/
│           └── {br|uc|fr|ac|nfr|tc|sad}.md
│
├── delivery/         ← OUTPUT: bàn giao
│   ├── _standard/    ← bộ khung chuẩn minipower
│   └── {client}/     ← format custom
│
└── memory/           ← minipower memory
    └── doc-graph.db  ← SQLite index (gitignore)
```

## Quy ước đặt tên

| Thành phần | Quy ước | Ví dụ |
|---|---|---|
| Module folder | viết thường, không prefix | `tenant/`, `org/`, `iam/` |
| Feature folder | viết thường, gạch nối | `tenant-crud/`, `tenant-hierarchy/` |
| Artifact file | tên theo loại, viết thường | `fr.md`, `ac.md`, `br.md`, `uc.md`, `tc.md` |
| Workflow folder | `WF-NNN-slug` | `WF-001-tenant-crud/` |
| Shared prefix | `_` cho folder đặc biệt | `_shared/`, `_governance/` |
| Link khách | `LNK-NNN-slug.md` trong `assets/links/` | `LNK-012-quy-trinh-duyet.md` |
| Biên bản họp | `YYYY-MM-DD-{loại}-{slug}.md` trong `assets/meeting-note/` | `2026-11-29-requirement-duyet-ho-so.md` |
| Mục tài liệu dùng chung | `NN-slug.md` — số giữ thứ tự đọc | `01-gioi-thieu.md` |

## ID

| ID | Khai ở | Ghi chú |
|---|---|---|
| `{MOD}-{UC\|FR\|BR\|AC\|NFR\|TC\|CMP\|DEPLOY\|TEST}-NNN` | frontmatter `id` hoặc heading / ô đầu bảng | có mã module |
| `ADR-NNN` · `DOC-NN` | như trên | không mã module |
| `LNK-NNN` | frontmatter file `assets/links/` | không mã module · type `link` |
| `MTG-YYYY-MM-DD-NN` | frontmatter file `assets/meeting-note/` | không mã module · type `meeting` · NN = số thứ tự trong ngày |

File dưới `assets/` chỉ được đọc **frontmatter** — thân biên bản / sổ link nhắc ID artifact khác (heading, bảng) không khai lại chúng.

## Frontmatter schema

Mỗi file artifact trong `docs/` **nên** có frontmatter YAML:

```yaml
---
id: TEN-FR-001           # bắt buộc nếu muốn doc-graph index
kind: FR                 # UC|FR|BR|AC|NFR|TC|CMP|DEPLOY|governance|link|meeting
module: TEN              # mã module (optional cho cross-cutting)
feature: tenant-crud     # tên feature (optional)
version: 1.0.0           # semver (optional)
status: draft            # draft|review|approved|deprecated
traces:                  # quan hệ (optional)
  satisfies:             # rel type
    - TEN-AC-001         # target artifact ID
    - TEN-AC-002
  refines:
    - TEN-UC-001
  derived_from: [LNK-012]   # artifact lấy nội dung từ link khách → doc_graph_impact(LNK-012) thấy artifact này
---
```

File không có frontmatter vẫn được index qua regex fallback (tìm ID pattern trong heading/table). Comment cuối dòng (`giá trị   # ghi chú`) được bỏ khi parse.

### Link khách — `assets/links/LNK-NNN-slug.md`

Khuôn `TPL-link`: `id` · `kind: link` · `title` · `url` · `provider` · `received_from` · `owner_external` · `teams` · `access` (view\|comment\|edit\|none) · `module?` · `feature?` · `used_by` · `status` (active\|outdated\|revoked\|archived) · `added_by` · `added_at` · `last_checked` · `snapshot?`. Thành artifact type `link`; `used_by` không sinh cạnh (chỉ `doc:links` đọc). File không có `kind: link` và không có id `LNK-NNN` (vd README) không phải bản ghi link.

### Biên bản họp — `assets/meeting-note/`

Khuôn `TPL-meeting-note`: `id: MTG-…` · `kind: meeting` · `type` · `chair` · `date` · `teams` · `module?` · `workflow?` · `status` (draft\|sent\|confirmed) · `visibility` (internal\|client). Thành artifact type `meeting`.

### Đầu mục tài liệu dùng chung — `docs/_shared/<tài liệu>/_index.md`

```yaml
---
kind: doc-index
title: Hướng dẫn sử dụng
writer_default: business-analyst   # vai viết mục chưa gán
sections:
  - file: 01-gioi-thieu.md
    title: Giới thiệu
    writer: project-manager
    due: 2026-12-10
    status: done                   # todo | writing | done
---
```

**Không** phải artifact (không ID, không cạnh): lưu vào bảng `doc_index` + `doc_section`. Tài liệu = thư mục chứa `_index.md`. Mục thiếu `file` → lỗi index. `_index.md` không có `kind: doc-index` được index như markdown thường.

## Workflow types

| Type | Bước | Dùng khi |
|---|---|---|
| `feature` | discovery → requirements → design → plan → develop → test → review → deliver | Tính năng mới |
| `bugfix` | diagnose → plan → fix → test → review → deliver | Sửa lỗi |
| `refactor` | analyze → design → plan → refactor → test → review | Cải tiến code |
| `research` | discovery → explore → research → prototype → evaluate → decision | Nghiên cứu/POC, phân tích tự do |

Bảng là gợi ý; bước thật do kế hoạch quyết (`minipower-router-plan`: mỗi task một bước). Bước có thể skip: `status: skipped` + `skip_reason`.

Người duyệt ở ba chỗ, cộng production: `workflow.yaml` (phần tử `approvals` của workflow — chưa có thì không chạy bước nào) · bước `gate: review` · bước `gate: deliver` · bước `gate: production` (duyệt trước khi chạy). Bước `gate: none` agent tự đánh `done` sau tự kiểm. Bản ghi duyệt là danh sách `approved_by` · `approved_at` · `content` (+ `source`, `evidence` tuỳ chọn) — bản ghi, chưa phải chữ ký máy xác thực được.

### `workflow.yaml`

Khuôn: [`templates/TPL-workflow.yaml`](../templates/TPL-workflow.yaml). Chỉ agent chính ghi; vai sở hữu bước ghi file bước `NN-name.md`.

| Trường | Ghi chú |
|---|---|
| `id` · `type` | bắt buộc — máy chặn khi thiếu (`workflow:check`) |
| `status` | `draft \| approved \| running \| done \| stopped`; `stopped` cần `stop_reason` |
| `approvals[]` | `approved_by` (id người trong `memory/tasks-config/members.json`) · `approved_at` (ISO 8601 có múi giờ) · `content` |
| `steps[]` | `id` (`NN-name` ≡ tên file bước) · `owner` (id vai, `rules.json → roles[].id`) · `gate` (`none \| review \| deliver \| production`) · `status` (`todo \| doing \| done \| skipped`) · `inputs` · `acceptance` · `approvals[]` · `skill` tuỳ chọn |
| `runs[]` | `step` · `role` · `at` — agent chính thêm trước mỗi lần gọi agent vai, không sửa dòng cũ |

Parse ở chế độ strict: YAML hỏng (thụt lề tab, khoá trùng, nháy / ngoặc không đóng, `|` `>` `{ }`) → lỗi kèm số dòng, file không được index. Index chỉ lưu thứ `doc_graph_workflow_*` cần: hàng workflow + bước (khoá theo `id` bước; `approved_by` / `approved_at` lấy từ phần tử `approvals` đủ hai trường cuối cùng) + `impacts`.

## Doc-graph index scope

| Folder | Indexed? | Ghi chú |
|---|---|---|
| `assets/links/` | ✅ | Chỉ frontmatter · type = link |
| `assets/meeting-note/` | ✅ | Chỉ frontmatter · type = meeting |
| `assets/` còn lại (`client/` `survey/` `archive/`) | ❌ | Tài nguyên thô |
| `workflows/` | ✅ | Parse workflow.yaml (strict) |
| `docs/` | ✅ | Parse frontmatter + regex |
| `docs/_shared/**/_index.md` | ✅ | `kind: doc-index` → bảng `doc_index` / `doc_section`, không phải artifact |
| `docs/_governance/` | ✅ | Type = governance |
| `delivery/` | ❌ | Output sinh ra |

## Lệnh

| Lệnh | Làm gì | Chặn? |
|---|---|---|
| `npm run doc:index` | build / rebuild index | — |
| `npm run doc:check` | kiểm trace trên index | FAIL khi ID sai / trùng |
| `npm run doc:links` | rà sổ link theo 8 tiêu chí (bên dưới), nhóm theo `added_by`; đọc thẳng file, **không mở URL**, không gọi mạng | không — luôn exit 0 |
| `npm run doc:registry` | sinh `docs/_shared/doc-registry.md` từ mọi `_index.md`; `-- --check` exit 1 khi lệch | `--check` |
| `npm run workflow:check` (dự án khách: `node .minipower/core/hooks/bin/workflow-check.js [file \| thư mục]`) | soát `workflow.yaml`: chạy ngoài `steps` · `role` khác `owner` · chạy / `approved` khi chưa có `approved_by` + `approved_at` · chạy trước lúc duyệt · bước review / deliver / production thiếu người duyệt · sai khuôn · YAML hỏng; thiếu `content` chỉ cảnh báo. Không gọi mạng | FAIL (exit 1) |

Tiêu chí `doc:links`: (1) link `active` có `last_checked` cũ hơn N ngày — N = `rules.json → link_review_days`, chưa khai thì 30 (`DEFAULT_LINK_REVIEW_DAYS`), báo cáo in N và nguồn · (2) `active` mà `used_by` rỗng · (3) `used_by` trỏ ID không có trong graph · (4) artifact `derived_from` LNK không có trong `assets/links/` · (5) artifact `approved` có `derived_from` link chưa có `snapshot` · (6) hai file cùng `url` · (7) `access: none` hoặc `status: revoked` mà còn artifact `used_by` chưa `deprecated` · (8) thiếu `id` · `url` · `owner_external` · `added_by` · `last_checked`.

MCP: `doc_graph_links` (chạy tiêu chí trên) · `doc_graph_doc_index` (đầu mục một tài liệu; bỏ `doc` → liệt kê mọi tài liệu).

## Indexing strategy

Không periodic scan. Index chạy khi:
1. Lần đầu: `doc:index --rebuild`
2. Agent sửa file: MCP `doc_graph_index({file: "..."})`
3. Người gọi CLI: `doc:index`
4. Git hook post-commit (optional)
5. CI pipeline
