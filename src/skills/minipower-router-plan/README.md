# minipower-router-plan

Lập kế hoạch nhiều task có tiêu chí đo được cho yêu cầu PHỨC; người OK một lần, AI điều phối, review theo vai, người ký kết luận đạt / chưa đạt. Agent đọc [SKILL.md](SKILL.md).

Lá dùng chung của agent chính (`minipower-router*`). Agent vai không gọi agent khác; chuyển bước qua agent chính theo workflow đã duyệt — hook `workflow-gate` chặn lần gọi agent vai ngoài workflow (ADR-047 · ADR-043).

## Khi nào dùng

| Dấu hiệu | Ví dụ |
|---|---|
| Yêu cầu chạm ≥ 2 skill hoặc ≥ 2 loại việc | FR (analyst) + code (backend) |
| Có từ nối chuỗi | *rồi · sau đó · và review · cuối cùng · xong thì* |
| Đầu ra ≥ 2 artifact khác loại | DOC + code |
| Đã là tầng Full | module mới, DOC mới |

Router tự triage; người không cần gọi tên lá. Không chắc đơn hay phức → router chọn PHỨC.

**Không dùng cho:** việc một lá phủ trọn → router đi thẳng lá đó · WBS / DOC-14 / DOC-15 → [minipower-plan-project](../minipower-plan-project/README.md) · soát tiền đề → [minipower-router-readiness](../minipower-router-readiness/README.md) · có nên làm không → [minipower-router-deliberation](../minipower-router-deliberation/README.md).

## Cách gọi

Mô tả việc bằng lời trong Agent:

```text
Thêm module Tenants (TEN) và Orgs (ORG): viết FR cho cả hai, cập nhật SAD, scaffold .NET, rồi review.
```

Router báo PHỨC → `Sẽ chạy minipower-router-plan để lập kế hoạch …` → kế hoạch ghi ra file, tóm tắt trên chat → bạn sửa tiêu chí, OK một lần (hoặc nói *"từng bước"*). Gạt bằng *"không cần plan"*.

| Ở đâu | Kế hoạch ghi vào | Khuôn |
|---|---|---|
| Dự án khách (có `memory/profile.json`) | `workflows/WF-yyyyMMddHHmm-slug/workflow.yaml` | [TPL-workflow.yaml](../../core/templates/TPL-workflow.yaml) |
| Repo minipower | `staging/plan-{slug}.md` | [TPL-plan.md](../../core/templates/TPL-plan.md) |

Không rõ đang ở đâu → agent hỏi bạn.

## Ví dụ — kế hoạch

Yêu cầu ở trên. Tầng full.

**Tổng quan**

| # | Việc | Lá | Module | Phụ thuộc | ∥ | Gate |
|---|---|---|---|---|---|---|
| 1 | Premise Check: TEN, ORG có đáng là hai module? | `minipower-router-deliberation` | TEN, ORG | — | | ⏸ người |
| 2 | Viết UC/FR/AC cho TEN | `minipower-analyze-srs` | TEN | #1 | ∥ | readiness |
| 3 | Viết UC/FR/AC cho ORG | `minipower-analyze-srs` | ORG | #1 | ∥ | readiness |
| 4 | Review FR/AC hai module | `minipower-review-business-analyst` | TEN, ORG | #2, #3 | | review |
| 5 | Cập nhật SAD/API slice | `minipower-architecture-sad` | TEN, ORG | #4 | | readiness |
| 6 | Scaffold code .NET | `minipower-backend-scaffold-dotnet` | TEN, ORG | #5 | | ⏸ người |
| 7 | Review code | `minipower-review-backend-developer-dotnet` | TEN, ORG | #6 | | review |

#2 và #3 độc lập (khác module, khác folder `docs/{module}/`) → hai agent con chạy song song, báo về agent chính. #4 chờ cả hai.

Bảng rút gọn: dòng review ghi lá của vai chủ. Tầng full → mỗi dòng review nở thành một bước / vai (vai chủ + vai tiêu thụ) theo `review:plan` — xem § Ví dụ — review theo vai.

**Chi tiết task #2**

| Mục | Nội dung |
|---|---|
| Mô tả | Từ DOC-03 mục TEN, viết UC, FR, BR, AC vào `docs/ten/{feature}/` (`uc` · `fr` · `br` · `ac`) theo DOC-05/06/07 |
| Điều kiện cần | DOC-03 có mục TEN đã review (#1 PROCEED) · dải ID `TEN-` chưa dùng · template DOC-05/06/07 có sẵn |
| Tiêu chí hoàn thành | Cơ bản B1–B5 · mỗi UC trong DOC-03 mục TEN có ≥ 1 FR · mỗi FR có ≥ 1 AC Given/When/Then · 0 FR thiếu Priority · `docgraph:check` 0 WARN cho TEN · 0 AC mâu thuẫn BR cùng module (đọc chéo) |
| Phụ thuộc | #1: cần verdict PROCEED và scope TEN chốt trong DOC-03 |
| Input tối thiểu | DOC-03 mục TEN |
| Output | DOC-05/06/07 của TEN; `TEN-UC-*`, `TEN-FR-*`, `TEN-AC-*` |
| Gate | readiness |

## Ví dụ — workflow.yaml (dự án khách)

Cùng kế hoạch trên, ghi vào `workflows/WF-202612120930-tenants-orgs/workflow.yaml`. Task #1 (deliberation) không thành bước — agent chính cùng bạn ghi `00-deliberation.md`; task #2–#7 thành bước `01`–`06`. Trích bước của task #2 và #4, sau khi bạn duyệt và agent chính đã gọi agent BA cho #2:

```yaml
id: WF-202612120930
type: feature
title: "Module Tenants (TEN) và Orgs (ORG)"
status: running
approvals:
  - approved_by: ou_AAA                       # id của bạn trong memory/tasks-config/members.json
    approved_at: 2026-12-01T09:15:00+07:00
    content: "Duyệt kế hoạch WF-202612120930 v1: 6 bước, module TEN + ORG"
    source: chat
steps:
  - id: 01-requirements-ten
    name: requirements-ten
    owner: business-analyst
    skill: minipower-analyze-srs
    inputs:
      - "00-deliberation: PROCEED, scope TEN chốt trong brd"
    criteria:
      - text: "mỗi FR có ≥ 1 AC Given/When/Then"
        verify: node .minipower/core/docgraph/bin/check.js
        expect: "0 WARN fr-no-ac cho TEN"
    evidence: 01-requirements-ten.md
    gate: none
    status: doing
  - id: 03-review-business-analyst
    name: review-business-analyst
    owner: business-analyst
    skill: minipower-review-business-analyst
    inputs:
      - "01-requirements-ten, 02-requirements-org: fr.md, ac.md"
    criteria:
      - text: "0 góp ý mức phải sửa còn mở"
        owner: human
    evidence: 03-review-business-analyst.md
    gate: review
    status: todo
    approvals: []
runs:
  - step: 01-requirements-ten
    role: business-analyst
    at: 2026-12-01T09:20:00+07:00
```

Trước mỗi lần gọi agent vai, agent chính thêm một dòng `runs` rồi chạy `workflow:check`. Ví dụ ghi nhầm `role: backend-developer` cho bước trên:

```text
$ node .minipower/core/hooks/bin/workflow-check.js workflows/WF-202612120930-tenants-orgs/workflow.yaml
workflows/WF-202612120930-tenants-orgs/workflow.yaml: runs[0]: role "backend-developer" khác owner "business-analyst" của bước "01-requirements-ten"
— workflow:check: 1 workflow.yaml · 1 lỗi · 0 cảnh báo
```

Lỗi → agent dừng, báo bạn. Máy chặn: chạy bước ngoài kế hoạch, sai `owner`, chạy khi kế hoạch chưa có `approved_by` + `approved_at`, chạy trước lúc duyệt, bước `review` / `deliver` xong hoặc bước `production` chạy mà chưa có người duyệt. Thiếu `content` chỉ cảnh báo.

Máy còn chặn **ngay lúc lập kế hoạch**, không chờ tới lúc đánh `done`: khoá tự nghĩ thêm ngoài khuôn `TPL-workflow.yaml` (cấp workflow và cấp bước) · `questions[]` thiếu `text`, câu `layer: technical` thiếu `recommendation`, câu có `answer` mà thiếu `answered_by`, hai câu `text` trùng tuyệt đối (so sau khi bỏ khoảng trắng thừa + hoa thường — máy **không** đoán "gần giống") · kế hoạch thiếu bước `NN-selfcheck` hoặc `NN-evident` · số file `NN-*.md` cạnh `workflow.yaml` khác số bước (`00-deliberation.md` không tính) · `evidence` của bước khác `<id>.md`, hoặc file khai chưa có trên đĩa / chưa có mục `## Bằng chứng`. Nghĩa là: kế hoạch được duyệt ⇒ tạo sẵn đủ file bước rỗng ngay, `answered_by` lạ so với `memory/tasks-config/members.json` chỉ cảnh báo.

Quanh mỗi lần gọi agent vai, agent chính còn kiểm **vùng ghi** (mọi client — trên Cursor đây là lớp chặn cứng duy nhất): chụp snapshot ngay trước khi gọi, đối chiếu ngay khi agent vai trả về. Ví dụ agent BA sửa nhầm code backend:

```text
$ node .minipower/core/hooks/bin/role-write-check.js --snapshot > .minipower/snap-WF-202612120930-01-requirements-ten.json
  … agent BA chạy bước 01-requirements-ten …
$ node .minipower/core/hooks/bin/role-write-check.js --role business-analyst --since .minipower/snap-WF-202612120930-01-requirements-ten.json
role-write-check: vai business-analyst — 1/3 file đổi sau snapshot nằm ngoài vùng ghi:
  FAIL backend/src/Tenant.cs — ngoài vùng ghi của vai — vai sở hữu: backend-developer
Bước chưa đạt: không sang bước kế, báo người danh sách trên.
```

Snapshot để trong `.git/`: nằm trong dự án (Claude Code đòi duyệt khi agent ghi ra ngoài thư mục dự án) mà git không bao giờ liệt kê, nên không bị tính là một lần ghi của vai. Giao song song `∥` nhiều bước cùng `at` → một snapshot chung, kiểm một lần với mỗi `owner` một `--role` (`--role business-analyst --role solution-architect`) — file phải nằm trong vùng ghi của ít nhất một vai.

Vùng ghi = `writes` của vai + `role_common_writes` + mục `docs/_shared/**/_index.md` giao cho vai (luật chung với hook chặn trước `role-write-guard`). File đã đổi trước snapshot không bị tính. Ngoài file git thấy, snapshot hash thêm **file điều khiển client** dù bị `.gitignore` (`.claude/settings.json`, `.claude/agents/minipower-agent-*.md`, `.opencode/agents/minipower-agent-*.md`, `.opencode/plugins/**`, `opencode.json`, `.cursor/hooks.json`, link `.minipower/core`) — agent vai đổi chúng là FAIL — và đi vào repo con (submodule, repo lồng): HEAD repo con đổi hoặc repo con không đọc được → exit 2, không báo OK.

**Hai lớp, không lớp nào đủ một mình:** hook chặn trước `role-write-guard` (Claude Code) chỉ thấy tool `Write` / `Edit` / `MultiEdit` / `NotebookEdit` — agent vai ghi file bằng `Bash` (`echo > …`, `sed -i`, `git apply`) không qua lớp này; lớp kiểm sau bước bắt. Lớp sau không thấy: file khác bị `.gitignore` / `.git/info/exclude` bỏ qua, file đặt `git update-index --skip-worktree` / `--assume-unchanged`. `SendMessage` tiếp tục một agent vai đã chạy không đi qua matcher `Agent|Task` của `workflow-gate` — luật lời: mỗi lần giao lại là một lần gọi mới có dòng `runs`.

**Giới hạn:** bước thêm vào sau khi duyệt mà không duyệt lại — máy không tự biết. Luật lời: thêm / đổi bước ⇒ agent chính thêm một phần tử `approvals` mới, bạn duyệt lại.

## Ví dụ — nhật ký tự kiểm dừng vì "cùng cách"

Task #2, điều kiện dừng (c):

| Lần | Tiêu chí chưa đạt | Cách xử lý | Kết quả |
|---|---|---|---|
| 1 | mỗi FR có ≥ 1 AC — thiếu 3 | Viết AC cho 3 FR theo UC | còn 1 (FR-007 không có UC gốc) |
| 2 | mỗi FR có ≥ 1 AC — thiếu 1 | Suy AC từ mô tả FR-007 | còn 1 — AC mâu thuẫn BR-002 |
| 3 | như trên | Suy AC từ mô tả FR-007 | **dừng — cùng cách lần 2; FR-007 vs BR-002 cần người quyết** |

Gói báo về rút gọn:

```text
Task #2/7 · Kết quả: DỪNG (c)
Output: docs/ten/{feature}/uc.md, fr.md, ac.md (nháp)
Tiêu chí: đạt 5/6 — còn "mỗi FR có ≥ 1 AC" (FR-007)
Đề xuất cho người: chọn sửa FR-007 theo BR-002, hoặc bỏ FR-007
```

## Ví dụ — review theo vai

Tầng light → `--level light` (chỉ vai chủ); tầng full → `--level full` (thêm vai tiêu thụ — vai cần artifact này để làm tiếp, theo `rules.json → roles[].review_consumes`). Agent chính hỏi lệnh cho từng artifact của workflow (trích, JSON thật in nhiều dòng):

```text
$ node .minipower/core/hooks/bin/review-plan.js docs/ten/dang-ky/fr.md --level full
[ { "role": "business-analyst",   "kind": "owner",                         "leaves": ["minipower-review-business-analyst"] },
  { "role": "project-manager",    "kind": "consumer", "consumeId": "fr",     "leaves": [] },
  { "role": "solution-architect", "kind": "consumer", "consumeId": "fr-nfr", "leaves": ["minipower-review-solution-architect"] } ]
```

Mỗi vai một bước review `NN-review-{vai}` chạy song song, mỗi bước một agent vai. `leaves` rỗng (project-manager) → agent PM tự kiểm theo `check` của `fr` ("ước lượng được"), ghi rõ "chưa có lá review". Mỗi agent vai trả bảng góp ý; agent chính gộp góp ý trùng `Vị trí` — giữ mức cao hơn, ghi đủ vai nêu:

| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất | Vai nêu |
|---|---|---|---|---|---|---|
| 1 | phải sửa | `DOC-06#TEN-FR-004` | `consume-fr-nfr` · `consume-fr` | FR không nêu số tenant đồng thời — không ước lượng, không chọn được kiến trúc | Thêm ngưỡng vào FR hoặc NFR feature | solution-architect (phải sửa) · project-manager (nên sửa) |

Còn góp ý *phải sửa* → đề xuất *chưa đạt*. Bạn ký kết luận ở từng bước review; agent chính ghi thành `approvals` của bước đó.

## Ví dụ — nhật ký review

Review #4 (vòng 0) ra một góp ý, vòng 1 đóng:

| Vòng | Góp ý | Task # | Lá | Cách xử lý | Kết quả |
|---|---|---|---|---|---|
| 0 | `DOC-06#TEN-FR-004` thiếu AC — vi phạm tiêu chí *mỗi FR có ≥ 1 AC* của #2 | #2 | `minipower-analyze-srs` | — | 1 góp ý phải sửa |
| 1 | như trên | #2 | `minipower-analyze-srs` | Thêm `TEN-AC-011` | 0 góp ý phải sửa → trình người ký |

## Liên quan

- [minipower-router § Triage](../minipower-router/README.md) — ai quyết ĐƠN / PHỨC
- [TPL-plan.md](../../core/templates/TPL-plan.md) — khuôn kế hoạch, bộ tiêu chí cơ bản B1–B7, gói giao việc / báo về
- [parallel-work](../../core/docs/parallel-work.md) — luật song song: một module một owner
- Skill dùng chung của agent chính: [src/agents/README.md](../../agents/README.md#skill-dùng-chung-agent-chính)
