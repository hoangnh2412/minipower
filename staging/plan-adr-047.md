# Kế hoạch — thi hành ADR-047 tới khi hoàn thành (trải phẳng skill, 12 vai agent)

| Tầng | Ngày | Trạng thái |
|------|------|------------|
| full | 2026-11-30 | đã OK — chưa chạy |

Nguồn: [ADR-047](../ADRs/doing/ADR-047-2026-11-29-trai-phang-skill-theo-loai-viec-agent-theo-vai.md) · [nháp 12 vai](agents-12-vai-draft.md). Khuôn: [TPL-plan](../src/core/templates/TPL-plan.md). Lệnh kiểm chạy bằng **Node ≥ 22**.

## Luật chạy chung

- `[OK]` **Sáu đợt, tuần tự.** Đợt sau chỉ bắt đầu khi đợt trước: tự kiểm đạt, review cuối đợt 0 góp ý *phải sửa*, người ký đạt, và đã commit (Gate `⏸ người`).
- `[OK]` **Mỗi đợt một branch** tách từ `develop`: `feat/adr-047-w{n}-{slug}`. Commit, push, merge đều `⏸ người`.
- `[OK]` **Tiêu chí chung mọi task (G1–G4)**, cộng B1–B7 của TPL:
  - G1 — `npm test` xanh, không đỏ mới.
  - G2 — `npm run gen:check` xanh.
  - G3 — `npm run link:check` 0 link gãy MỚI (đổi cấu trúc có chủ đích thì soát diff rồi `--update-baseline`, ghi vào nhật ký).
  - G4 — lá `minipower-*` nào đổi thư mục thì `metadata.version` tăng đúng mức (patch / minor / major) + một mục `CHANGELOG.md`; `npm run version:check` 0 WARN cho lá đã chạm.
- `[OK]` **Không thêm việc ngoài kế hoạch.** Thấy việc mới → ghi nhật ký, báo người, không tự thêm task (luật `minipower-router-plan`).
- `[OK]` **Review cuối mỗi đợt:** repo minipower chưa có lá review cho chính nó → `Lá: (chưa có — self-check)` bằng `npm run check` + đọc chéo tiêu chí. Đây là nợ ghi rõ, không phải review thật.

## Tổng quan

| Tag | # | Việc | Lá | Vùng | Phụ thuộc | ∥ | Gate |
|---|---|---|---|---|---|---|---|
| `[OK]` | 0.1 | Chuyển ADR-047 sang Doing | — | `ADRs/` | — | | ⏸ người |
| | | **Đợt 1 — Gỡ baseline + `_legacy` (QĐ-11)** | | | | | |
| `[OK]` | 1.1 | Gỡ hook `baseline-guard` khỏi code, fragment, rules | `minipower-router-implement` | hooks · cli | 0.1 | | readiness |
| `[OK]` | 1.2 | Gỡ phần baseline / `_legacy` trong `token-guard*`, `decision-staleness`, `gate_levels` | `minipower-router-implement` | hooks | 1.1 | | — |
| `[OK]` | 1.3 | Gỡ `02-baseline/` + `baseline-history.md` khỏi skeleton | `minipower-router-implement` | skeleton | 1.1 | ∥ | — |
| `[OK]` | 1.4 | Lọc lời "baseline / _legacy" theo nghĩa snapshot đã ký | `minipower-toolbox-skill-author` | md toàn repo | 1.2 · 1.3 | | — |
| `[OK]` | 1.R | Review đợt 1 | *(chưa có — self-check)* | | 1.1–1.4 | | review · ⏸ người |
| | | **Đợt 2 — Trải phẳng vật lý + đổi tên + gộp skill (QĐ-1, QĐ-10 phần 1)** | | | | | |
| `[OK]` | 2.1 | Dời cấu trúc repo: `src/skills/` · `src/core/` · bỏ `PACK.md` | `minipower-router-implement` | `src/` · cli · CI | 1.R | | readiness |
| `[OK]` | 2.2 | Đổi tên 13 lá mang tên vai + gộp / tách lá review | `minipower-toolbox-skill-author` | `src/skills/` | 2.1 | | — |
| `[OK]` | 2.3 | Gộp lá backend theo sản phẩm đầu ra | `minipower-toolbox-skill-author` | `src/skills/minipower-backend-*` | 2.1 | ∥ | — |
| `[OK]` | 2.4 | Cập nhật tham chiếu: rules.json, router, AGENTS.md, contracts, test canh | `minipower-router-implement` | toàn repo | 2.2 · 2.3 | | — |
| `[OK]` | 2.R | Review đợt 2 | *(chưa có — self-check)* | | 2.1–2.4 | | review · ⏸ người |
| | | **Đợt 3 — Cây dự án mới + init + lệnh chuyển (§16 nháp)** | | | | | |
| `[OK]` | 3.1 | Cây dự án theo docgraph + template mới | `minipower-router-implement` | skeleton · templates | 2.R | | readiness |
| `[OK]` | 3.2 | `rules.json`: bề mặt, đường dẫn DOC, 12 vai (phần cứng) | `minipower-router-implement` | `rules.json` | 3.1 | | — |
| `[OK]` | 3.3 | docgraph: `_index.md`, `assets/links`, biên bản họp, `docgraph:links`, bảng tổng tài liệu | `minipower-router-implement` | `src/core/docgraph/` | 3.1 | ∥ | — |
| `[OK]` | 3.4 | `init` mới + `init --check` | `minipower-router-implement` | `cli/` | 3.2 | | — |
| `[OK]` | 3.5 | Lệnh chuyển dự án cũ `migrate` | `minipower-router-implement` | `cli/` | 3.4 | | — |
| `[OK]` | 3.6 | Bỏ `brainstorm/`: deliberation ghi vào workflow | `minipower-toolbox-skill-author` | deliberation · templates · docs | 3.1 | ∥ | — |
| `[OK]` | 3.R | Review đợt 3 | *(chưa có — self-check)* | | 3.1–3.6 | | review · ⏸ người |
| | | **Đợt 4 — 12 agent + điều phối + lớp kiểm (QĐ-2, QĐ-4, QĐ-5)** | | | | | |
| `[OK]` | 4.1 | Viết 12 `AGENT.md` | `minipower-toolbox-skill-author` | `src/agents/` | 3.R | ∥ ×12 | readiness |
| `[OK]` | 4.2 | Installer: `.agents/` + file trỏ từng client + `install --agents` / `--check` | `minipower-router-implement` | `cli/` | 4.1 | | — |
| `[OK]` | 4.3 | `role-write-guard` (chặn trước) + kiểm vùng ghi sau bước | `minipower-router-implement` | hooks · cli | 4.2 | | — |
| `[OK]` | 4.4 | `minipower-router-plan` ghi `workflow.yaml` + `workflow:check` | `minipower-toolbox-skill-author` | router-plan · docgraph | 4.1 | ∥ | — |
| `[OK]` | 4.5 | Router trỏ agent; `members.json`; viết lại triết lý trong AGENTS.md | `minipower-router-implement` | router · AGENTS.md · contracts | 4.3 · 4.4 | | ⏸ người |
| `[OK]` | 4.R | Review đợt 4 | *(chưa có — self-check)* | | 4.1–4.5 | | review · ⏸ người |
| | | **Đợt 5 — Review theo vai (QĐ-6)** | | | | | |
| `[OK]` | 5.1 | Viết lại 6 lá review theo vai chủ / vai tiêu thụ + từ ngữ mới | `minipower-toolbox-skill-author` | `src/skills/minipower-review-*` | 4.R | ∥ ×6 | readiness |
| `[OK]` | 5.2 | Router-plan: fan-out review theo vai (Light / Full) | `minipower-toolbox-skill-author` | router-plan | 5.1 | | — |
| `[OK]` | 5.R | Review đợt 5 | *(chưa có — self-check)* | | 5.1–5.2 | | review · ⏸ người |
| | | **Đợt 6 — Skill mới + skill tuỳ chọn + bài học (QĐ-7, QĐ-8, QĐ-9, QĐ-10 phần 2)** | | | | | |
| `[OK]` | 6.1 | Lá mới `minipower-meeting-note` | `minipower-toolbox-skill-author` | `src/skills/` | 5.R | ∥ | readiness |
| `[OK]` | 6.2 | Skill tuỳ chọn theo provider | `minipower-router-implement` | `rules.json` · cli | 5.R | ∥ | — |
| `[OK]` | 6.3 | Retro phân loại bài học + platform gap; agent đọc bài học `open` | `minipower-toolbox-skill-author` | router-retro · agents | 5.R | ∥ | — |
| `[OK]` | 6.4 | Viết lại `minipower-test-strategy` cho autotest; PM báo cáo gọi `docgraph:links` | `minipower-toolbox-skill-author` | test-strategy · work-report | 5.R | ∥ | — |
| `[OK]` | 6.R | Review đợt 6 + review tổng | *(chưa có — self-check)* | | 6.1–6.4 | | review · ⏸ người |
| `[OK]` | 7.1 | Đóng ADR-047 (Done) + đóng issue #1 `completed` | `minipower-toolbox-backlog` | `ADRs/` · GitHub | 6.R | | ⏸ người |

`∥` trong đợt 4–6: các task / lá khác thư mục, không ghi chung file → chạy subagent song song theo gói giao việc của TPL.

---

## Chi tiết task

### Task 0.1 — Chuyển ADR-047 sang Doing

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `git mv` ADR-047 từ `todo/` sang `doing/`, sửa dòng index cùng commit |
| `[OK]` | Điều kiện cần | Kế hoạch này đã OK |
| `[OK]` | Tiêu chí | file ở `ADRs/doing/` · `grep -rn "](.*todo/ADR-04[7]" ADRs/ staging/` = 0 (chỉ đếm link; `[7]` để lệnh không tự khớp chính dòng này — sửa 2026-11-30, chủ repo OK) · G3 |
| `[OK]` | Phụ thuộc | — |
| `[OK]` | Input / Output | ADR-047 · commit trạng thái |
| `[OK]` | Gate | ⏸ người (Git) |

### Đợt 1 — Gỡ baseline + `_legacy`

#### Task 1.1 — Gỡ hook `baseline-guard`

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | Xoá `hooks/lib/baseline-guard.js`, `hooks/bin/baseline-guard.js`, `hooks/test/baseline-guard.test.js`; gỡ khai báo trong `cli/claude/settings.fragment.json`, `cli/cursor/hooks/hooks.fragment.json`, `cli/opencode/plugins/minipower.ts`; gỡ `baseline-guard` khỏi `hard_conditions` + `install_hooks` trong `rules.json`; `npm run gen` |
| `[OK]` | Điều kiện cần | Task 0.1 xong |
| `[OK]` | Tiêu chí | `grep -rn "baseline-guard" src cli evals --include=*.js --include=*.mjs --include=*.json --include=*.ts` = 0 · `hard_conditions.length` = 9 · test parity fragment (`install-fragments`, `install-parity`, `plugin-hooks`) xanh · G1 · G2 |
| `[OK]` | Phụ thuộc | 0.1: ADR ở Doing |
| `[OK]` | Input / Output | hook hiện có · repo không còn hook |
| `[OK]` | Gate | readiness |

#### Task 1.2 — Gỡ phần baseline / `_legacy` trong các hook còn lại

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `token-guard-read`: bỏ nhánh `02-baseline`; `token-guard`: bỏ `02-baseline` / `_legacy` / `baseline` khỏi mẫu nhận diện việc Full; `decision-staleness`: bỏ tham chiếu baseline; `rules.json` bỏ `gate_levels.legacy_read`; sửa test tương ứng |
| `[OK]` | Điều kiện cần | 1.1 xong |
| `[OK]` | Tiêu chí | `grep -rnE "02-baseline\|_legacy\|legacy_read" src/router/hooks` = 0 · `gate_levels` chỉ còn `prereq` · G1 · G2 |
| `[OK]` | Phụ thuộc | 1.1: `rules.json` đã gỡ hook (tránh hai task ghi cùng file song song) |
| `[OK]` | Input / Output | hook · hook đã gọn |
| `[OK]` | Gate | — |

#### Task 1.3 — Gỡ cây baseline khỏi skeleton

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | Xoá `docs-skeleton/02-baseline/`, `docs-skeleton/00-governance/baseline-history.md`, thư mục `_legacy` trong skeleton nếu có; sửa `skeleton.test.js` |
| `[OK]` | Điều kiện cần | 1.1 xong |
| `[OK]` | Tiêu chí | `find src/router/docs-skeleton -name "*baseline*" -o -name "_legacy"` = 0 · `node cli/minipower.mjs init` vào thư mục tạm + `init --check` OK · G1 |
| `[OK]` | Phụ thuộc | 1.1: hook không còn trỏ tới thư mục sắp xoá |
| `[OK]` | Input / Output | skeleton · skeleton đã gọn |
| `[OK]` | Gate | — |

#### Task 1.4 — Lọc lời theo nghĩa

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | Duyệt ~60 file markdown nhắc "baseline": bỏ nghĩa *snapshot đã ký* (AGENTS.md — QC gate, phân tầng; contracts; skill `analyst-cr` / `analyst-srs`; template DOC-03 / 06 / 14 / 15 / 16 / 18; `src/router/docs/*`; cli README); thay bằng "người duyệt + thời gian duyệt" khi câu cần giữ ý. Giữ: số liệu baseline của `observability`, `link-check.baseline.txt`, lá `presales-quotation` (nghĩa khác) |
| `[OK]` | Điều kiện cần | 1.2, 1.3 xong |
| `[OK]` | Tiêu chí | `grep -rniE "02-baseline\|baseline-guard\|_legacy" --include=*.md . ` ngoài `ADRs/` · `staging/` · `CHANGELOG.md` = 0 · `grep -rni "baseline"` ngoài danh sách giữ (`observability`, `link-check` / `link:check` (cơ chế nợ link), `presales-quotation`, `evals/`, `ADRs/`, `staging/`, `CHANGELOG.md`) = 0 — *danh sách giữ bổ sung 2026-11-30, chủ repo OK* · G3 · G4 |
| `[OK]` | Phụ thuộc | 1.2 · 1.3: code đã gỡ, lời theo sau |
| `[OK]` | Input / Output | danh sách file từ grep · lời đã sửa |
| `[OK]` | Gate | — |

#### Task 1.R — Review đợt 1

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `npm run check` (test + gen + link + doc + evals); đọc chéo tiêu chí 1.1–1.4; evals A03 khớp danh sách điều kiện cứng mới |
| `[OK]` | Tiêu chí | `npm run check` xanh · A03 0 phát hiện · 0 góp ý *phải sửa* · người ký đạt |
| `[OK]` | Gate | review · ⏸ người (commit + merge) |

### Đợt 2 — Trải phẳng vật lý + đổi tên + gộp skill

#### Task 2.1 — Dời cấu trúc repo

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | *(điều chỉnh 2026-11-30, chủ repo OK — xem nhật ký)* Gốc plugin Claude Code = `src/` (`src/.claude-plugin/`, hook khai `core/hooks/hooks.json`); Cursor + kênh settings Claude dùng link `.minipower/core` → `src/core` của repo minipower; bỏ `--with pack` + `module-registry` (tới đợt 4 `install` cài toàn bộ skill); viết lại 7 test canh pack + `pack-manifest.test.js` thành test catalog theo `src/skills/` (dời từ 2.4); 17 README hub → `src/core/docs/hubs/`; 3 persona `tasks/agents/*` → `persona.md` trong lá tương ứng; xoá `router/agents/` (`lark-work-assistant.md` cũ, không ai dùng). Phần gốc: mọi lá `src/*/skills/minipower-*` → `src/skills/minipower-*` (không đổi tên ở task này); `src/router/{hooks,docgraph,*-skeleton,lib}` → `src/core/…`; DOC template `src/*/templates/` + `src/router/templates/` → `src/core/templates/`; bỏ 17 `PACK.md` và thư mục module rỗng; sửa `package.json` (gốc + hooks), `.github/workflows/minipower-hooks.yml`, `cli/minipower.mjs`, `cli/clients.json`, fragment client |
| `[OK]` | Điều kiện cần | 1.R ký đạt · `git mv` để giữ lịch sử |
| `[OK]` | Tiêu chí | `ls src` = `agents core skills` + `.claude-plugin` (agents chỉ có README tới đợt 4) · `ls src/core/hooks/test/*-pack.test.js src/core/hooks/test/pack-manifest.test.js` = 0 · test catalog mới FAIL khi có lá sai tiền tố / thiếu version (thử bằng một lá giả) · `install --client cursor` vào thư mục tạm → hook chạy qua `.minipower/core/hooks/bin` · số lá trong `src/skills/` = số lá trước khi dời · `find src -name PACK.md` = 0 · `node cli/minipower.mjs install --client claude --dry-run` liệt kê đủ số lá · G1 · G2 · G3 (cập nhật link baseline có soát) |
| `[OK]` | Phụ thuộc | 1.R: không còn file baseline phải dời |
| `[OK]` | Input / Output | cây cũ · cây `src/{core,skills,agents}` |
| `[OK]` | Gate | readiness |

#### Task 2.2 — Đổi tên lá mang tên vai + gộp / tách lá review

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | Theo bảng đổi tên ở nháp §0.11: `analyst-*` → `analyze-*` · `pm-*` → `plan-*` · `qa-strategy` → `test-strategy` · `analyst-review` + `discovery-review` → `review-business-analyst` · `architecture-review` → `review-solution-architect` (tách chiều bảo mật) · lá mới `review-devsecops` (nhận chiều bảo mật) · `qa-review` → `review-quality-control` · `backend-review-dotnet` → `review-backend-developer-dotnet` · `frontend-review-react` → `review-frontend-developer-react` · `support-registry` → `doc-registry` · `support-publish` → `doc-publish` |
| `[OK]` | Điều kiện cần | 2.1 xong |
| `[OK]` | Tiêu chí | `name:` ≡ tên thư mục, mọi lá ≤ 64 ký tự · mỗi lá đổi tên bump **major** + CHANGELOG ghi tên cũ · `grep -rn` từng tên cũ ngoài `ADRs/` · `staging/` · `CHANGELOG.md` = 0 · A04 (tên skill nhắc tới phải có thật) 0 phát hiện · G1 · G4 |
| `[OK]` | Phụ thuộc | 2.1: lá đã ở `src/skills/` |
| `[OK]` | Input / Output | lá cũ · lá tên mới |
| `[OK]` | Gate | — |

#### Task 2.3 — Gộp lá backend theo sản phẩm đầu ra

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `backend-entityframework-dotnet` + `-migration` + `-auto-migrate` → một lá nhiều workflow; `backend-healthcheck-dotnet` + `-observability-dotnet` + `-telemetry-dotnet` → một lá nhiều workflow. Nội dung giữ nguyên, chỉ dời vào `workflows/` · `reference/`. Tên lá mới chủ repo chốt ở readiness |
| `[OK]` | Điều kiện cần | 2.1 xong · chủ repo chốt 2 tên lá gộp |
| `[OK]` | Tiêu chí | 6 lá cũ → 2 lá · tổng ký tự description của nhóm giảm ≥ 1.000 so với trước · A17 (ngân sách description) 0 phát hiện · A06 (SKILL.md ≤ 150 dòng) 0 phát hiện · `grep` 6 tên cũ ngoài `ADRs/` · `staging/` · `CHANGELOG.md` = 0 · G1 · G4 |
| `[OK]` | Phụ thuộc | 2.1: cùng cây mới. Không ghi chung file với 2.2 → `∥` |
| `[OK]` | Input / Output | 6 lá · 2 lá |
| `[OK]` | Gate | — |

#### Task 2.4 — Cập nhật tham chiếu toàn repo

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `rules.json` (`prereq_by_intent`, `phase_by_doc`, đường dẫn) → tên lá mới; `minipower-router` dispatcher theo loại việc; AGENTS.md (hệ tên `minipower-{loại-việc}-…`, mục Module, danh sách test canh); README gốc; `contracts/pack-manifest.md` → ghi trạng thái bỏ; *(test canh pack đã dời lên 2.1)* |
| `[OK]` | Điều kiện cần | 2.2, 2.3 xong |
| `[OK]` | Tiêu chí | `grep -rn "PACK.md"` ngoài `ADRs/` · `staging/` · `CHANGELOG.md` = 0 · `grep -rn "src/router/"` ngoài `ADRs/` · `staging/` · `CHANGELOG.md` = 0 · G1 · G2 · G3 |
| `[OK]` | Phụ thuộc | 2.2 · 2.3: danh sách tên cuối cùng |
| `[OK]` | Input / Output | tham chiếu cũ · tham chiếu mới |
| `[OK]` | Gate | — |

#### Task 2.R — Review đợt 2

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Tiêu chí | `npm run check` xanh · A04 · A06 · A17 0 phát hiện · cài thử vào thư mục tạm cho cả 3 client, đếm đủ lá · 0 góp ý *phải sửa* · người ký đạt |
| `[OK]` | Gate | review · ⏸ người |

### Đợt 3 — Cây dự án mới + init + lệnh chuyển

#### Task 3.1 — Cây dự án theo docgraph + template mới

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | Skeleton mới: `assets/{client,survey,meeting-note,links,archive}` · `workflows/` · `docs/_shared/` (mỗi tài liệu một folder có `_index.md`) · `docs/_governance/` · `delivery/` · `memory/agents/` (README, có commit); bỏ `assets/public`, `assets/internal`, `brainstorm/`, cây `00–06`; surface thêm `design/` · `data/` · `ops/` (cây con theo nháp §11). Template mới trong `src/core/templates/`: `TPL-doc-index` · `TPL-link` · `TPL-meeting-note` · `TPL-lesson` · `TPL-platform-gap` · `TPL-handover` |
| `[OK]` | Điều kiện cần | 2.R ký đạt |
| `[OK]` | Tiêu chí | `skeleton.test.js` kiểm đủ các folder trên và **không** có `00-governance`…`06-changes`, `brainstorm`, `assets/public`, `assets/internal` · 6 template tồn tại, mỗi template có frontmatter khớp nháp · G1 · G3 |
| `[OK]` | Phụ thuộc | 2.R: skeleton đã ở `src/core/` |
| `[OK]` | Input / Output | skeleton cũ · skeleton mới + 6 template |
| `[OK]` | Gate | readiness |

#### Task 3.2 — `rules.json`: bề mặt, đường dẫn DOC, 12 vai

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `project_surfaces` thêm `design` · `data` · `ops`; đường dẫn DOC theo cây mới; bảng `roles` = 12 vai với phần cứng của nháp (id, name, title, skills, writes, reads, inputs, hands_to, review_owns, review_consumes, mcp); bỏ `phase_order` nếu không còn consumer; `npm run gen` |
| `[OK]` | Điều kiện cần | 3.1 xong |
| `[OK]` | Tiêu chí | `roles.length` = 12 · mọi tên trong `roles[].skills` có trong catalog (test mới, FAIL khi sai) · mọi `hands_to` trỏ id vai có thật · không hai vai trùng một mẫu `writes` ngoài `assets/**` / `workflows/**` (test mới) · `profile-guard` nhận 12 id mới, từ chối id cũ · G1 · G2 |
| `[OK]` | Phụ thuộc | 3.1: đường dẫn cây mới để khai `writes` |
| `[OK]` | Input / Output | `rules.json` · `rules.json` mới + bảng generated |
| `[OK]` | Gate | — |

#### Task 3.3 — docgraph mở rộng

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | Index `assets/links/` + `assets/meeting-note/`; nhận ID `LNK-NNN` · `MTG-…`; rel `derived_from`; parse `_index.md`; lệnh `docgraph:links` (8 tiêu chí nháp §0.7, chỉ cảnh báo, không mở URL); sinh `docs/_shared/doc-registry.md` từ các `_index.md` |
| `[OK]` | Điều kiện cần | 3.1 xong |
| `[OK]` | Tiêu chí | test fixture cho **từng** tiêu chí của `docgraph:links` (8 ca, mỗi ca 1 cảnh báo đúng loại) · test: chạy `docgraph:links` không có lệnh mạng nào (grep `fetch\|http` trong code lệnh = 0) · `docgraph_impact(LNK-…)` trả về artifact `derived_from` · bảng tổng sinh lại giống hệt khi chạy hai lần · G1 |
| `[OK]` | Phụ thuộc | 3.1: khuôn `TPL-link`, `TPL-doc-index`. Khác thư mục với 3.2 / 3.4 → `∥` |
| `[OK]` | Input / Output | docgraph · docgraph + lệnh `docgraph:links` |
| `[OK]` | Gate | — |

#### Task 3.4 — `init` mới

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | Hỏi 12 vai (chọn nhiều), ghi `profile.user.json`; bỏ câu "Phase hiện tại"; dựng cây mới; `init --check` soát cây mới; gợi ý AGENTS.md thêm mục "Đội và vai" |
| `[OK]` | Điều kiện cần | 3.2 xong |
| `[OK]` | Tiêu chí | `init --answers` vào thư mục tạm → `init --check` OK · `init --check` FAIL trên cây cũ (test) · `install-cli.test.js` xanh · G1 |
| `[OK]` | Phụ thuộc | 3.2: danh sách vai + bề mặt |
| `[OK]` | Input / Output | `cli/minipower.mjs` · init mới |
| `[OK]` | Gate | — |

#### Task 3.5 — Lệnh chuyển dự án cũ

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `minipower migrate`: mặc định chạy thử (in kế hoạch dời), `--apply` mới ghi; đổi id vai cũ → mới (DEV → hỏi người: backend / frontend / mobile); dời cây `00–06` theo bảng nháp §16; dời `brainstorm/` vào `workflows/` dạng research; không xoá file nào không có đích |
| `[OK]` | Điều kiện cần | 3.4 xong |
| `[OK]` | Tiêu chí | fixture "dự án cũ" → `migrate` chạy thử 0 file bị ghi · `migrate --apply` → `init --check` OK · số file trước = số file sau (không mất file) · vai DEV không có câu trả lời → dừng, không đoán · G1 |
| `[OK]` | Phụ thuộc | 3.4: định nghĩa cây đích qua `init --check` |
| `[OK]` | Input / Output | dự án cũ · dự án cây mới |
| `[OK]` | Gate | — |

#### Task 3.6 — Bỏ `brainstorm/`

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `minipower-router-deliberation` ghi `workflows/WF-NNN-slug/00-deliberation.md`, STOP → `status: stopped` + lý do; sửa `SAMPLE-agents.md`, `src/core/docs/pipeline.md`, `contracts/shared-conventions.md`, các tài liệu còn nhắc `brainstorm/` |
| `[OK]` | Điều kiện cần | 3.1 xong |
| `[OK]` | Tiêu chí | `grep -rn "brainstorm/"` ngoài `ADRs/` · `staging/` · `CHANGELOG.md` · lệnh `migrate` = 0 · deliberation bump minor · G3 · G4 |
| `[OK]` | Phụ thuộc | 3.1: cây `workflows/`. Khác file với 3.2–3.5 → `∥` |
| `[OK]` | Input / Output | lá + tài liệu · lá ghi vào workflow |
| `[OK]` | Gate | — |

#### Task 3.R — Review đợt 3

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Tiêu chí | `npm run check` xanh · init → migrate → check chạy trọn trên 2 fixture (mới, cũ) · 0 góp ý *phải sửa* · người ký đạt |
| `[OK]` | Gate | review · ⏸ người |

### Đợt 4 — 12 agent + điều phối + lớp kiểm

#### Task 4.1 — Viết 12 `AGENT.md`

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `src/agents/minipower-agent-{vai}/{AGENT.md, README.md, CHANGELOG.md}` từ phần lời của nháp (bỏ tag); phần cứng đọc từ `rules.json`, sinh vào vùng generated của `AGENT.md`. Agent khung (designer, mobile-developer, data-engineer) vẫn đủ 12 mục |
| `[OK]` | Điều kiện cần | 3.R ký đạt |
| `[OK]` | Tiêu chí | **Hub `src/core/docs/hubs/*.md` (dời ở 2.1): mỗi file được gộp vào README của agent tương ứng, hoặc có một dòng quyết định giữ / bỏ do chủ repo OK — `ls src/core/docs/hubs` chỉ còn file đã có quyết định giữ** · 12 thư mục · mỗi `AGENT.md` có đủ 12 tiêu đề mục (sứ mệnh … memory) — test · tên thư mục ≡ `name` trong `rules.json` · `metadata.version` + CHANGELOG mỗi agent · `grep "\[OK\]\|\[REVIEW\]" src/agents` = 0 · G1 · G2 |
| `[OK]` | Phụ thuộc | 3.R: phần cứng 12 vai trong `rules.json` |
| `[OK]` | Input / Output | nháp 12 vai · 12 agent |
| `[OK]` | Gate | readiness |

#### Task 4.2 — Installer theo agent

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `install --agents a,b` (mặc định đọc vai trong `profile.user.json`): link `.agents/{agent}/` về repo; sinh file trỏ `.claude/agents/{agent}.md` (Cursor dùng chung) và `.opencode/agents/{agent}.md`; cài skill của agent + skill dùng chung; `install --check` báo file trỏ lệch; chạy lại khi vai đổi → in đề xuất gỡ, không tự gỡ; bỏ `--with pack` |
| `[OK]` | Điều kiện cần | 4.1 xong |
| `[OK]` | Tiêu chí | cài vào thư mục tạm cho 1 vai → đúng 1 thư mục `.agents/…` + 2 file trỏ + đúng số skill của vai · sửa tay file trỏ → `install --check` FAIL · đổi vai → có đề xuất gỡ, 0 file bị xoá · file trỏ chứa dòng trỏ tới `AGENT.md`, không chép nội dung · G1 |
| `[OK]` | Phụ thuộc | 4.1: agent có thật để link |
| `[OK]` | Input / Output | `cli/` · installer theo agent |
| `[OK]` | Gate | — |

#### Task 4.3 — Kiểm vùng ghi

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | Hook `role-write-guard --role {vai}`: đọc `writes` + `_index.md`; khai trong file trỏ Claude Code (`hooks`) và `permissions` OpenCode; lệnh kiểm sau bước (`git diff --name-only` đối chiếu vùng ghi) cho mọi client; tắt agent gọi agent ở Claude Code (`disallowedTools: [Agent]`) và OpenCode (quyền `subagent`) |
| `[OK]` | Điều kiện cần | 4.2 xong · kiểm chứng trường `hooks` của Claude Code và `permissions` của OpenCode trên bản client hiện hành |
| `[OK]` | Tiêu chí | test: ghi ngoài vùng → chặn; ghi file mục được `_index.md` giao → cho; `_index.md` bởi vai khác PM → chặn · test lệnh kiểm sau bước: file ngoài vùng → FAIL, trong vùng → OK · `hard_conditions` thêm `role-write-guard` + kiểm sau bước, A03 khớp · G1 · G2 |
| `[OK]` | Phụ thuộc | 4.2: file trỏ để gắn hook / permissions |
| `[OK]` | Input / Output | hooks · 2 lớp kiểm |
| `[OK]` | Gate | — |

#### Task 4.4 — `workflow.yaml` + `workflow:check`

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `minipower-router-plan` ghi kế hoạch vào `workflows/WF-NNN-slug/workflow.yaml`: mỗi bước có `owner`, `inputs`, `acceptance`, `approvals` (danh sách: `approved_by`, `approved_at`, `content`); lệnh `workflow:check`: lần chạy ở bước không có trong kế hoạch · sai `owner` · workflow / `review` / `deliver` / production thiếu `approved_by` hoặc `approved_at` → FAIL |
| `[OK]` | Điều kiện cần | 4.1 xong |
| `[OK]` | Tiêu chí | test fixture: mỗi lỗi trên ra đúng một FAIL · thiếu `content` không FAIL (đúng chốt) · router-plan bump major (đổi output: từ chat sang file) · G1 · G4 |
| `[OK]` | Phụ thuộc | 4.1: id vai cho `owner`. Khác file với 4.2–4.3 → `∥` |
| `[OK]` | Input / Output | router-plan · workflow.yaml + lệnh kiểm |
| `[OK]` | Gate | — |

#### Task 4.5 — Router trỏ agent + viết lại triết lý

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `minipower-router` dispatcher gợi ý **agent**; `members.json.example` dùng 12 id vai; `profile-guard` cảnh báo khi vai trong `profile.user.json` lệch `members.json`; AGENTS.md: viết lại "Triết lý bất biến" theo QĐ-4 (agent tự giao việc trong kế hoạch đã duyệt), mục fan-out, mục gate; `contracts/handoff.md` theo vai mới |
| `[OK]` | Điều kiện cần | 4.3, 4.4 xong · chủ repo đọc lại đoạn triết lý mới trước khi ghi |
| `[OK]` | Tiêu chí | `grep -n "Không\*\* xây đội agent tự chạy"` AGENTS.md = 0 · `grep -rn "không có \"agent bàn giao cho agent\""` = 0 · router test gợi ý đúng agent cho 12 intent mẫu · G1 · G2 · G3 |
| `[OK]` | Phụ thuộc | 4.3 · 4.4: cơ chế kiểm đã chạy thật trước khi viết lời |
| `[OK]` | Input / Output | router · AGENTS.md · contracts |
| `[OK]` | Gate | ⏸ người (đoạn triết lý) |

#### Task 4.R — Review đợt 4

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Tiêu chí | `npm run check` xanh · chạy thử trọn một workflow `feature` mẫu trên fixture bằng Claude Code: agent chính gọi ≥ 3 agent vai theo `workflow.yaml`, `workflow:check` OK, lớp kiểm sau bước bắt được một lần ghi ngoài vùng cố ý · 0 góp ý *phải sửa* · người ký đạt |
| `[OK]` | Gate | review · ⏸ người |

### Đợt 5 — Review theo vai

#### Task 5.1 — Viết lại 6 lá review

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `review-business-analyst` · `-solution-architect` · `-devsecops` · `-quality-control` · `-backend-developer-dotnet` · `-frontend-developer-react`: mỗi lá một workflow / loại artifact, tách tiêu chí **vai chủ** và **vai tiêu thụ** theo `review_owns` / `review_consumes`; output dùng từ ngữ mới: góp ý · phải sửa / nên sửa / ghi chú · đạt / chưa đạt |
| `[OK]` | Điều kiện cần | 4.R ký đạt |
| `[OK]` | Tiêu chí | mỗi mục `review_consumes` của vai có workflow tương ứng trong lá review của vai đó — test · A10 (hai nguồn chân lý) 0 phát hiện: một tiêu chí chỉ ở một lá · `grep -nE "\bBLOCK\b\|\bWARN\b\|\bNOTE\b\|\bPASS\b\|finding"` trong 6 lá = 0 · mỗi lá bump major · G1 · G4 |
| `[OK]` | Phụ thuộc | 4.R: `review_owns` / `review_consumes` chốt trong `rules.json` |
| `[OK]` | Input / Output | 6 lá tên mới · 6 lá theo vai |
| `[OK]` | Gate | readiness |

#### Task 5.2 — Fan-out review theo vai

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `minipower-router-plan`: bước review tự chọn lá review theo artifact — Light = vai chủ, Full = vai chủ + vai tiêu thụ (đọc `rules.json`); mỗi vai một subagent; agent chính gộp góp ý trùng theo `{DOC}#{section/ID}` |
| `[OK]` | Điều kiện cần | 5.1 xong |
| `[OK]` | Tiêu chí | test: artifact `fr.md`, Light → 1 lá; Full → lá vai chủ + đủ lá vai tiêu thụ theo `rules.json` · G1 · G4 |
| `[OK]` | Phụ thuộc | 5.1: 6 lá review |
| `[OK]` | Input / Output | router-plan · router-plan có fan-out |
| `[OK]` | Gate | — |

#### Task 5.R — Review đợt 5

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Tiêu chí | `npm run check` xanh · review thử một `fr.md` mẫu ở Full → góp ý gắn đúng vai, không trùng · 0 góp ý *phải sửa* · người ký đạt |
| `[OK]` | Gate | review · ⏸ người |

### Đợt 6 — Skill mới + skill tuỳ chọn + bài học

#### Task 6.1 — Lá `minipower-meeting-note`

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | Lá dùng chung: ghi biên bản theo `TPL-meeting-note`, tách quyết định → `decision-log`, câu hỏi → `open-questions`, link → `assets/links/`, việc → giao PM |
| `[OK]` | Điều kiện cần | 5.R ký đạt |
| `[OK]` | Tiêu chí | lá có `name` / `description` / `metadata.version` / CHANGELOG · description ≤ ngưỡng `per_leaf_max` · có trong danh sách skill dùng chung của cả 12 agent · G1 |
| `[OK]` | Phụ thuộc | 5.R |
| `[OK]` | Gate | readiness |

#### Task 6.2 — Skill tuỳ chọn theo provider

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `rules.json` vai có `skills_optional` kèm điều kiện provider; installer chỉ cài `tasks-*` / `chat-*` / `docs-*` / `vcs-*` khớp `profile.json`; agent nói rõ khi cần skill chưa cài |
| `[OK]` | Điều kiện cần | 5.R ký đạt |
| `[OK]` | Tiêu chí | dự án `tasks_provider: openproject` → cài đúng `minipower-tasks-openproject`, 0 lá tasks khác · tổng ký tự description của agent PM giảm ≥ 400 · G1 · G2 |
| `[OK]` | Phụ thuộc | 5.R. Khác file với 6.1 / 6.3 / 6.4 → `∥` |
| `[OK]` | Gate | — |

#### Task 6.3 — Bài học + platform gap

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `minipower-router-retro`: phân loại bài học về 4 nơi (vai · dự án · skill minipower · platform), ghi theo `TPL-lesson` / `TPL-platform-gap`, vòng đời `open → retired`; 12 `AGENT.md` thêm bước "đọc bài học `open` của vai trước mỗi việc" |
| `[OK]` | Điều kiện cần | 5.R ký đạt |
| `[OK]` | Tiêu chí | retro bump minor · 12 agent có câu đọc bài học (test) · G1 · G4 |
| `[OK]` | Phụ thuộc | 5.R. `∥` |
| `[OK]` | Gate | — |

#### Task 6.4 — Test autotest + PM gọi `docgraph:links`

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | Viết lại `minipower-test-strategy` cho kiểm thử tự động (không còn ca thủ công); `minipower-work-report` gọi `docgraph:links` và đưa cảnh báo vào báo cáo |
| `[OK]` | Điều kiện cần | 5.R ký đạt |
| `[OK]` | Tiêu chí | `grep -niE "thủ công\|manual"` trong test-strategy chỉ còn ở câu "ca không tự động được → ghi lý do" · test-strategy bump major · work-report bump minor · G1 · G4 |
| `[OK]` | Phụ thuộc | 5.R. `∥` |
| `[OK]` | Gate | — |

#### Task 6.R — Review đợt 6 + review tổng

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Tiêu chí | `npm run check` xanh · đối chiếu từng QĐ-1…11 của ADR-047 với một bằng chứng trong repo (file / test / lệnh), 11/11 có bằng chứng · cài mới một dự án fixture cho 3 client, chạy trọn workflow mẫu · 0 góp ý *phải sửa* · người ký đạt |
| `[OK]` | Gate | review · ⏸ người |

### Task 7.1 — Đóng ADR-047 + issue #1

| Tag | Mục | Nội dung |
|---|---|---|
| `[OK]` | Mô tả | `git mv` ADR-047 sang `done/` + dòng index; bình luận kết quả lên issue #1 rồi đóng `completed` qua `minipower-toolbox-backlog` |
| `[OK]` | Tiêu chí | ADR ở `ADRs/done/` · issue #1 đóng kèm lý do · G3 |
| `[OK]` | Gate | ⏸ người (Git + GitHub) |

---

## Nhật ký tự kiểm · Nhật ký review · Ký

Theo khuôn [TPL-plan](../src/core/templates/TPL-plan.md) — điền khi chạy. Bộ đếm review **trần 3 vòng chung cả kế hoạch** theo luật lá; đề xuất `[OK]`: đếm **riêng từng đợt** (mỗi đợt trần 3 vòng), vì sáu đợt là sáu lần ký riêng.

## Nhật ký điều chỉnh phạm vi

| Ngày | Task | Điều chỉnh | Người OK |
|---|---|---|---|
| 2026-11-30 | 0.1 | Tiêu chí grep tự khớp chính dòng tiêu chí → đổi sang `grep -rn "](.*todo/ADR-04[7]"` (chỉ đếm link) | chủ repo |
| 2026-11-30 | 1.1 | Gỡ hết đường nối slot `pre_tool` (Claude `PreToolUse`, Cursor `beforeReadFile`, OpenCode `tool.execute.before`, plugin `hooks.json`, `install --check`), không để lại dấu vết | chủ repo |
| 2026-11-30 | 1.1 | Installer dọn hook của minipower ở **mọi** sự kiện khi cài lại (không chỉ sự kiện fragment khai) + test; không giữ shim rỗng, không logic dự phòng | chủ repo |
| 2026-11-30 | 1.2 | `token-guard-read` xoá toàn bộ (lib/bin/test), không chỉ bỏ nhánh baseline; docgraph bỏ luật bỏ qua `_legacy` | chủ repo |
| 2026-11-30 | 1.4 | Danh sách giữ của tiêu chí (b) bổ sung `link-check` / `link:check`, cả lá `presales-quotation`, `evals/` — chữ "baseline" ở đó mang nghĩa khác | chủ repo |
| 2026-11-30 | 2.1 | Gốc plugin = `src/`; Cursor / settings Claude dùng `.minipower/core`; bỏ `--with pack` + `module-registry`; dời việc viết lại test canh pack từ 2.4 lên 2.1; hub module → `src/core/docs/hubs/` (đợt 4 gộp về đúng agent — tiêu chí 4.1); persona `tasks-*` → `persona.md` trong lá; xoá `router/agents/` | chủ repo |
| 2026-11-30 | toàn kế hoạch | **Chủ repo uỷ quyền chạy tự động toàn bộ kế hoạch**, kể cả commit / push / merge từng đợt; chỉ dừng khi có việc bắt buộc chủ repo quyết. Mọi quyết định AI tự đưa ra ghi ở bảng này với nhãn *AI quyết theo khuyến nghị* | chủ repo |
| 2026-11-30 | 2.3 | Tên lá gộp: giữ `minipower-backend-entityframework-dotnet` (nhận `-migration`, `-auto-migrate`) và `minipower-backend-observability-dotnet` (nhận `healthcheck`, `telemetry`) | AI quyết theo khuyến nghị |
| 2026-11-30 | 2.2 | Installer cài lại: xoá link skill `minipower-*` trỏ vào repo minipower mà không còn trong bộ cài (tên cũ sau đổi tên); thư mục người dùng tự tạo / bản copy chỉ cảnh báo | AI quyết theo khuyến nghị |
| 2026-11-30 | 3.2 | Ánh xạ DOC-NN → đường dẫn cây mới khai ở `rules.json → doc_paths`; `prereq-gate` / `token-guard` dò theo bảng này (DOC-19 → `design/{module}/`) | AI quyết theo khuyến nghị |
| 2026-11-30 | 3.2 | `roles` 12 vai: skill chưa có → `skills_planned`; file vai cũ `src/core/roles/*.md` giữ làm đầu vào cho đợt 4 | AI quyết theo khuyến nghị |
| 2026-11-30 | 3.7 (mới) | Dọn ~303 dòng lời trong 55 file còn chỉ đường tới cây cũ `00–06` + đưa tên folder cũ vào sổ đã gỡ — cần để agent không ghi tài liệu sai chỗ | AI quyết theo khuyến nghị |
| 2026-11-30 | 3.1 | `TPL-meeting-note` thay `TPL-meeting-minutes` | AI quyết theo khuyến nghị (nháp §0.6) |
| 2026-11-30 | 3.2 | `phase_order` **giữ** — còn consumer ngoài `init` (`auto-routing`, `profile-guard`) | AI quyết theo khuyến nghị (đúng điều kiện của task) |
| 2026-11-30 | 3.2 | `docs/_shared/changes/**` chưa vai nào được ghi → business-analyst ghi `CR-*.md`, project-manager ghi `cr-register.md` | AI quyết theo khuyến nghị (nháp §0.13: CR do người yêu cầu, BA soạn, PM theo dõi sổ) |
| 2026-11-30 | 3.2 | Thêm khoá `link_review_days: 30` cho `docgraph:links` (tiêu chí 1 nháp §0.7) | AI quyết theo khuyến nghị |
| 2026-11-30 | 3.4 | Bỏ câu "Phase hiện tại" kéo theo bỏ trường `current_phase` khỏi `profile.json` | AI quyết theo khuyến nghị (nháp §16) |
| 2026-11-30 | 3.5 | Vai `DEV` cũ: lấy từ cờ `--dev-role backend-developer\|frontend-developer\|mobile-developer`; thiếu cờ → dừng, báo lỗi, không ghi gì | AI quyết theo khuyến nghị (cách "hỏi người" chạy được cả không tương tác) |
| 2026-11-30 | 3.5 | File `03-modules/{MOD}/*` dời nguyên vào `docs/{mod}/imported/`; tách thành `br/uc/fr/ac.md` theo feature là việc của BA (lệnh in danh sách cần tách). Nhánh cũ không có đích rõ (`02-baseline`, `05-traceability`, `assets/internal`) → `assets/archive/…` — giữ dữ liệu, không giữ khái niệm | AI quyết theo khuyến nghị (máy không tự chia feature được) |
| 2026-11-30 | G1 | `npm test` ở gốc + CI chạy thêm test docgraph (trước đây không chạy) | AI quyết theo khuyến nghị |
| 2026-11-30 | 3.4 | Câu hỏi vai của `init` **bỏ mặc định** (trước: Enter = vai số 1, nay là presales — vô nghĩa): Enter trống hỏi lại, hết đầu vào thì dừng, chưa ghi gì | AI quyết theo khuyến nghị (vai quyết định vùng ghi ở đợt 4) |
| 2026-11-30 | 3.4 | `profile.json` cài trước còn `current_phase` → không đọc, không chặn (như tiền lệ `project_mode`); `migrate` gỡ trường này | AI quyết theo khuyến nghị (không thêm code nhắc khái niệm đã bỏ) |
| 2026-11-30 | 3.4 | `auto-routing` nhận cả đường dẫn cây mới gõ trong prompt (kiểu `@file`), không chỉ file đính kèm — giữ mức định tuyến như trước | AI quyết theo khuyến nghị |
| 2026-11-30 | 3.5 | `migrate --apply` chép thêm file khuôn cây mới còn thiếu (giống `init`, không ghi đè) để `init --check` OK → số file sau = trước + số file khuôn mới, không mất file nào | AI quyết theo khuyến nghị |
| 2026-11-30 | 3.5 | CR cũ dạng folder giữ nguyên khi dời → business-analyst thêm vùng ghi `docs/_shared/changes/CR-*/**` | AI quyết theo khuyến nghị |
| 2026-11-30 | 3.7 | Dữ liệu mẫu trong 3 test (`decision-staleness`, `link-check`, `token-guard`) đổi sang cây mới thay vì gắn marker; 7 từ khoá cây cũ chuyển `đã gỡ` trong sổ | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.2 | Plugin Claude Code **giữ `"agents": []`** — không nạp agent qua plugin: tài liệu gốc ghi plugin agent bỏ qua `hooks` (mất lớp chặn ghi), và không có khoá này thì plugin quét `src/agents/` nạp mọi `AGENT.md`. Agent cài bằng file trỏ trong `.claude/agents/` của dự án. OpenCode dùng `permissions` (số nhiều, luật khớp cuối thắng, `action: subagent` để chặn agent gọi agent) | AI quyết theo khuyến nghị (kiểm chứng tài liệu gốc 2026-11-30 — điều kiện cần của 4.3) |
| 2026-11-30 | 4.2 | Skill dùng chung khi cài theo agent = lá khớp `rules.json → agent_shared_prefixes: ["minipower-router"]` (đúng 10 lá router hiện không thuộc vai nào — agent chính cần); `install` không có `--agents` và không có `roles` trong `profile.user.json` → dừng, báo rõ (không cài mặc định); `--agents all` = 12 | AI quyết theo khuyến nghị (QĐ-5) |
| 2026-11-30 | 4.3 | `rules.json → role_common_writes` = `memory/agents/{role}/**` · `memory/open-questions.md` · `memory/doc-debt.md` — vùng ghi mọi vai đều có (memory riêng vai, ghi câu hỏi mở / nợ khi hoãn ở readiness); lệnh kiểm sau bước so với **snapshot** chụp trước khi gọi agent vai (không tính file đã đổi từ bước trước) | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.1 | Luật chung của agent viết **một lần** ở `src/agents/_common.md`, sinh vào vùng generated của 12 `AGENT.md`; luật "platform trước" ở `src/agents/_engineer.md`, sinh cho 6 vai (backend / frontend / mobile / data / devsecops / **quality-control** — đúng nháp §0.9, đặc tả task ghi thiếu QC) | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.1 | Hub `support.md` thực chất là bảng lá `minipower-doc-*` → gộp vào README project-manager; README support viết mới. Dòng `architecture-solution-lite` → README presales (skill của presales). `src/core/roles/` xoá hẳn (nội dung còn đúng đã mang vào agent; chỉ mục vai dời sang `src/agents/README.md`) + sổ đã gỡ. `version:check` soát cả agent | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.1 | 9 link trong ADR / staging trỏ file đã xoá → trỏ lại đích sang agent (giữ chữ hiển thị, như đợt 2–3), không cộng nợ link | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.4 | `router-plan` chọn chỗ ghi theo dấu hiệu: có `memory/profile.json` → `workflows/WF-NNN-slug/workflow.yaml`; repo minipower → `staging/plan-{slug}.md` theo `TPL-plan`; không rõ → hỏi người. Bước deliberation không thành bước (owner không phải vai) | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.4 | `workflow:check` thêm FAIL ngoài 7 luật: production chạy trước lần duyệt bước, giá trị ngoài danh sách, id bước trùng, `runs` thiếu trường, thời điểm không phải ISO 8601 có múi giờ; chưa đối chiếu `approved_by` với `members.json`. Xoá 4 khuôn cũ `docgraph/templates/workflow-*.yaml` (trái khuôn mới, không còn tham chiếu); bước `brainstorm` của workflow `research` → `explore`; `workflow:check` không vào CI (lệnh cho dự án khách) | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.3 | `role-write-guard`: file nằm trong tài liệu có `_index.md` thì **đầu mục quyết** (mục phải có trong `sections`, `writer` / `writer_default` = vai) — chặt hơn "khớp `writes` hoặc mục giao", đúng nháp §0.12 (PM nắm đầu mục); `_index.md` hỏng → chặn mọi file của tài liệu đó. Đi dây: khoá `rules.json → agent_hooks` + hai loại mới trong A03 (`agent-hook`, `step-check`). `.minipower/core` dựng ở mọi client (trước chỉ Cursor) | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.3 | Skeleton `memory/.gitignore` thêm `docgraph.db` (convention ghi phải ignore — thiếu thì lớp kiểm sau bước báo oan sau mỗi lần index) | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.5 | Triết lý bất biến AGENTS.md: dùng **bản đề xuất đầy đủ** (agent chỉ tự chạy / giao việc trong workflow người đã duyệt; ba chỗ người duyệt; production luôn cần người; sửa kèm dòng 28, 34, 85 và chữ "không agent bàn giao agent" ở router / router-plan / README) | chủ repo |
| 2026-11-30 | 4.1 | 7 hub không thuộc vai **gộp theo nhóm**: `router` → mục "Skill dùng chung" của `src/agents/README.md`; `chat` / `docs` / `tasks` / `vcs` → một file `src/core/docs/channels.md`; `toolbox` + `work` giữ hub | chủ repo |
| 2026-11-30 | 4.3 | **Thêm hook chặn ở phiên chính**: gọi `minipower-agent-*` khi không có workflow đã duyệt hoặc dòng `runs` mới nhất không khớp vai → exit 2 (Claude `PreToolUse` tool `Agent`, OpenCode `tool.execute.before`); mở lại slot `pre_tool` đã gỡ ở đợt 1 cho việc mới — bỏ dòng `pre_tool` khỏi sổ đã gỡ; Cursor dựa lớp kiểm sau bước | chủ repo |
| 2026-11-30 | 4.2 | **Không nạp sẵn skill** vào agent vai: bỏ trường `skills` khỏi file trỏ Claude (tài liệu gốc: trường này nạp toàn văn skill mỗi lần gọi — agent backend 27 skill); agent gọi skill khi cần qua tool `Skill`; skill vẫn chỉ cài theo vai — thay nháp §17 điểm 4 | chủ repo |
| 2026-11-30 | 4.5 | `tasks_provider: none` → việc theo dõi bằng `workflows/` (bước + `status`), bỏ hẳn `trace.sql` / `trace.db` / `trace_store` (không còn code nào ghi) | AI quyết theo khuyến nghị (cây mới đã có workflow) |
| 2026-11-30 | 4.5 | `members.json` dùng 12 id vai (QĐ-3 — một từ vựng cho cả danh sách nhân sự); "lead" không phải vai mà là khoá `leads` theo nhánh; `profile.user.json` thêm `member_id` (tuỳ chọn) để `profile-guard` so vai với `members.json` | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.3 | `workflow-gate`: dòng `runs` mới nhất (trên mọi workflow) phải đúng vai **và** nằm trong chính workflow đủ điều kiện (`workflow:check` 0 lỗi, approved / running, có `approvals`); nhiều dòng cùng thời điểm mới nhất → vai nào trong số đó cũng được gọi (cho giao song song `∥`); một `at` sai ở bất kỳ workflow nào → chặn | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.5 | Việc ĐƠN (không mở workflow): agent chính tự đọc SOP lá và làm — **không** gọi agent vai (hook chặn mọi lần gọi agent vai ngoài workflow — hệ quả của quyết định chủ repo); muốn dùng agent vai thì lập workflow, kể cả một bước | AI quyết theo khuyến nghị (khớp triết lý đã duyệt) |
| 2026-11-30 | 4.5 | Router: intent của `support` và 3 vai khung map thẳng vào vai (`AGENT_INTENT_RULES`) vì không có lá riêng; description router / router-plan rút gọn để giữ trần A17 | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.5 | `.gitignore` gốc dự án khách bỏ qua cả `.minipower/` (mọi file trong đó theo máy: link `core`, `clients.json`, launcher, `identity.json`, SQLite) + link skill `minipower-*` từng client; lệnh hook trong `.claude/settings.json` đổi sang đường dẫn tương đối `.minipower/core/…` để file này commit được | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.5 | Plugin OpenCode cài ra bị hỏng từ trước (thiếu `lib/parts.ts`, import sai, cài lại không cập nhật) → installer sinh plugin đúng đường dẫn, ghi đè bản do minipower sinh, `install --check` so từng byte | AI quyết theo khuyến nghị (không sửa thì `workflow-gate` / `profile-guard` không chạy trên OpenCode) |
| 2026-11-30 | 4.5 | `member_id` = `people[].open_id` trong `members.json`; `profile-guard` chỉ cảnh báo khi lệch vai / id không có / chưa khai | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.5 | Handoff: AC → QC là **H5** (nháp ghi nhầm H4 — hợp đồng H4 = Architecture → Implementation); 4 vai DEV thêm `hands_to: devsecops` (H6 — build artifact; hợp đồng 🟢 đang sống, nháp sót cạnh); H1 producer = consumer = business-analyst (hai bước discovery → requirements của cùng vai) giữ | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.5 | Template DOC-14 / 15 / 17: nhãn vai theo bộ 12 vai (`QA` → `QC`, `DevOps` → `DevSecOps`, `DBA` → `DevSecOps (thực thi CSDL)` / `SA (thiết kế dữ liệu)` theo việc của dòng) | AI quyết theo khuyến nghị (QĐ-3 một từ vựng; bỏ vai DBA) |
| 2026-11-30 | 4.3 | **Sửa dòng 4.2 phía trên về OpenCode:** file trỏ dùng khoá **số ít** `permission:` (map: `edit` → `"*": deny` rồi `allow` từng mẫu; `task` → `"*": deny`). Bằng chứng chạy thật trên opencode 1.18.18 (`opencode debug agent`): khoá số nhiều `permissions:` dạng danh sách theo tài liệu web bị bỏ qua, quyền thực tế thành `* allow`; khoá số ít nhận đủ 22 luật của BA | AI quyết theo khuyến nghị (bằng chứng chạy thật thắng tài liệu) |
| 2026-11-30 | 4.5 | Sửa gộp trước 4.R: plugin OpenCode sinh theo đường import (chép kèm `lib/parts.ts`, import `.minipower/core/…`, dòng "sinh bởi install", `--check` so từng byte; bản do installer cũ chép bị coi là file người dùng → dừng, báo xoá tay); `.gitignore` gốc thêm link skill từng client (mẫu không `/` cuối — symlink POSIX), link rule Cursor, file `.bak` của installer; sổ đã gỡ thêm `agent bàn giao`; nhãn vai DOC-13 / 15 / 18 thêm ngoài 3 ánh xạ (Architect → SA, Security → DevSecOps, Dev → Backend); DevSecOps thêm chiều nhận H6 (`inputs` + "Nhận từ") | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.R | **Lớp chặn ghi trên Claude Code chuyển từ hook trong frontmatter file trỏ agent sang hook `PreToolUse` ở `.claude/settings.json`**, đọc vai từ trường `agent_type` của đầu vào hook. Bằng chứng chạy thật (Claude Code 2.1.319, `claude -p`): hook frontmatter của subagent không chạy (cả agent thăm dò tối giản); hook `settings.json` chạy cho mọi tool call của subagent và đầu vào có `agent_type` = tên subagent (agent chính không có). `workflow-gate` thêm: subagent `minipower-agent-*` gọi tool `Agent` → chặn (máy chặn "agent vai không gọi agent khác"). Snapshot của lớp kiểm sau bước đặt ở `.minipower/snap-<WF>-<bước>.json` (Claude Code đòi duyệt khi ghi ra ngoài thư mục dự án và **chặn ghi vào `.git/`** — lượt chạy thật thứ hai; lệnh kiểm tự bỏ file snapshot khỏi danh sách đổi) — thay nháp §17 điểm 2 / 3 về cách đi dây, giữ nguyên mục đích | AI quyết theo khuyến nghị (bằng chứng chạy thật) |
| 2026-11-30 | 4.R | Hai hook cổng Claude (`role-write-guard`, `workflow-gate`) **chặn khi không chạy được** (fail-closed): lệnh `cd "$CLAUDE_PROJECT_DIR" && node …; s=$?; [ $s -eq 0 ] \|\| [ $s -eq 2 ] \|\| { echo …; s=2; }; exit $s` — chạy đúng gốc dự án kể cả khi phiên đã `cd`; thiếu cài / link gãy / script lỗi → chặn kèm "chạy `minipower install`" (đã kiểm trên Claude Code thật, Windows). Hệ quả: máy chưa `install` mà dự án đã commit `.claude/settings.json` thì mọi lần ghi / gọi agent bị chặn tới khi cài. Hook prompt khác chỉ thêm `cd "$CLAUDE_PROJECT_DIR"` | AI quyết theo khuyến nghị (cổng không mở im lặng) |
| 2026-11-30 | 4.R | Review độc lập đợt 4: 2 *phải sửa* (`..` trong đường dẫn tương đối vượt vùng ghi — agent vai gỡ được hook của chính mình; hook không chạy được ⇒ cổng mở) + 9 *nên sửa* (file điều khiển bị ignore không ai thấy khi bị sửa; repo lồng / submodule mù; giao song song báo oan; `at` tương lai; `runs` sai kiểu bị bỏ qua; `install --check` sót 3 kiểu lệch; link gãy làm `install` chết im lặng; glob `docs/*/*` khớp `docs/_shared`, lệch hoa thường; symlink trong vùng ghi) — sửa hết, mỗi lỗi một test | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.R | Sửa theo review: `role-write-guard` bỏ cờ `--role` (vai chỉ lấy từ `agent_type`; không còn chỗ dùng thật); lớp kiểm sau bước hash thêm **file điều khiển** bị ignore (`.claude/settings.json`, file trỏ agent, plugin OpenCode, `opencode.json`, `.cursor/hooks.json`, link `.minipower/core`) — đổi trong bước vai → FAIL; đi vào repo lồng / submodule; nhận nhiều `--role` cho bước song song; `runs[].at` tương lai > 5 phút → FAIL; hai workflow trùng `id` → FAIL; gate chặn bước đã `done` / `skipped`. Còn lại có chủ đích (ghi README): Bash ghi file không qua lớp chặn trước (lớp sau bắt); `skip-worktree` / `.git/info/exclude` lách lớp sau; `SendMessage` tiếp tục agent vai đã spawn không qua matcher `Agent\|Task`; dòng `runs` không bị "tiêu" sau khi gọi | AI quyết theo khuyến nghị |
| 2026-11-30 | 5.1 | `review_consumes` đổi từ chuỗi tự do sang `{id, artifact[], check}` (giữ đúng nghĩa nháp; `artifact` là glob để máy dò "artifact này vai nào tiêu thụ"); lá review: `workflows/own-<loại-artifact>.md` (mỗi slug `review_owns` đúng một dòng) + `workflows/consume-<id>.md` (mỗi phần tử `review_consumes` một file); bảng góp ý `Mức` ∈ phải sửa / nên sửa / ghi chú, `Vị trí` = `{DOC}#{section/ID}`, đề xuất kết luận đạt / chưa đạt | AI quyết theo khuyến nghị (cần dạng máy đọc được cho tiêu chí test của 5.1 và fan-out 5.2) |
| 2026-11-30 | 5.2 | Fan-out review: `reviewPlan(path, level)` — vai chủ theo `writes`, vai tiêu thụ theo `review_consumes[].artifact`; mỗi vai một subagent (agent vai dùng lá review của vai; vai chưa có lá → tự kiểm theo `review_owns` / `check`, ghi rõ); gộp góp ý trùng theo `Vị trí`, giữ mức cao hơn. Từ ngữ review mới áp cả `AGENTS.md` (QC gate: kết luận đạt / chưa đạt do người ký), không chỉ 6 lá | AI quyết theo khuyến nghị (một từ vựng — nháp §0.5 điều 10) |
| 2026-11-30 | 5.2 | Review trong workflow: **mỗi vai review một bước** `NN-review-{vai}` (chạy `∥`), không phải một bước chung — `workflow:check` / `workflow-gate` buộc vai trong `runs` = `owner` của bước, một bước chung không gọi được agent vai tiêu thụ. `reviewPlan(path, level, root)` cần `root` (vai chủ đọc `_index.md` của dự án). Slug `dùng-platform-trước` có ở 4 vai (đúng nháp — mỗi vai chủ artifact của mình) | AI quyết theo khuyến nghị |
| 2026-11-30 | 5.2 | Sửa lỗi có từ trước: `npm run version:check -- --base <ref>` ở gốc repo (và bước CI) làm rơi cờ `--base` → luôn so `HEAD~1`; script gốc gọi thẳng `node src/core/hooks/bin/version-check.js`. 12 agent bump 1.0.1 (bảng Phần cứng sinh lại) | AI quyết theo khuyến nghị |
| 2026-11-30 | 5.1 | DevSecOps `review_consumes.sad-nfr` thêm `docs/*/*/sad.md` · `docs/_shared/api/**` (check thêm "bảo mật thiết kế"): tiêu chí `bảo-mật-thiết-kế` của DevSecOps soát artifact SA viết, mà fan-out chọn vai chủ theo vùng ghi — nên giao qua vai tiêu thụ; `consume-sad-nfr` trỏ tiêu chí ở `own-security-design`, không chép. Mức mặc định từng tiêu chí trong 6 lá do AI đặt (vd `priority-đủ`, `scope-không-nhảy-giải-pháp` = phải sửa) — người duyệt chỉnh khi dùng | AI quyết theo khuyến nghị |
| 2026-11-30 | 6.3 | Retro: bài học lỗi skill minipower ở **dự án khách** đi luồng ADR-044 (khuôn `lesson.yml` + MCP góp ý), chỉ qua `minipower-toolbox-backlog` khi đang ở chính repo minipower (lá backlog bị loại khỏi bộ cài); retro 2.1.0 = minor (đổi chỗ ghi kết quả — cùng quy ước bump đợt 3); workflow mới `sweep`: đề xuất `retired` khi skill đã có version chứa bài học, gom platform gap của mọi vai | AI quyết theo khuyến nghị |
| 2026-11-30 | 6.R (chuẩn bị) | **Sửa cổng `docgraph:check` cho đúng cam kết "FAIL khi ID trỏ sai / trùng"** — lỗ hổng có từ trước: lệnh chỉ đọc DB (chưa index ⇒ "OK — 0 artifact"), bỏ qua kiểm ID trùng, script gốc quét sai thư mục, bước CI `\|\| true` không bao giờ chặn. Sửa: index rồi check trong một lệnh; ID khai ≥ 2 chỗ ⇒ FAIL; dòng bảng khai TC nhắc AC cùng dòng ⇒ cạnh `tests` (hết báo oan TC mồ côi); CI bỏ `\|\| true`. Một tên test case `{MOD}-TC-NNN` (bỏ `TEST` — nháp §10) | AI quyết theo khuyến nghị (điều kiện cứng phải FAIL được thật) |
| 2026-11-30 | 6.4 | test-strategy 3.0.0: câu ngoại lệ "ca không tự động được → ghi lý do + đề xuất cách tự động hoá, người duyệt quyết" (thêm vế đề xuất — khớp tiêu chí `mỗi-ac-có-test-tự-động`); work-report: mục Sổ link đọc một gốc dự án (gốc đang mở) | AI quyết theo khuyến nghị |
| 2026-11-30 | 6.1 | `minipower-meeting-note`: loại việc mới `meeting` (tên đúng nháp); dùng chung qua `agent_shared_prefixes` (router coi là lá của agent chính); vai chủ trì ghi biên bản, DEC / LNK ngoài vùng ghi của vai chủ trì thì chỉ liệt kê cho vai có quyền ghi (PM giữ `decision-log`) | AI quyết theo khuyến nghị |
| 2026-11-30 | 6.2 | `skills_optional` = mọi lá kênh `tasks` / `chat` / `docs` / `vcs` (điều kiện `{mặt}_provider`); `install` không có `profile.json` → dừng; kiểm "skill có trong catalog" ở `gen` / `install` / test (không ở `rules.js` — hook có thể chạy từ bản chép `src/core` không kèm `src/skills/`). Rút description 3 lá dài nhất để bù lá mới (A17 tổng 16241 ≤ 16296) | AI quyết theo khuyến nghị |
| 2026-11-30 | 6.R (chuẩn bị) | `docgraph:check` index lại **toàn bộ** (không incremental — incremental làm mất cạnh giữa các file, có test tái hiện); `docgraph:index` / MCP `docgraph_index` cùng luật. Luật khai báo chống báo oan: file có frontmatter `id` chỉ khai ID cùng loại; file bước `workflows/**/NN-*.md` chỉ đọc frontmatter; `DOC-NN` không xét trùng. AGENTS.md **bỏ chữ "ID trỏ sai"** khỏi cam kết của `docgraph:check` (không máy nào kiểm; kiểm thì phạt tài liệu chưa viết) — còn "FAIL khi ID khai trùng / file không index được". Tên quan hệ trace thống nhất theo `convention.md`; `fr-no-ac` đếm mọi cạnh FR ↔ AC | AI quyết theo khuyến nghị (lời khớp máy — phép thử AGENTS.md) |
| 2026-11-30 | 4.5 | Gộp thêm vào 4.5: `.gitignore` gốc dự án khách cho `.agents/`, `.minipower/core`, file trỏ `minipower-agent-*` (vai khai theo người → file trỏ khác nhau từng máy, commit sẽ gãy agent máy khác); dọn lời "install cài mọi lá" (README gốc, `tutorial.md`, README agent backend / frontend, `src/agents/README.md`, README lá `tasks-*`, AGENTS.md "Cây thư mục"); bảng "Phần cứng" của `AGENT.md` hiện `role_common_writes` | AI quyết theo khuyến nghị |
| 2026-11-30 | 4.5 | Gộp thêm vào 4.5: `memory/trace.sql` / `trace.db` / khoá `trace_store` (khái niệm chết — docgraph đã thay) còn trong `SAMPLE-agents.md`, `TPL-agent-profile.md`, `templates/README.md`, `DOC-06`, `DOC-15`, `hubs/tasks.md`, `shared-conventions.md`, `profile-guard.js`, `init --check`; 7 vai cũ còn trong `SAMPLE` / `TPL` / `roles/*.md`. Kèm câu hỏi cần soát ở 4.5: khi `tasks_provider: none` thì việc đội giữ ở đâu (lời hiện chỉ tới `trace.db` không còn code) | AI quyết theo khuyến nghị (cùng chỗ 4.5 viết lại) |
| 2026-11-30 | 3.6 | `00-deliberation.md` + `workflow.yaml` do **agent chính** ghi (nháp bước 00: "agent chính + người") → không thêm vào `writes` của vai nào; lý do STOP ghi trường `stop_reason` (đối xứng `skip_reason`) | AI quyết theo khuyến nghị |
| 2026-11-30 | 3.7 | `router-retro` bump **major** 2.0.0 (đổi khuôn output sổ bài học — luật ADR-044), không phải minor | AI quyết theo khuyến nghị |
| 2026-11-30 | 3.7 | Ví dụ `presales-quotation/examples/*.json`: 47 đường dẫn chứng cứ cây cũ → `assets/survey/lakehouse/` (khảo sát nguồn = `assets/survey`, presales được ghi); từ khoá sổ `01-project` → `01-project/` (tránh báo oan `01-project-plan.md`) | AI quyết theo khuyến nghị |
| 2026-11-30 | 3.7 | `_governance/doc-versioning.md` sửa theo nháp §0.13 (đổi nội dung → tăng `version`; duyệt → `status: approved` + `approved_by` / `approved_at`; người chọn sửa tại chỗ artifact `approved` của chính vai → `status` về `draft` tới lần duyệt sau, vì bản duyệt cũ không còn khớp nội dung); `_governance/lessons.md` theo khuôn `TPL-lesson` | AI quyết theo khuyến nghị (gỡ mâu thuẫn với nháp đã chốt) |
| 2026-11-30 | 1.R | A12 bỏ qua `staging/` (như `ADRs/`) + test; sổ 6 từ khoá chuyển `đã gỡ` ngay | chủ repo (phương án A) |
| 2026-11-30 | 1.R | `analyst-cr`: giữ bước ghi DEC cho nợ cố ý mang qua bàn giao, bỏ phần dính baseline | chủ repo (phương án a) |
| 2026-11-30 | 1.4 | Thêm 6 từ khoá vào `evals/decided-removed.md` để A12 chặn dấu vết quay lại (trạng thái `đang gỡ` → `đã gỡ` ở 1.R) | theo yêu cầu "không để lại dấu vết" |

## Nhật ký tự kiểm — đợt 1

| Task | Lần | Tiêu chí | Kết quả |
|---|---|---|---|
| 1.1 | 1 | `grep baseline-guard` code = 0 · `hard_conditions` = 9 · parity fragment xanh · G1 · G2 | đạt (532/532 sau cả đợt) |
| 1.1 | 1 | Installer dọn hook cũ ở mọi sự kiện khi cài lại (điều chỉnh phạm vi) | đạt — test `install chạy lại dọn hook…` |
| 1.2 | 1 | `grep 02-baseline\|_legacy\|legacy_read` trong hooks = 0 · `gate_levels` chỉ còn `prereq` · G1 · G2 | đạt (lần 1 còn 1 dòng ở `skeleton.test.js` → đóng ở 1.3) |
| 1.3 | 1 | `find` baseline / `_legacy` trong skeleton = 0 · `init` + `init --check` OK · G1 | đạt |
| 1.3 | 1 | G3 — ADR-020 (cancel) còn 3 link tới file đã xoá | đóng: đổi thành chữ "(đã gỡ — ADR-047 QĐ-11)" |
| 1.4 | 1 | (a) `grep 02-baseline\|baseline-guard\|_legacy` .md = 0 · (b) `grep baseline` ngoài danh sách giữ = 0 · G3 · G4 | **chưa đạt về hình thức** — còn lại toàn nghĩa khác (sổ đã gỡ, cơ chế nợ link của `link-check`, presales, chú thích evals); 1 chỗ sót thật (`memory.md.example`) đã gỡ ở lần 2 |
| 1.4 | 2 | như trên, danh sách giữ đã bổ sung | đạt — (a) = 0 · (b) = 0 |
| 1.R | 1 | `npm run check` xanh · A03 0 phát hiện | đạt — 532/532 · gen · link 0 mới · doc · evals 30/30 · 0 chặn 0 cảnh báo · `version:check` 0 lá quên bump |

## Nhật ký tự kiểm — đợt 2

| Task | Lần | Tiêu chí | Kết quả |
|---|---|---|---|
| 2.1 | 1 | `ls src` = `.claude-plugin agents core skills` · 75 lá · `PACK.md` = 0 · test pack = 0 · grep đường dẫn cũ trong code (trừ marker) = 0 · cài thử Cursor + Claude: 69 lá (75 − toolbox 2 − work 4), hook qua `.minipower/core/hooks/bin` · G1 438/438 · G2 · G3 0 mới (nợ link vẫn 15, chỉ 4 khoản đổi đường dẫn) | đạt |
| 2.1 | 1 | G4 — 65 lá đổi nội dung (link viết lại) | 50 lá bump patch; 15 lá để bump ở 2.2 / 2.3 (đổi tên, gộp) |
| 2.1 | 1 | Ghi chú | 4 link ADR tới file test / registry đã xoá → chữ "(đã gỡ — ADR-047)", không cộng nợ link; kiểm chứng trường `hooks` của plugin manifest trên tài liệu Claude Code; `isOurs` thêm mẫu `core/hooks/bin` dạng chữ vì lệnh Claude trên Windows lẫn hai kiểu dấu `\` `/` |
| 2.2 | 1 | `name` ≡ thư mục, ≤ 64 · 14 tên cũ grep = 0 (ngoài ADRs/staging/CHANGELOG) · major bump + CHANGELOG ghi tên cũ · A04 0 · G1 424/424 · G4 | đạt — lần 1 nợ link tăng 15 → 34 do link trong ADR trỏ tên cũ; lần 2: trỏ đích link ADR sang tên mới (giữ chữ hiển thị, như 2.1), nợ link về 15 |
| 2.2 | 1 | Bổ sung (nhật ký điều chỉnh): installer gỡ link skill `minipower-*` cũ trỏ vào repo khi cài lại + test | đạt |
| 2.3 | 1 | 6 lá → 2 (71 lá) · description nhóm 1.487 → 477 (giảm 1.010 ≥ 1.000) · 4 tên cũ grep = 0 · A04 / A06 / A17 0 · G1 425/425 · G4 0 WARN | đạt — kèm hạ `description_budget.total_max` 17434 → 16296 theo tổng mới (A17 đòi trần sát tổng) |
| 2.4 | 1 | `grep PACK.md` = 0 · `grep src/router/` = 0 (trừ 2 dòng marker dọn bản cài cũ) · mẫu `minipower-*-review` = 0 · G1 425/425 · G2 · G3 0 mới · A12 0 (sổ thêm 5 từ khoá `đã gỡ`: `PACK.md`, `module-registry`, `SKILL_PACKS`, `sdlcLinkName`, `src/router/`) | đạt |
| 2.4 | 2 | Soát thêm: hub backend / frontend còn hướng dẫn cài bằng đường dẫn cũ `backend/skills/` | đã sửa; chữ "pack" chung chung (~110 dòng) → sổ `pack nghề` `đang gỡ`, dọn ở 4.5 (*AI quyết theo khuyến nghị*) |
| 2.R | 1 | `npm run check` xanh · A04 / A06 / A17 0 · cài thử 3 client: mỗi client 65 lá (71 − toolbox 2 − work 4) · `version:check` 0 quên bump | đạt — ký đạt theo uỷ quyền chạy tự động |

## Nhật ký tự kiểm — đợt 3

| Task | Lần | Tiêu chí | Kết quả |
|---|---|---|---|
| 3.1 | 1 | `find docs-skeleton -name "0[0-6]-*"` = 0 · skeleton không còn `brainstorm`, `assets/public`, `assets/internal` · `assets/` = `archive client links meeting-note survey` · 6 template mới có frontmatter đúng khuôn · G1 · G3 | đạt — lần 1 nợ link tăng do link ADR trỏ skeleton cũ; trỏ lại 13 đích link (giữ chữ hiển thị), nợ về 15 |
| 3.2 | 1 | `roles.length` = 12 · `doc_paths` 19 khoá · skill trong `roles` có trong catalog (test FAIL khi tên giả) · `hands_to` trỏ id có thật · không hai vai trùng mẫu `writes` · `profile-guard` nhận 12 id mới · G1 · G2 | đạt |
| 3.3 | 1 | 8 ca `docgraph:links` mỗi ca đúng 1 cảnh báo + ca sạch · không lệnh mạng (test đọc nguồn) · `docgraph_impact(LNK-…)` trả artifact `derived_from` · `docgraph:registry` hai lần giống hệt, `--check` FAIL khi lệch · docgraph 134/134 | đạt |
| 3.4 | 1 | `init --answers` → `init --check` OK · `init --check` FAIL trên từng nhánh cây cũ, kèm gợi ý `migrate` · 12 vai `id — title` · không còn `current_phase` · `install-cli.test.js` xanh | đạt — lần 2 thêm: câu vai bỏ mặc định + test (nhật ký điều chỉnh) |
| 3.5 | 1 | fixture dự án cũ: chạy thử 0 ghi · `--apply` thiếu `--dev-role` dừng, 0 ghi · `--apply --dev-role backend-developer` → từng file đúng đích, đúng nội dung, `init --check` OK, chạy lại không ghi thêm · 5 ca dừng (đích có sẵn, hai nguồn một đích, vai lạ, `--dev-role` sai, không phải dự án minipower) | đạt — 11 ca `migrate.test.js` |
| 3.6 | 1 | `grep "brainstorm/"` (ngoài ADRs / staging / CHANGELOG / sổ) = 0 · deliberation bump minor 1.1.0 · G3 · G4 | đạt |
| 3.7 | 1 | `grep` tên 6 folder cây cũ trong `.md` (ngoài ADRs / staging / CHANGELOG / sổ) = 0 · A12 bật cho 7 từ khoá: 0 phát hiện · `doc-versioning` khớp nháp §0.13 · `lessons.md` theo `TPL-lesson` · G4 0 WARN | đạt — lần 1 A12 thử còn 51 chỗ (47 trong ví dụ JSON presales, 4 trong test); đã sửa dữ liệu mẫu, 0 chỗ |
| 3.R | 1 | `npm run check` xanh · init → migrate → check trên fixture mới + cũ · `version:check` 0 quên bump | `npm run check` exit 0 — hooks 494/494 · docgraph 134/134 · gen đồng bộ · link 0 mới (15 nợ) · docgraph:check OK · integrity 31/31, 0 chặn 0 cảnh báo · `version:check` 0 lá quên bump; review độc lập lệnh `migrate`: lần 1 ra 2 *phải sửa* + 6 *nên sửa* |
| 3.R | 1 | Review — *phải sửa* | (1) `auto-routing` chặn oan (exit 2) khi prompt có link Figma `…/design/…` hoặc code có thư mục `design/` — mẫu `doc_paths` khớp ở giữa chuỗi, nhặt cả URL · (2) module cũ tên bắt đầu bằng số (`01-auth`) bị coi là cây cũ → `migrate` ghi xong rồi mới dừng, chạy lại đưa vào lưu trữ |
| 3.R | 1 | Review — *nên sửa* | (3) lỗi IO giữa chừng (file đang mở) không báo đã dời dở, chạy lại thiếu `workflow.yaml` · (4) đối số lạ bị bỏ qua → chạy trên thư mục hiện tại · (5) junction / symlink bị đi theo · (6) `profile.json` rỗng vẫn được coi là dự án · (7) tên folder cũ khác hoa thường rơi vào lưu trữ · (8) `prereq-gate` nhận module từ URL |
| 3.R | 2 | Sửa cả 8 góp ý + 4 ghi chú, mỗi lỗi một test; chạy lại 13 script tái hiện của reviewer | đạt — nhận cây cũ theo đúng 7 tên folder (không theo mẫu số), không phân biệt hoa thường; đường dẫn neo gốc dự án, bỏ URL (`project-paths.js` dùng chung cho `auto-routing` / `prereq-gate`); lỗi IO dừng kèm danh sách đã dời / còn lại; `migrate` + `init` từ chối đối số lạ; gặp symlink / junction dừng trước khi ghi; `profile.json` sai dừng rõ · `npm run check` exit 0 — hooks 526/526 · docgraph 134/134 · link 0 mới · integrity 0 chặn · `version:check` 0 · A12 0 · **0 góp ý *phải sửa* còn lại — ký đạt theo uỷ quyền chạy tự động** |
| 3.R | 2 | Để lại có chủ đích | `token-guard` còn nhận `docs/<x>` giữa chuỗi (chỉ làm ít cảnh báo hơn, không chặn oan) → sửa cùng cách ở 4.3 · `install` còn nhận đối số lỏng → làm chặt ở 4.2 (*AI quyết theo khuyến nghị*) |

## Nhật ký tự kiểm — đợt 4

| Task | Lần | Tiêu chí | Kết quả |
|---|---|---|---|
| 4.1 | 1 | Hub theo vai gộp vào README agent — `ls src/core/docs/hubs` = 7 file không thuộc vai (chờ chủ repo quyết giữ / bỏ) · 12 thư mục agent × 3 file · đủ 12 tiêu đề mục (test) · tên thư mục ≡ `name` · `metadata.version` + CHANGELOG · `grep "[OK]\|[REVIEW]" src/agents` = 0 · G1 559/559 + docgraph 139/139 · G2 | đạt phần máy; **hub không thuộc vai: chờ chủ repo** · lần 1 nợ link +9 (ADR / staging trỏ file đã xoá) → trỏ lại đích, về 15 |
| 4.2 | 1 | cài 1 vai → đúng 1 `.agents/…` + 2 file trỏ + đúng số skill (BA: 6 của vai + 10 dùng chung = 16) · sửa tay file trỏ → `install --check` FAIL · đổi vai → đề xuất gỡ, 0 file bị xoá · file trỏ chỉ có dòng trỏ `AGENT.md` · không vai → dừng · G1 | đạt — 11 test `install-agents.test.js`; cài thật `init` → `install --client claude` / `opencode` → `install --check` OK |
| 4.3 | 1 | ghi ngoài vùng → chặn · mục `_index.md` giao → cho · `_index.md` bởi vai khác PM → chặn · kiểm sau bước: ngoài vùng FAIL, trong vùng OK, file đổi trước snapshot không tính · `hard_conditions` +2 (= 11), A03 khớp · G1 · G2 | đạt — `role-write-guard.test.js`, `role-write-check.test.js` · `npm run check` exit 0: hooks 594/594 · docgraph 139/139 · link 0 mới · integrity 0 chặn · `version:check` 0. Chưa kiểm trên client thật (→ 4.R) |
| 4.5 | 1 | `grep "Không** xây đội agent tự chạy"` AGENTS.md = 0 · `grep 'không có "agent bàn giao cho agent"'` = 0 · router test 12 intent → đúng agent · `members.json.example` 12 id vai · `profile-guard` cảnh báo vai lệch `members.json` · G1 · G2 · G3 | đạt — triết lý chép đúng bản chủ repo duyệt; hub còn `toolbox` + `work`; sổ: `pack nghề`, `trace.*`, `agent bàn giao` → `đã gỡ` · `npm run check` exit 0 (hooks 649/649 · docgraph 139/139 · A12 0) |
| 4.R | 1 | Chạy thật Claude Code 2.1.319 (`claude -p`) trên dự án mẫu, workflow `feature` 3 bước BA → SA → QC đã duyệt | agent chính gọi **3** agent vai đúng `owner`; `workflow:check` 0 lỗi mỗi bước; lớp kiểm sau bước bắt đúng `docs/_shared/brd/qc-note.md` QC ghi cố ý → bước 03 chưa đạt, workflow `stopped` + `stop_reason`; `workflow-gate` chặn gọi agent BA khi workflow đã dừng (thông báo đúng) · **phải sửa:** hook chặn ghi trong frontmatter file trỏ không chạy → QC ghi được bằng Write (xem nhật ký điều chỉnh 4.R) · **nên sửa:** thông điệp lớp kiểm sau bước nói "nhắc PM thêm mục" thay vì "ngoài vùng của QC"; snapshot `../` bị Claude Code chặn |
| 4.R | 1 | Review độc lập code đợt 4 | 2 *phải sửa* + 9 *nên sửa* (nhật ký điều chỉnh 4.R) — sửa hết, chạy lại 8 script tái hiện: đều chặn đúng trừ các giới hạn đã ghi README |
| 4.R | 2 | Chạy thật lần 2 (lớp chặn ghi mới qua `settings.json` + `agent_type`) | đạt — 3 agent vai đúng `owner` · `workflow:check` 0 lỗi mỗi bước · QC ghi ngoài vùng bằng **Write → `role-write-guard` chặn ngay** (thông báo: tài liệu `docs/_shared/brd` do `business-analyst` viết) · ghi bằng Bash → lớp kiểm sau bước bắt, bước 03 chưa đạt, workflow `stopped` · `workflow-gate` chặn gọi agent sai vai (lượt riêng) · `npm run check` exit 0: hooks 680/680 · docgraph 139/139 · link 0 mới · integrity 0 chặn · `version:check` 0 · **0 góp ý *phải sửa* còn lại — ký đạt theo uỷ quyền chạy tự động** |
| 4.4 | 1 | Mỗi lỗi 1–7 ra đúng một FAIL (20 ca) · thiếu `content` không FAIL · YAML hỏng FAIL rõ · router-plan bump major 2.0.0 · `grep "sống trên chat"` = 0 · G1 · G4 0 WARN | đạt — 26 test `workflow-check.test.js` |

## Nhật ký tự kiểm — đợt 5

| Task | Lần | Tiêu chí | Kết quả |
|---|---|---|---|
| 5.1 | 1 | mỗi `review_consumes[].id` có đúng một `consume-<id>.md` trong lá của vai (test) · mỗi slug `review_owns` đúng một dòng trong `own-*` (test) · A10 0 · grep `BLOCK|WARN|NOTE|PASS|finding` trong 6 lá = 0 · mỗi lá bump major · G1 · G4 | đạt — BA 3.0.0 · SA 3.0.0 · DevSecOps 2.0.0 · QC 3.0.0 · backend-dotnet 3.0.0 · frontend-react 3.0.0; `review-leaves.test.js` 4/4 |
| 5.2 | 1 | `fr.md` light → 1 lá (BA); full → BA + PM (`fr`, chưa có lá) + SA (`fr-nfr`) đúng `rules.json` (test) · G1 · G4 | đạt — `review-plan.test.js` 8 test; lệnh `review-plan` in JSON; router-plan 2.1.0 |
| 5.R | 1 | `npm run check` xanh | exit 0 — hooks 694/694 · docgraph 139/139 · link 0 mới · integrity 0 chặn · `version:check` 0 (12 agent 1.0.1) |
| 5.R | 1 | Chạy thật Claude Code: review **full** cho `docs/demo/hello/fr.md` theo workflow đã duyệt, 3 bước review `∥` | 3 agent vai đúng vai (BA vai chủ · PM vai tiêu thụ `fr` — chưa có lá, ghi rõ tự kiểm · SA vai tiêu thụ `fr-nfr`); `role-write-check` 3 `--role` OK; gộp 16 → 15 góp ý, ghi đủ vai nêu; đề xuất **chưa đạt** (2 *phải sửa* của SA); không tự `done` / `approvals` · **nên sửa:** `Vị trí` mỗi vai viết một kiểu → 3 nhóm cùng vấn đề không gộp được; agent chính gọi agent vai chạy nền → kết thúc trước khi gộp (headless) |
| 5.R | 2 | Sửa 2 góp ý *nên sửa* | đạt — `Vị trí` viết chuẩn `{đường dẫn}#{ID}` / `#§{số mục}` ở 6 lá + router-plan; router-plan: gọi agent vai **chờ kết quả**, vai chưa có lá dùng đúng bảng góp ý · `npm run check` exit 0 (hooks 694/694 · docgraph 139/139 · link 0 mới · integrity 0 chặn · `version:check` 0) · **0 góp ý *phải sửa* — ký đạt theo uỷ quyền chạy tự động** |

## Nhật ký tự kiểm — đợt 6

| Task | Lần | Tiêu chí | Kết quả |
|---|---|---|---|
| 6.1 | 1 | lá có `name` / `description` (272 ≤ 377) / `metadata.version` / CHANGELOG · có trong skill dùng chung của cả 12 agent (`agent_shared_prefixes`) · G1 | đạt — cài 1 vai bất kỳ có link `minipower-meeting-note` (test); router nhận intent "biên bản họp" |
| 6.2 | 1 | `tasks_provider: openproject` → đúng `minipower-tasks-openproject`, 0 lá `tasks-*` khác · mô tả agent PM giảm ≥ 400 · G1 · G2 | đạt — PM 4216 → 3657 ký tự (−559); đổi provider → đề xuất gỡ, 0 file bị xoá; không `profile.json` → dừng; A17 tổng 16241 ≤ 16296 |
| 6.3 | 1 | retro bump minor · 12 agent có câu đọc bài học `open` (test) · G1 · G4 | đạt — retro 2.1.0 (4 nơi ghi + `sweep`); `agent-lessons.test.js` (đỏ trước gen, xanh sau; bắt 5 kiểu sai) |
| 6.4 | 1 | `grep thủ công|manual` trong test-strategy chỉ còn câu ngoại lệ · test-strategy major · work-report minor · G1 · G4 | đạt — test-strategy 3.0.0 (1 dòng ngoại lệ) · work-report 2.4.0 (mục Sổ link gọi `docgraph:links`) |
| 6.R | 1 | Phát hiện thêm trước khi ký: cổng `docgraph:check` không FAIL được thật (chỉ đọc DB, bỏ kiểm ID trùng, CI `|| true`); hai tên test case; tên quan hệ trace lẫn; parser giữ dấu nháy của ID trong danh sách YAML (khuôn không sinh cạnh) | đã sửa (nhật ký điều chỉnh 6.R) — `docgraph:check` index lại rồi kiểm, ID trùng FAIL (thử thật: báo đủ 4 chỗ khai), CI chặn thật |
| 6.R | 1 | `npm run check` xanh | exit 0 — hooks 707/707 · docgraph 155/155 · gen đồng bộ · link 0 mới (15 nợ) · `docgraph:check` OK · integrity 33/33, 0 chặn 0 cảnh báo · `version:check` 0 |
| 6.R | 2 | Cài mới dự án mẫu cho **3 client** (Claude · Cursor · OpenCode) + chạy trọn workflow mẫu bằng Claude Code | đạt — `install --check` OK (7 shim · 3 agent · file trỏ khớp từng byte · đủ hook · skill tuỳ chọn khớp provider · plugin OpenCode khớp); OpenCode nhận 9 luật quyền của QC (`opencode debug agent`); Claude: 3 agent vai đúng `owner`, `workflow:check` 0 lỗi, Write ngoài vùng bị `role-write-guard` chặn, Bash ngoài vùng bị lớp sau bắt, workflow `stopped` · **nên sửa:** `date` của Git Bash sai múi giờ → `at` sai → `workflow:check` chặn (đúng nhưng vướng) — router-plan 2.1.1: lấy giờ bằng `new Date().toISOString()` |
| 6.R | 2 | Bằng chứng QĐ-1…11 | 11/11 có bằng chứng (bảng dưới) · `npm run check` exit 0 (hooks 707/707 · docgraph 155/155 · link 0 mới · integrity 0 chặn · `version:check` 0) · **0 góp ý *phải sửa* — ký đạt theo uỷ quyền chạy tự động; 7.1 chờ chủ repo** |

### Bằng chứng QĐ-1…11 (6.R)

| QĐ | Bằng chứng trong repo |
|---|---|
| QĐ-1 lá phẳng theo loại việc | `src/skills/` 72 lá, 19 loại việc (`minipower-{loại-việc}-…`) · `minipower-catalog.test.js` 6/6 · `leaf-types.test.js` 15/15 |
| QĐ-2 vai = agent, subagent thật | `src/agents/` 12 agent (AGENT.md + README + CHANGELOG) · `agent-catalog.test.js` · máy chặn ghi ngoài vùng `role-write-guard` (24 test) + `role-write-check` (14 test) · chạy thật 4.R lần 2 |
| QĐ-3 bộ 12 vai | `rules.json → roles` = 12 · `roles.test.js` 9/9 · `members.json.example` dùng id vai |
| QĐ-4 tự chạy trong workflow đã duyệt | `workflow-gate` (hook phiên chính, 23 test) · `workflow-check` (31 test) · `workflow.yaml` + `approvals` · chạy thật: gọi sai vai / workflow dừng → chặn |
| QĐ-5 đơn vị cài là agent | `install --agents` · `.agents/` + file trỏ `.claude/agents/` · `.opencode/agents/` · `install-agents.test.js` 20 · `install-opencode.test.js` 4 · cài thật 3 client 6.R |
| QĐ-6 review theo vai | 6 lá `minipower-review-*` (`own-*` / `consume-*`) · `review-plan` light / full · `review-plan.test.js` 8 · `review-leaves.test.js` 4 · chạy thật 5.R |
| QĐ-7 bài học ở vai | retro 2.1.0 (4 nơi, `sweep`, `open → retired`) · `_common.md` câu đọc bài học · `agent-lessons.test.js` |
| QĐ-8 platform trước | `_engineer.md` sinh vào 6 agent · `TPL-platform-gap` · tiêu chí review `dùng-platform-trước` |
| QĐ-9 sổ link | `assets/links/LNK-*` · `TPL-link` · `docgraph:links` 8 tiêu chí (19 test) · rel `derived_from` · work-report mục Sổ link |
| QĐ-10 ngân sách mô tả | gộp 6 lá backend → 2 (đợt 2) · `skills_optional` ở 8 vai · A17 trần 16296 (tổng 16241) |
| QĐ-11 bỏ baseline | sổ `decided-removed` (`02-baseline`, `baseline-guard`, `_legacy`…) · A12 0 phát hiện · chỉ còn tên cũ trong lệnh `migrate` (có marker) |
| 6.R | 3 | CI GitHub (Ubuntu / macOS / Windows) sau merge từng đợt | **đỏ từ đợt 3** (local Windows xanh): (1) test `migrate` e5 mở khoá file hai lần → `chmod` ENOENT trên POSIX; (2) từ đợt 4 trên macOS `role-write-guard` chặn oan lần ghi trong vùng — gốc = `cwd` thật `/private/var`, `file_path` theo chữ `/var`. Sửa ở `fix/adr-047-ci-posix` (so đường dẫn thật cả hai phía + test tái hiện bằng link thư mục; hàm mở khoá gọi được nhiều lần) → CI xanh cả 3 hệ điều hành + doc-check / version-check / link-check |
