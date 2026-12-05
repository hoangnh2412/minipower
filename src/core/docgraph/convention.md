# Docgraph Convention

Quy ước cấu trúc tài liệu dự án dùng docgraph.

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
│   │   └── doc-registry.md      ← bảng tổng, SINH từ mọi _index.md (npm run docgraph:registry)
│   ├── _governance/  ← quy tắc riêng dự án (docgraph indexed)
│   └── {module}/     ← mỗi module 1 folder
│       ├── {sad|db|api|nfr}.md              ← module-level: xuyên feature, riêng module
│       └── {feature}/
│           └── {br|uc|fr|ac|nfr|tc|sad}.md
│
├── delivery/         ← OUTPUT: bàn giao
│   ├── _standard/    ← bộ khung chuẩn minipower
│   └── {client}/     ← format custom
│
└── memory/           ← minipower memory
    └── docgraph.db  ← SQLite index (gitignore)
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
| `{MOD}-{UC\|FR\|BR\|AC\|NFR\|TC\|CMP\|DEPLOY}-NNN` | frontmatter `id` hoặc heading / ô đầu bảng | có mã module · test case một tên `{MOD}-TC-NNN` (khuôn DOC-16) |
| `ADR-NNN` · `DOC-NN` | như trên | không mã module · `DOC-NN` là mã loại tài liệu, không xét trùng |
| `LNK-NNN` | frontmatter file `assets/links/` | không mã module · type `link` |
| `MTG-YYYY-MM-DD-NN` | frontmatter file `assets/meeting-note/` | không mã module · type `meeting` · NN = số thứ tự trong ngày |

File dưới `assets/` và file bước `workflows/WF-NNN-slug/NN-name.md` chỉ được đọc **frontmatter** — thân biên bản / sổ link / sổ làm việc nhắc ID artifact khác (heading, bảng — vd bảng «TC đỏ» của `NN-test.md`) không khai lại chúng.

File khai `id` ở frontmatter là file của artifact đó: heading / ô đầu bảng trong thân chỉ khai thêm ID **cùng loại** (vd `tc.md` khai nhiều TC, `fr.md` thêm `### {MOD}-FR-NNN`). ID loại khác ở heading / ô đầu bảng của file đó là **nhắc** — bảng ADR trong `sad.md`, heading nhóm theo FR trong `ac.md`.

**Khai trùng** (`docgraph:check` FAIL): một ID khai ở ≥ 2 file, hoặc trong một file khai ở hai ô đầu bảng / hai heading cùng cấp (bản chép). Frontmatter `id` + heading tiêu đề + dòng catalog + mục `### ID` của cùng một ID trong một file là **một** lần khai.

**Dòng bảng khai TC** (ô đầu `{MOD}-TC-NNN`) nhắc `{MOD}-AC-NNN` cùng dòng → cạnh `tests` TC → AC (provenance `row`) — cột `AC` của catalog DOC-16 đủ để nối, không cần chép vào `traces`.

## Frontmatter schema

Mỗi file artifact trong `docs/` **nên** có frontmatter YAML:

```yaml
---
id: TEN-FR-001           # bắt buộc nếu muốn docgraph index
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
  derived_from: [LNK-012]   # artifact lấy nội dung từ link khách → docgraph_impact(LNK-012) thấy artifact này
---
```

File không có frontmatter vẫn được index qua regex fallback (tìm ID pattern trong heading/table). Comment cuối dòng (`giá trị   # ghi chú`) được bỏ khi parse.

### Chiều trace

Bảng duy nhất cho tên quan hệ trong `traces` — khuôn `docs/_template/feature/` và `templates/frontmatter-*.md` khai đúng bảng này. Cạnh đi từ artifact khai `traces` tới ID trong danh sách.

| Cạnh | Khai ở | Máy đọc |
|---|---|---|
| FR → UC `refines` | `fr.md` | `docgraph_chain` · `docgraph_impact` |
| UC → BR `refines` | `uc.md` | như trên |
| FR ↔ AC `satisfies` | `fr.md` (FR → AC) · `ac.md` (AC → FR) — khai một phía là đủ | `fr-no-ac`: FR có AC khi có **bất kỳ** cạnh nào giữa FR và một artifact loại `ac` — chiều nào, tên rel nào cũng được |
| TC → AC `tests` | `tc.md`: `traces`, hoặc ô `AC` của dòng bảng khai TC (provenance `row`) | `ac-no-test` |
| NFR → FR `refines` | `nfr.md` | `docgraph_chain` · `docgraph_impact` |
| CMP → FR `refines` | `sad.md` | như trên |
| artifact → LNK `derived_from` | file lấy nội dung từ link khách (`br.md`, …) | `docgraph:links` tiêu chí 4 · 5 · `docgraph_impact(LNK-…)` |
| artifact → artifact `cascades` · `impacted_by` | `docgraph_impact_apply`, sau khi người duyệt phân tích ảnh hưởng | `docgraph_impact_context` |

File không có frontmatter `id` (vd `srs.md` gộp nhiều mục): ID cùng file sinh cạnh *cofile* (độ tin 0.8) theo đúng bảng — FR → AC `satisfies`, TC → AC `tests`.

### Link khách — `assets/links/LNK-NNN-slug.md`

Khuôn `TPL-link`: `id` · `kind: link` · `title` · `url` · `provider` · `received_from` · `owner_external` · `teams` · `access` (view\|comment\|edit\|none) · `module?` · `feature?` · `used_by` · `status` (active\|outdated\|revoked\|archived) · `added_by` · `added_at` · `last_checked` · `snapshot?`. Thành artifact type `link`; `used_by` không sinh cạnh (chỉ `docgraph:links` đọc). File không có `kind: link` và không có id `LNK-NNN` (vd README) không phải bản ghi link.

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

Agent lập kế hoạch theo bảng trên — mỗi type một chuỗi bước tiêu chuẩn; người duyệt workflow trước khi chạy, bớt / thêm / sửa lúc đó. Bước có thể skip: `status: skipped` + `skip_reason`.

**`done` nghĩa là đã có bằng chứng:** bước chỉ được đánh `done` khi file bước `NN-name.md` có mục `## Bằng chứng` có nội dung (máy kiểm — `workflow:check`, hook `workflow-gate`), tiêu chí `acceptance` đạt, và — với `gate` review / deliver / production — có `approvals` của bước (máy kiểm). Bằng chứng theo loại bước: `minipower-router-plan` § Tự kiểm.

Người duyệt ở ba chỗ, cộng production: `workflow.yaml` (phần tử `approvals` của workflow — chưa có thì không chạy bước nào) · bước `gate: review` · bước `gate: deliver` · bước `gate: production` (duyệt trước khi chạy). Bước `gate: none` agent chính đánh `done` sau khi agent vai tự kiểm đạt và ghi bằng chứng. Bản ghi duyệt là danh sách `approved_by` · `approved_at` · `content` (+ `source`, `evidence` tuỳ chọn) — bản ghi, chưa phải chữ ký máy xác thực được.

### `workflow.yaml`

Khuôn: [`templates/TPL-workflow.yaml`](../templates/TPL-workflow.yaml). Chỉ agent chính ghi; vai sở hữu bước ghi file bước `NN-name.md`.

| Trường | Ghi chú |
|---|---|
| `id` · `type` | bắt buộc — máy chặn khi thiếu (`workflow:check`) |
| `status` | `draft \| approved \| running \| done \| stopped`; `stopped` cần `stop_reason` |
| `approvals[]` | `approved_by` (id người trong `memory/tasks-config/members.json`) · `approved_at` (ISO 8601 có múi giờ) · `content` |
| `steps[]` | `id` (`NN-name` ≡ tên file bước) · `owner` (id vai, `rules.json → roles[].id`) · `gate` (`none \| review \| deliver \| production`) · `status` (`todo \| doing \| done \| skipped`) · `inputs` · `acceptance` · `approvals[]` · `skill` tuỳ chọn |
| `runs[]` | `step` · `role` · `at` — agent chính thêm trước mỗi lần gọi agent vai, không sửa dòng cũ |

Parse ở chế độ strict: YAML hỏng (thụt lề tab, khoá trùng, nháy / ngoặc không đóng, `|` `>` `{ }`) → lỗi kèm số dòng, file không được index. Index chỉ lưu thứ `docgraph_workflow_*` cần: hàng workflow + bước (khoá theo `id` bước; `approved_by` / `approved_at` lấy từ phần tử `approvals` đủ hai trường cuối cùng) + `impacts`.

## Docgraph index scope

| Folder | Indexed? | Ghi chú |
|---|---|---|
| `assets/links/` | ✅ | Chỉ frontmatter · type = link |
| `assets/meeting-note/` | ✅ | Chỉ frontmatter · type = meeting |
| `assets/` còn lại (`client/` `survey/` `archive/`) | ❌ | Tài nguyên thô |
| `workflows/` | ✅ | Parse workflow.yaml (strict) · file bước `NN-name.md` chỉ frontmatter |
| `docs/` | ✅ | Parse frontmatter + regex |
| `docs/_shared/**/_index.md` | ✅ | `kind: doc-index` → bảng `doc_index` / `doc_section`, không phải artifact |
| `docs/_governance/` | ✅ | Type = governance |
| `delivery/` | ❌ | Output sinh ra |

## Lệnh

| Lệnh | Làm gì | Chặn? |
|---|---|---|
| `npm run docgraph:index` (MCP `docgraph_index`) | index lại toàn bộ — không có chế độ incremental / một file, không nhận cờ / tham số | — |
| `npm run docgraph:check` (dự án khách: `node .minipower/core/docgraph/bin/check.js`) | index lại toàn bộ rồi kiểm trace — không cần `docgraph:index` trước; in số file đã index | FAIL (exit 1) khi ID khai trùng · file không index được; WARN khi FR chưa có AC · AC chưa có TC |
| `npm run docgraph:links` | rà sổ link theo 8 tiêu chí (bên dưới), nhóm theo `added_by`; đọc thẳng file, **không mở URL**, không gọi mạng | không — luôn exit 0 |
| `npm run docgraph:registry` | sinh `docs/_shared/doc-registry.md` từ mọi `_index.md`; `-- --check` exit 1 khi lệch | `--check` |
| `npm run workflow:check` (dự án khách: `node .minipower/core/hooks/bin/workflow-check.js [file \| thư mục]`) | soát `workflow.yaml`: chạy ngoài `steps` · `role` khác `owner` · chạy / `approved` khi chưa có `approved_by` + `approved_at` · chạy trước lúc duyệt · bước review / deliver / production thiếu người duyệt · sai khuôn · YAML hỏng; thiếu `content` chỉ cảnh báo. Không gọi mạng | FAIL (exit 1) |

Tiêu chí `docgraph:links`: (1) link `active` có `last_checked` cũ hơn N ngày — N = `rules.json → link_review_days`, chưa khai thì 30 (`DEFAULT_LINK_REVIEW_DAYS`), báo cáo in N và nguồn · (2) `active` mà `used_by` rỗng · (3) `used_by` trỏ ID không có trong graph · (4) artifact `derived_from` LNK không có trong `assets/links/` · (5) artifact `approved` có `derived_from` link chưa có `snapshot` · (6) hai file cùng `url` · (7) `access: none` hoặc `status: revoked` mà còn artifact `used_by` chưa `deprecated` · (8) thiếu `id` · `url` · `owner_external` · `added_by` · `last_checked`.

MCP: `docgraph_links` (chạy tiêu chí trên) · `docgraph_doc_index` (đầu mục một tài liệu; bỏ `doc` → liệt kê mọi tài liệu).

## Cấu hình MCP global (nhiều dự án)

Một process docgraph MCP phục vụ mọi dự án — giống CodeGraph. Cấu hình một lần trong settings global (Claude Code / O‍penCode / C‍ursor):

```json
{
  "mcpServers": {
    "docgraph": {
      "command": "node",
      "args": ["<đường-dẫn>/minipower/src/core/docgraph/mcp/server.js"]
    }
  }
}
```

Mỗi tool call truyền `projectPath` — path tuyệt đối tới file hoặc thư mục bất kỳ trong dự án đích. Server walk up tìm `memory/docgraph.db` (dự án đã index — ưu tiên) hoặc `docs/` (dự án theo convention nhưng chưa index lần đầu); không tìm thấy trong 20 cấp → lỗi rõ, không âm thầm fallback dự án khác.

Không truyền `projectPath` → fallback `DOCGRAPH_ROOT` rồi `MP_PROJECT_ROOT` (env) — chế độ per-project cũ, vẫn hoạt động để tương thích ngược. CLI (`bin/*.js`) không đổi, vẫn dùng `argv[0] ∥ MP_PROJECT_ROOT ∥ cwd()`.

## Indexing strategy

Không periodic scan. Mọi lần index là **index lại toàn bộ** (xoá DB rồi ghi mọi artifact trước, mọi cạnh sau): index từng file làm mất cạnh liên file (cạnh tới file index sau bị bỏ; index lại file đích thì cạnh trỏ vào nó bị xoá theo) — DB không được phụ thuộc lịch sử index. Index chạy khi:
1. Agent sửa file: MCP `docgraph_index` (không tham số)
2. Người gọi CLI: `docgraph:index`
3. `docgraph:check` / MCP `docgraph_check` — tự index trước khi kiểm, không cần `docgraph:index` trước
4. `docgraph_impact_apply` — sau khi ghi `traces`
5. Git hook post-commit (optional) · CI pipeline
