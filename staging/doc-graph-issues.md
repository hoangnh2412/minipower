# Doc-Graph — Kế hoạch task

Parent: #3 (Gom DOC theo feature)

## Tổng quan

Hai thay đổi song song:
1. **Cấu trúc tài liệu dự án** — 4 folder (assets, workflows, docs, delivery) gắn với vòng đời phát triển
2. **Doc-graph** — SQLite graph index, truy vấn qua MCP, CI gate

Triết lý:
- Markdown (frontmatter) = source of truth
- SQLite graph = chỉ mục (projection, rebuild bất cứ lúc nào)
- MCP server = giao diện chính cho agent
- CLI = giao diện cho người + CI
- Logic deterministic, không dùng LLM
- Con người phê duyệt mọi bước workflow

## Quyết định đã chốt

| # | Quyết định | Chốt |
|---|---|---|
| 1 | Folder tài liệu khách hàng | `assets/client/` |
| 2 | Workflow templates | Trong minipower repo, dự án đích dùng hoặc tự thêm |
| 3 | Skip bước workflow | Có, `status: skipped` trong workflow.yaml |
| 4 | `_governance/` indexing | Doc-graph index, artifact type `governance` |
| 5 | Delivery convert | Tool riêng trong minipower, có dependency (pandoc, docx/xlsx lib) |
| 6 | Reject flow | Người chỉ ra điểm sửa → agent sửa đúng điểm đó → review lại |

## Cấu trúc tài liệu dự án

```
project-root/
│
├── assets/                             ← INPUT: tài nguyên thu thập
│   ├── archive/                        ← lưu trữ, nghiên cứu cũ
│   ├── meeting-note/                   ← biên bản họp
│   ├── survey/                         ← kết quả khảo sát
│   └── client/                         ← tài liệu từ khách hàng
│
├── workflows/                          ← PROCESS: workspace theo từng công việc
│   ├── WF-001-tenant-crud/             ← feature development
│   │   ├── workflow.yaml               ← metadata + steps + approval
│   │   ├── 01-discovery.md
│   │   ├── 02-requirements.md
│   │   ├── 03-design.md
│   │   ├── 04-plan.md
│   │   ├── 05-develop.md
│   │   ├── 06-test.md
│   │   ├── 07-review.md
│   │   └── 08-deliver.md
│   │
│   ├── WF-002-fix-login-realm/         ← bugfix
│   │   ├── workflow.yaml
│   │   ├── 01-diagnose.md
│   │   ├── 02-plan.md
│   │   ├── 03-fix.md
│   │   ├── 04-test.md
│   │   ├── 05-review.md
│   │   └── 06-deliver.md
│   │
│   └── WF-003-poc-realtime/            ← research/POC
│       ├── workflow.yaml
│       ├── 01-discovery.md
│       ├── 02-brainstorm.md
│       ├── 03-research.md
│       ├── 04-prototype.md
│       ├── 05-evaluate.md
│       └── 06-decision.md
│
├── docs/                               ← TRUTH: tài liệu sống, chuẩn minipower
│   ├── _shared/                        ← cross-cutting
│   │   ├── vision.md                   ← tầm nhìn, business case
│   │   ├── brd.md                      ← business requirements
│   │   ├── nfr.md                      ← NFR cross-cutting (SYS-NFR-*)
│   │   ├── glossary.md                 ← thuật ngữ
│   │   ├── project-plan.md             ← kế hoạch tổng
│   │   └── adr/                        ← architecture decision records
│   │
│   ├── _governance/                    ← quy tắc riêng DỰ ÁN (doc-graph indexed)
│   │   ├── system-design-fe.md         ← thiết kế hệ thống FE
│   │   ├── system-design-be.md         ← thiết kế hệ thống BE
│   │   ├── development-rules.md        ← nguyên tắc phát triển
│   │   ├── coding-conventions.md       ← quy ước code
│   │   └── testing-strategy.md         ← chiến lược test
│   │
│   ├── tenant/                         ← MODULE
│   │   ├── README.md                   ← module overview
│   │   ├── tenant-crud/                ← FEATURE
│   │   │   ├── br.md                   ← business rules (TEN-BR-*)
│   │   │   ├── uc.md                   ← use cases (TEN-UC-*)
│   │   │   ├── fr.md                   ← functional requirements (TEN-FR-*)
│   │   │   ├── ac.md                   ← acceptance criteria (TEN-AC-*)
│   │   │   └── tc.md                   ← test cases (TEN-TC-*)
│   │   └── tenant-hierarchy/
│   │       ├── br.md
│   │       ├── uc.md
│   │       ├── fr.md
│   │       └── ac.md
│   │
│   └── org/                            ← MODULE
│       ├── README.md
│       └── org-crud/
│           ├── fr.md
│           └── ac.md
│
├── delivery/                           ← OUTPUT: bàn giao
│   ├── _standard/                      ← bộ khung chuẩn minipower
│   │   ├── templates/                  ← template cho từng loại tài liệu
│   │   │   ├── BRD.template.md
│   │   │   ├── SRS.template.md
│   │   │   └── Test-Report.template.md
│   │   └── output/                     ← kết quả generate
│   │       ├── BRD-v1.0.docx
│   │       └── SRS-v1.0.docx
│   │
│   └── {client-name}/                  ← format custom cho khách hàng
│       ├── templates/
│       └── output/
│
└── memory/                             ← minipower memory (giữ nguyên)
    ├── profile.json
    ├── doc-graph.db                    ← doc-graph SQLite index
    └── ...
```

## Workflow types — templates trong minipower

| Type | Bước | Dùng khi |
|---|---|---|
| `feature` | discovery → requirements → design → plan → develop → test → review → deliver | Tính năng mới |
| `bugfix` | diagnose → plan → fix → test → review → deliver | Sửa lỗi |
| `refactor` | analyze → design → plan → refactor → test → review | Cải tiến code |
| `research` | discovery → brainstorm → research → prototype → evaluate → decision | Nghiên cứu/POC |

Templates nằm tại: `src/router/doc-graph/templates/workflow-{type}.yaml`

Dự án đích có thể thêm workflow type riêng mà không đụng minipower.

### workflow.yaml schema

```yaml
id: WF-001
title: Xây dựng CRUD tenant
type: feature                     # feature | bugfix | refactor | research | custom
status: in-progress               # draft | in-progress | done | cancelled
module: TEN
feature: tenant-crud
created: 2026-11-20
updated: 2026-11-26
owner: hoangnh

steps:
  - name: discovery
    status: approved              # pending | in-progress | review | approved | skipped
    approved_by: hoangnh
    approved_at: 2026-11-20
  - name: requirements
    status: approved
    approved_by: hoangnh
    approved_at: 2026-11-21
  - name: design
    status: in-progress
  - name: plan
    status: pending
  - name: develop
    status: pending
  - name: test
    status: pending
  - name: review
    status: pending
  - name: deliver
    status: pending

impacts:                          # artifact bị ảnh hưởng
  - TEN-FR-001
  - TEN-FR-002
  - TEN-AC-001

docs_updated: []                  # file docs/ đã update khi workflow done
```

### Approval flow

```
Agent làm bước N
    → status: review
    → Người duyệt
        → approved → agent làm bước N+1
        → rejected (kèm điểm cần sửa)
            → agent sửa đúng điểm đó (không mở rộng)
            → status: review (lần 2)
            → Người duyệt lại
```

### Skip flow

Người quyết skip một bước:
```yaml
  - name: plan
    status: skipped
    skip_reason: "bugfix đơn giản, không cần plan riêng"
```

Agent không tự skip — người quyết.

## Doc-graph scope

| Folder | Index? | Cách index | Artifact type |
|---|---|---|---|
| `assets/` | ❌ | — | — |
| `workflows/` | ✅ | Parse `workflow.yaml` | `workflow` |
| `docs/{module}/{feature}/*.md` | ✅ | Parse frontmatter | uc, fr, br, ac, nfr, tc, cmp, deploy |
| `docs/_shared/*.md` | ✅ | Parse frontmatter | doc, adr |
| `docs/_governance/*.md` | ✅ | Parse frontmatter hoặc file metadata | `governance` |
| `delivery/` | ❌ | — | — |

## SQLite schema

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ═══ NODES: Artifact ═══
CREATE TABLE IF NOT EXISTS artifact (
  id            TEXT PRIMARY KEY,
  type          TEXT NOT NULL,          -- uc|fr|br|ac|nfr|tc|cmp|deploy|adr|doc|governance
  module        TEXT,
  feature       TEXT,
  title         TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'draft',
  version       TEXT,
  file_path     TEXT,
  start_line    INTEGER,
  hash          TEXT,
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_artifact_type        ON artifact (type);
CREATE INDEX IF NOT EXISTS idx_artifact_module       ON artifact (module);
CREATE INDEX IF NOT EXISTS idx_artifact_module_type  ON artifact (module, type);
CREATE INDEX IF NOT EXISTS idx_artifact_file         ON artifact (file_path);
CREATE INDEX IF NOT EXISTS idx_artifact_status       ON artifact (status);

-- ═══ EDGES: Link ═══
CREATE TABLE IF NOT EXISTS link (
  from_id       TEXT NOT NULL REFERENCES artifact(id) ON DELETE CASCADE,
  to_id         TEXT NOT NULL REFERENCES artifact(id) ON DELETE CASCADE,
  rel           TEXT NOT NULL,          -- satisfies|tests|refines|implements|impacts|depends|supersedes|governs
  provenance    TEXT NOT NULL DEFAULT 'explicit',
  confidence    REAL NOT NULL DEFAULT 1.0,
  file_path     TEXT,
  line          INTEGER,
  PRIMARY KEY (from_id, to_id, rel)
);

CREATE INDEX IF NOT EXISTS idx_link_to              ON link (to_id);
CREATE INDEX IF NOT EXISTS idx_link_rel             ON link (rel);
CREATE INDEX IF NOT EXISTS idx_link_provenance      ON link (provenance);

-- ═══ FILES ═══
CREATE TABLE IF NOT EXISTS file (
  path          TEXT PRIMARY KEY,
  module        TEXT,
  hash          TEXT NOT NULL,
  artifact_count INTEGER NOT NULL DEFAULT 0,
  indexed_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ═══ WORKFLOWS ═══
CREATE TABLE IF NOT EXISTS workflow (
  id            TEXT PRIMARY KEY,       -- WF-001
  title         TEXT NOT NULL,
  type          TEXT NOT NULL,          -- feature|bugfix|refactor|research|custom
  status        TEXT NOT NULL DEFAULT 'draft',
  module        TEXT,
  feature       TEXT,
  owner         TEXT,
  created_at    TEXT,
  updated_at    TEXT,
  file_path     TEXT                    -- workflows/WF-001-tenant-crud/workflow.yaml
);

CREATE INDEX IF NOT EXISTS idx_workflow_status      ON workflow (status);
CREATE INDEX IF NOT EXISTS idx_workflow_module      ON workflow (module);

-- ═══ WORKFLOW STEPS ═══
CREATE TABLE IF NOT EXISTS workflow_step (
  workflow_id   TEXT NOT NULL REFERENCES workflow(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  seq           INTEGER NOT NULL,       -- thứ tự bước
  status        TEXT NOT NULL DEFAULT 'pending',  -- pending|in-progress|review|approved|skipped
  approved_by   TEXT,
  approved_at   TEXT,
  skip_reason   TEXT,
  PRIMARY KEY (workflow_id, name)
);

-- ═══ WORKFLOW ↔ ARTIFACT IMPACT ═══
CREATE TABLE IF NOT EXISTS workflow_impact (
  workflow_id   TEXT NOT NULL REFERENCES workflow(id) ON DELETE CASCADE,
  artifact_id   TEXT NOT NULL REFERENCES artifact(id) ON DELETE CASCADE,
  action        TEXT NOT NULL DEFAULT 'update',   -- create|update|delete
  PRIMARY KEY (workflow_id, artifact_id)
);

-- ═══ META ═══
CREATE TABLE IF NOT EXISTS meta (
  key           TEXT PRIMARY KEY,
  value         TEXT NOT NULL
);
```

## Dependency graph

```
T-cleanup ───────────────────────────────────────────────────────────
    │
    ├──→ T0 (folder convention + workflow templates)
    │
    └──→ T1 (schema + store)
              │
              ├──→ T2 (parser: frontmatter + workflow.yaml)
              │       │
              │       └──→ T3 (indexer: full/incremental/single-file)
              │               │
              │               ├──→ T4 (checker: CI gate)
              │               │
              ├──→ T5 (traverser: BFS/DFS/impact/path/coverage)
              │       │
              │       ├──→ T6 (CLI: index/check/query)
              │       │
              │       └──→ T7 (MCP server)
              │
              └──→ T8 (refs + CI template update)
                      │
                      └──→ T9 (delivery script: template + compile)
                              │
                              └──→ T10 (pilot platform/tenant)
```

---

## T-cleanup — Xoá toàn bộ trace-store cũ

**Mô tả:** Xoá sạch code, test, schema, tham chiếu của trace-check/trace-store cũ. Làm TRƯỚC khi xây mới.

**File xoá:**
- `src/router/hooks/lib/trace-store.js`
- `src/router/hooks/lib/trace-check.js`
- `src/router/hooks/bin/trace-check.js`
- `src/router/hooks/test/trace-check.test.js`
- `src/router/templates/trace.sql`
- `src/router/project-skeleton/memory/trace.sql`

**File sửa:**
- `src/router/hooks/package.json` — xoá script `trace:check`
- `src/router/project-skeleton/.gitlab-ci.yml` — comment out job
- Mọi file import từ `trace-store.js` hoặc `trace-check.js` — xoá import

**Acceptance criteria:**
- [ ] Không còn file trace-store.js, trace-check.js, bin/trace-check.js
- [ ] Không còn trace.sql ở 2 chỗ cũ
- [ ] `npm test` xanh
- [ ] `npm run gen:check` xanh
- [ ] Grep `trace-store|trace-check` trong hooks/ trả về 0 (trừ changelog/ADR)

**Phụ thuộc:** Không. Làm đầu tiên.

---

## T0 — Folder Convention + Workflow Templates

**Mô tả:** Định nghĩa cấu trúc 4 folder, tạo workflow type templates, viết frontmatter schema.

**File tạo:**
- `src/router/doc-graph/convention.md` — quy ước folder, frontmatter schema, ví dụ sử dụng 3 tình huống
- `src/router/doc-graph/templates/workflow-feature.yaml` — template feature development
- `src/router/doc-graph/templates/workflow-bugfix.yaml` — template bug fixing
- `src/router/doc-graph/templates/workflow-refactor.yaml` — template refactoring
- `src/router/doc-graph/templates/workflow-research.yaml` — template research/POC
- `src/router/doc-graph/templates/frontmatter-*.md` — template mẫu cho fr.md, ac.md, br.md...
- `src/router/project-skeleton/` — cập nhật skeleton theo cấu trúc mới (assets/, workflows/, docs/, delivery/)
- `contracts/trace-spine.md` — cập nhật cấu trúc folder + frontmatter schema

**Acceptance criteria:**
- [ ] 4 workflow type templates có đủ bước + workflow.yaml schema
- [ ] Frontmatter schema: trường bắt buộc, trường tuỳ chọn, giá trị hợp lệ
- [ ] Template file mẫu có frontmatter đầy đủ
- [ ] Skeleton phản ánh cấu trúc 4 folder
- [ ] Convention doc giải thích cách dùng 3 tình huống (dự án mới, cũ, CR)
- [ ] Governance file convention: frontmatter cho `_governance/` files

**Phụ thuộc:** Không. Chạy song song T1.

---

## T1 — Schema + Store

**Mô tả:** SQLite schema (artifact, link, file, workflow, workflow_step, workflow_impact, meta) + store.js.

**File tạo:**
- `src/router/doc-graph/schema.sql`
- `src/router/doc-graph/lib/store.js`
- `src/router/doc-graph/test/store.test.js`

**Acceptance criteria:**
- [ ] Schema tạo đúng 7 bảng + indexes khi DB chưa tồn tại
- [ ] `open()` tạo DB mới hoặc mở DB cũ
- [ ] `close()` đóng DB an toàn
- [ ] `meta.schema_version` ghi khi tạo mới
- [ ] WAL mode bật, FK constraints bật
- [ ] Node ≥ 22 bắt buộc; Node < 22 throw rõ ràng
- [ ] CRUD: artifact, link, file, workflow, workflow_step, workflow_impact
- [ ] `transaction(db, fn)` wrapper
- [ ] `clearAll(db)` xoá toàn bộ data
- [ ] Unit test: tạo DB temp, verify schema, CRUD mọi bảng

**Phụ thuộc:** Không.

---

## T2 — Parser

**Mô tả:** Parse 2 loại file: markdown (frontmatter → artifacts + links) và workflow.yaml (→ workflow + steps + impacts).

**File tạo:**
- `src/router/doc-graph/lib/parser.js`
- `src/router/doc-graph/test/parser.test.js`

**Acceptance criteria:**

Markdown parser:
- [ ] Parse YAML frontmatter (`--- ... ---`) → extract id, type, module, feature, version, status, traces
- [ ] Frontmatter khai traces → links provenance=explicit, confidence=1.0
- [ ] File không có frontmatter → fallback regex `ID_RE`, provenance=cofile, confidence=0.8
- [ ] Regex bỏ qua placeholder `{MOD}-FR-001`
- [ ] Phân biệt declaration (heading/table) vs reference
- [ ] `ID_RE` mở rộng: UC, FR, BR, AC, NFR, TC, CMP, DEPLOY, TEST, ADR, DOC
- [ ] Governance files: type=governance, frontmatter hoặc file name → artifact
- [ ] Tính SHA-256 hash nội dung file

Workflow parser:
- [ ] Parse `workflow.yaml` → workflow + steps + impacts
- [ ] Validate type ∈ {feature, bugfix, refactor, research, custom}
- [ ] Validate step status ∈ {pending, in-progress, review, approved, skipped}
- [ ] Skipped steps: đọc skip_reason
- [ ] Tính SHA-256 hash file

Output:
- [ ] Markdown: `{ artifacts[], links[], hash, filePath }`
- [ ] Workflow: `{ workflow, steps[], impacts[], hash, filePath }`

Unit test: file có frontmatter, không có, mixed, rỗng, placeholder, governance, workflow.yaml đầy đủ, workflow.yaml thiếu trường.

**Phụ thuộc:** T1.

---

## T3 — Indexer

**Mô tả:** Walk docs/ + workflows/, gọi parser, upsert vào SQLite. 3 chế độ: full, incremental, single-file. Không periodic scan.

**File tạo:**
- `src/router/doc-graph/lib/indexer.js`
- `src/router/doc-graph/test/indexer.test.js`

**Acceptance criteria:**

Chế độ 1 — Full rebuild (`--rebuild`):
- [ ] Xoá toàn bộ data trong DB (giữ schema)
- [ ] Walk `docs/` + `workflows/` recursive, skip: `_template`, `_legacy`, `node_modules`, `.git`
- [ ] Parse + insert tất cả `*.md` (frontmatter/regex) + `workflow.yaml`
- [ ] Dùng cho lần đầu hoặc cấu trúc thay đổi lớn

Chế độ 2 — Incremental (mặc định):
- [ ] Walk docs/ + workflows/ → tính hash
- [ ] So hash vs DB: giống → skip, khác → update, mới → insert
- [ ] File trên DB nhưng không còn trên disk → delete (cascade xoá artifact + link)
- [ ] Trả `{ indexed, skipped, deleted, total, errors[] }`

Chế độ 3 — Single-file (`--file <path>`):
- [ ] Chỉ parse + update 1 file, KHÔNG walk toàn bộ
- [ ] Nhanh nhất — agent vừa sửa file nào thì index lại file đó
- [ ] File bị xoá trên disk → delete từ DB

Chung:
- [ ] Transaction: mỗi file là 1 transaction
- [ ] Chỉ xử lý `*.md` và `workflow.yaml`
- [ ] Không index `assets/` và `delivery/`

Trigger policy — KHÔNG periodic scan:
1. Lần đầu: `--rebuild`
2. Agent sửa file: MCP `doc_graph_index({file: ...})`
3. Người gọi CLI: `doc:index`
4. Git hook post-commit (optional)
5. CI pipeline

Unit test: full rebuild, incremental (skip/update/delete), single-file, workflow indexing.

**Phụ thuộc:** T1, T2.

---

## T4 — Checker (CI gate)

**Mô tả:** CI gate trên indexed graph. FAIL/WARN findings.

**File tạo:**
- `src/router/doc-graph/lib/checker.js`
- `src/router/doc-graph/test/checker.test.js`

**Acceptance criteria:**
- [ ] FAIL `duplicate-id`: ID khai ≥ 2 file
- [ ] FAIL `unknown-id`: ID nhắc nhưng không khai
- [ ] WARN `fr-no-ac`: FR chưa có AC (chỉ khi AC tồn tại)
- [ ] WARN `ac-no-test`: AC chưa có Test (chỉ khi TC tồn tại)
- [ ] **Không phạt vì tài liệu chưa viết**
- [ ] `formatReport()` output tương thích format cũ
- [ ] Exit code: 0 = không FAIL, 1 = có FAIL
- [ ] Unit test: golden path, duplicate, unknown, fr-no-ac, ac-no-test, "không phạt chưa viết"

**Phụ thuộc:** T1, T3.

---

## T5 — Traverser (Graph Algorithms)

**Mô tả:** BFS/DFS/impact/path/coverage/orphans/stats + workflow queries. Logic thuần, không LLM.

**File tạo:**
- `src/router/doc-graph/lib/traverser.js`
- `src/router/doc-graph/test/traverser.test.js`

**Acceptance criteria:**

Artifact queries:
- [ ] `chain(id, depth)` — forward BFS
- [ ] `impact(id, depth)` — reverse BFS
- [ ] `neighbors(id, rel?)` — direct edges in + out
- [ ] `path(from, to, maxHops)` — shortest path, confidence tích lũy
- [ ] `coverage(module?)` — `{type: {total, draft, approved, linked, orphan}}`
- [ ] `orphans()` — artifacts không có edge
- [ ] `stats()` — `{nodes, edges, modules[], provenance breakdown, byType}`
- [ ] `search(query, type?, module?)` — LIKE search trên id + title

Workflow queries:
- [ ] `workflowStatus(id?)` — trạng thái workflow + steps
- [ ] `workflowsByModule(module)` — workflows cho module
- [ ] `workflowImpacts(id)` — artifacts bị ảnh hưởng bởi workflow
- [ ] `artifactWorkflows(artifactId)` — workflow nào đụng artifact này

Governance queries:
- [ ] `governanceList()` — danh sách governance docs
- [ ] `governanceForArtifact(id)` — governance nào áp dụng cho artifact

Chung:
- [ ] Prepared statements, không string concat SQL
- [ ] Unit test: graph fixture 15+ nodes, test từng hàm

**Phụ thuộc:** T1.

---

## T6 — CLI

**Mô tả:** 3 entry points: index, check, query.

**File tạo:**
- `src/router/doc-graph/bin/index.js`
- `src/router/doc-graph/bin/check.js`
- `src/router/doc-graph/bin/query.js`

**Acceptance criteria:**
- [ ] `bin/index.js [root] [--rebuild] [--file <path>]`
- [ ] `bin/check.js [root]` — exit code 0/1
- [ ] `bin/query.js <command> [args]`:
  - `chain <id> [--depth N]`
  - `impact <id> [--depth N]`
  - `neighbors <id> [--rel TYPE]`
  - `path <from> <to> [--max N]`
  - `coverage [module]`
  - `orphans`
  - `stats`
  - `search <query> [--type TYPE] [--module MOD]`
  - `workflow [id]` — workflow status
  - `workflows [--module MOD] [--status STATUS]`
  - `governance [--for ARTIFACT_ID]`
- [ ] `--json` flag cho machine-readable output
- [ ] Human-readable default (bảng/tree)

**Phụ thuộc:** T3, T4, T5.

---

## T7 — MCP Server

**Mô tả:** MCP server (stdio transport) expose doc-graph tools.

**File tạo:**
- `src/router/doc-graph/mcp/server.js`
- `src/router/doc-graph/test/server.test.js`

**Acceptance criteria:**

Artifact tools:
- [ ] `doc_graph_index` — build/rebuild/single-file index
- [ ] `doc_graph_chain` — trace chain
- [ ] `doc_graph_impact` — reverse impact
- [ ] `doc_graph_neighbors` — direct neighbors
- [ ] `doc_graph_path` — shortest path
- [ ] `doc_graph_coverage` — coverage per module
- [ ] `doc_graph_orphans` — isolated artifacts
- [ ] `doc_graph_stats` — graph summary
- [ ] `doc_graph_search` — search artifacts
- [ ] `doc_graph_check` — run CI checks

Workflow tools:
- [ ] `doc_graph_workflow_status` — workflow + steps status
- [ ] `doc_graph_workflow_list` — list workflows by module/status
- [ ] `doc_graph_workflow_impacts` — artifacts affected by workflow

Governance tools:
- [ ] `doc_graph_governance` — list or find applicable governance docs

Chung:
- [ ] Stdio transport, MCP protocol chuẩn
- [ ] JSON Schema input cho mọi tool
- [ ] Structured JSON output
- [ ] Node ESM, không dependency ngoài `node:*`
- [ ] README hướng dẫn cấu hình MCP

**Phụ thuộc:** T1, T5.

---

## T8 — Cập nhật tham chiếu + CI template

**Mô tả:** Cập nhật refs từ trace-check sang doc-graph, CI template hoạt động.

**File sửa:**
- `src/router/hooks/package.json` — thêm scripts doc:index, doc:check, doc:query + alias trace:check
- `src/router/project-skeleton/.gitlab-ci.yml` — đổi path
- `src/router/project-skeleton/` — skeleton theo cấu trúc 4 folder mới
- `contracts/trace-spine.md` — cập nhật
- `AGENTS.md`, `README.md` — cập nhật tham chiếu
- `evals/checks/` — cập nhật eval

**Acceptance criteria:**
- [ ] `npm test` xanh
- [ ] `npm run gen:check` xanh
- [ ] `npm run link:check` xanh
- [ ] CI template hoạt động
- [ ] `trace:check` alias chạy doc-graph checker
- [ ] Skeleton có 4 folder: assets/, workflows/, docs/, delivery/

**Phụ thuộc:** T4, T6, T7.

---

## T9 — Delivery Script

**Mô tả:** Script compile docs/ → delivery output (docx, xlsx). Template-driven, không LLM.

**File tạo:**
- `src/router/doc-graph/delivery/compile.js` — main script
- `src/router/doc-graph/delivery/formats/docx.js` — markdown → docx converter
- `src/router/doc-graph/delivery/formats/xlsx.js` — structured data → xlsx converter
- `src/router/doc-graph/delivery/test/compile.test.js`
- `package.json` — thêm dependency: pandoc wrapper hoặc `docx`/`exceljs`

**Logic (không LLM):**
1. Đọc delivery template (markdown với placeholder `{{module.fr}}`)
2. Đọc docs/ files → parse frontmatter + body
3. Gắn nội dung vào template
4. Convert → docx (pandoc) hoặc xlsx (exceljs)
5. Output vào `delivery/{profile}/output/`

**Acceptance criteria:**
- [ ] Template placeholder syntax rõ ràng
- [ ] Compile SRS từ docs/ → markdown gom → docx
- [ ] Compile Test Report từ docs/ → xlsx
- [ ] `_standard/` templates có sẵn ít nhất BRD + SRS
- [ ] Custom client template hoạt động mà không đụng `_standard/`
- [ ] Script chạy từ CLI: `doc:deliver [--profile standard] [--format docx]`
- [ ] Unit test: compile từ fixture docs/ → verify output tồn tại

**Phụ thuộc:** T3 (cần indexed docs để biết file nào gom).

---

## T10 — Pilot platform/tenant

**Mô tả:** Áp toàn bộ lên dự án platform, module tenant.

### 10a. Cấu trúc folder
- Tạo `assets/` (giữ nguyên nếu đã có)
- Tạo `workflows/WF-001-tenant-crud/` — workflow feature cho tenant
- Đổi `docs/03-modules/tenant/DOC-04,05,06,07` → `docs/tenant/tenant-crud/{br,uc,fr,ac}.md`
- Di chuyển project-level docs → `docs/_shared/`
- Di chuyển ADR → `docs/_shared/adr/`
- Tạo `docs/_governance/` cho system design, dev rules
- Tạo `delivery/_standard/` với template mẫu
- Thêm frontmatter YAML vào mọi file

### 10b. Doc-graph
- `doc:index --rebuild` → build graph
- `doc:check` → verify
- `doc:query chain TEN-FR-001`
- `doc:query coverage TEN`
- `doc:query workflow WF-001`
- `doc:query governance --for TEN-FR-001`

### 10c. MCP + test
- Cấu hình MCP server cho Claude Code
- Test MCP tools từ agent thật

### 10d. Delivery
- Compile docs/ → SRS.docx thử
- Verify output

### 10e. Đo 6 metric

| # | Metric | Cách đo |
|---|---|---|
| 1 | Số file agent mở cho 1 task | Đếm Read calls |
| 2 | Số file người mở để đọc 1 yêu cầu | Người đếm |
| 3 | Tìm được feature bị ảnh hưởng? | Có/Không + thời gian |
| 4 | Token input cho 1 task | So transcript: grep+Read vs MCP |
| 5 | Token khôi phục context đầu phiên | Token trước khi agent làm thật |
| 6 | Token impact analysis cross-module | Token cho CR đụng ≥2 module |

**Phụ thuộc:** T0–T9.

---

## Thứ tự thực hiện

```
T-cleanup (xoá trace-store cũ)
    │
    ├──→ T0 (folder convention + workflow templates)    ─── song song
    │
    └──→ T1 (schema + store)
              │
              └──→ T2 (parser) → T3 (indexer)
                                    │
                      T4 (checker) ←┤
                                    │
                      T5 (traverser)←┘
                           │
                T6 (CLI) ←─┤
                           │
                T7 (MCP) ←─┘
                    │
                T8 (refs + CI)
                    │
                T9 (delivery script)
                    │
                T10 (pilot tenant)
```

Mỗi task tự kiểm: viết test trước, implement cho test xanh.
