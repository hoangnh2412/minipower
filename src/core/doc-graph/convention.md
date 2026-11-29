# Doc-Graph Convention

Quy ước cấu trúc tài liệu dự án dùng doc-graph.

## Cấu trúc 4 folder

```
project-root/
├── assets/           ← INPUT: tài nguyên thu thập
│   ├── archive/      ← lưu trữ, nghiên cứu cũ
│   ├── meeting-note/ ← biên bản họp
│   ├── survey/       ← kết quả khảo sát
│   └── client/       ← tài liệu từ khách hàng
│
├── workflows/        ← PROCESS: workspace theo từng công việc
│   └── WF-NNN-slug/  ← mỗi workflow 1 folder
│       ├── workflow.yaml
│       └── NN-step-name.md
│
├── docs/             ← TRUTH: tài liệu sống, chuẩn minipower
│   ├── _shared/      ← cross-cutting (vision, brd, nfr, adr)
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

## Frontmatter schema

Mỗi file artifact trong `docs/` **nên** có frontmatter YAML:

```yaml
---
id: TEN-FR-001           # bắt buộc nếu muốn doc-graph index
kind: FR                 # UC|FR|BR|AC|NFR|TC|CMP|DEPLOY|governance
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
---
```

File không có frontmatter vẫn được index qua regex fallback (tìm ID pattern trong heading/table).

## Workflow types

| Type | Bước | Dùng khi |
|---|---|---|
| `feature` | discovery → requirements → design → plan → develop → test → review → deliver | Tính năng mới |
| `bugfix` | diagnose → plan → fix → test → review → deliver | Sửa lỗi |
| `refactor` | analyze → design → plan → refactor → test → review | Cải tiến code |
| `research` | discovery → brainstorm → research → prototype → evaluate → decision | Nghiên cứu/POC |

Bước có thể skip: `status: skipped` + `skip_reason` trong workflow.yaml.

Mỗi bước cần người phê duyệt: `status: review` → người duyệt → `status: approved`.

## Doc-graph index scope

| Folder | Indexed? | Ghi chú |
|---|---|---|
| `assets/` | ❌ | Tài nguyên thô |
| `workflows/` | ✅ | Parse workflow.yaml |
| `docs/` | ✅ | Parse frontmatter + regex |
| `docs/_governance/` | ✅ | Type = governance |
| `delivery/` | ❌ | Output sinh ra |

## Indexing strategy

Không periodic scan. Index chạy khi:
1. Lần đầu: `doc:index --rebuild`
2. Agent sửa file: MCP `doc_graph_index({file: "..."})`
3. Người gọi CLI: `doc:index`
4. Git hook post-commit (optional)
5. CI pipeline
