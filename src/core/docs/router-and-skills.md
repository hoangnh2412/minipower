# Router, hook máy và phụ thuộc skill

[← README](README.md) · Liên quan: [pipeline.md](pipeline.md) (phase & artifact) · [contracts/handoff.md](../../../contracts/handoff.md) (H0–H6)

Tài liệu mô tả **cách Minipower điều phối** giữa người dùng, hook IDE, dispatcher (`minipower-router`) và catalog skill lá phẳng ở `src/skills/`, nhóm theo loại việc. Đây là mô hình **framework** (repo Minipower), không phải hồ sơ một dự án đích cụ thể.

## 1. Định vị

| Khái niệm | Vai trò |
|-----------|---------|
| **Router (`minipower-router*`)** | Dispatcher: triage đơn hay phức, gợi ý **đúng một** skill lá **cho mỗi task**; việc PHỨC → `minipower-router-plan` (ADR-043). **Không** orchestrator runtime; agent vai không gọi agent khác — chuyển bước qua agent chính theo workflow đã duyệt; **không** gọi MCP L3 thay lá nghề. |
| **Route = LLM** | Agent chọn **đúng một** `name:` trong SKILL.md đã cài cho mỗi task (ADR-034 QĐ-4). |
| **`intent-dispatch.js`** | Bảng keyword → skill: **gợi ý / test vàng**, không thay bước chọn của LLM. |
| **`rules.json`** | SSOT cho phase↔DOC, `gate_levels`, `prereq_by_intent`, danh sách hook cài. Bảng generated trong SKILL.md: `npm run gen`. |
| **Loại việc** | Đoạn thứ hai của tên lá (`discovery`, `analyze`, `backend`, `docs`, `review`, …) — nhóm theo tên, không theo thư mục (ADR-047 QĐ-1). Đơn vị cài là agent theo vai (QĐ-5): `install` cài agent + skill của vai + skill tuỳ chọn khớp provider trong `memory/profile.json` (`roles[].skills_optional`, QĐ-10) + dùng chung `minipower-router*`, `minipower-meeting-note` (`agent_shared_prefixes`), trừ tiền tố `install_exclude_prefixes`; agent gọi skill khi cần, không nạp sẵn. |
| **Skill lá** | Một thư mục `src/skills/minipower-{loại-việc}-{capability}/SKILL.md` — SOP thi hành một việc. |

Triết lý bất biến: **con người là gatekeeper**; AI chuẩn bị và fan-out theo module; agent chỉ tự chạy / giao việc cho nhau trong workflow người đã duyệt (ADR-047 QĐ-4), agent vai không gọi agent khác. Chi tiết gate: [minipower-router/SKILL.md](../../skills/minipower-router/SKILL.md#phân-tầng-công-việc-micro--light--full).

## 2. Điều kiện bật Minipower trên dự án đích

Trên cây thư mục làm việc phải có marker `.minipower/` (sau `minipower init`). Không có marker → agent làm việc thường, không ép lá ([rules/dispatch.md](../rules/dispatch.md)).

Một task: **một lá**. Việc PHỨC → kế hoạch (`minipower-router-plan`), người OK một lần; task độc lập fan-out qua harness, đích về agent chính.

## 3. Luồng runtime (prompt → skill)

```mermaid
flowchart TB
  subgraph Hooks["Hook prompt (sau install)"]
    U[User prompt]
    TG[token-guard]
    AR[auto-routing]
    PF[profile-guard]
    PR[prereq-gate]
    DS[decision-staleness]
    U --> TG --> AR --> PF --> PR --> DS
    DS --> AG[Agent]
  end

  subgraph Dispatch["Dispatcher"]
    MR[minipower-router]
    CAT[Catalog skill lá]
    ID[intent-dispatch.js]
    MR -->|1 skill / task| CAT
    MR -->|PHỨC| PLAN[minipower-router-plan]
    PLAN -->|mỗi task 1 lá| CAT
    ID -.-> gợi ý / test
  end

  AG --> MR
  CAT --> SOP[Đọc SKILL.md lá được chọn]
  AR -.->|enrich Phase + @path| AG
```

Thứ tự hook cài (SSOT: `install_hooks` trong [hooks/lib/rules.json](../hooks/lib/rules.json)):

| Shim | Slot | Việc chính |
|------|------|------------|
| `token-guard` | prompt | Scope Phase/Module/DOC; chặn `@` cả thư mục |
| `auto-routing` | prompt | Map DOC → phase; chèn `Phase:` và `@…/SKILL.md` khi rõ một phase |
| `profile-guard` | prompt | `memory/profile.json` hợp lệ |
| `prereq-gate` | prompt | Intent thực thi vs DOC tiền đề (`prereq_by_intent`, mức `gate_levels.prereq`) |
| `decision-staleness` | prompt | DEC cũ / mâu thuẫn |
| `workflow-gate` | trước tool `Agent` | Gọi `minipower-agent-*` chỉ khi có workflow đã duyệt và dòng `runs` mới nhất đúng vai; agent vai gọi agent → chặn |
| `role-write-guard` | trước `Write` / `Edit` | Subagent `minipower-agent-{vai}` (trường `agent_type`) chỉ ghi trong vùng ghi của vai |

**Cứng bằng máy, mềm bằng lời:** hook kiểm tra tồn tại file, profile, prereq DOC; verdict PROCEED/RESHAPE và kết luận review đạt / chưa đạt là phán đoán **người**, không có hook FAIL trên chữ ký QC.

## 4. Bốn lá router chính

| Skill | Khi dùng | Output / hành vi |
|-------|----------|------------------|
| [minipower-router](../../skills/minipower-router/SKILL.md) | Không biết lá nào, «làm gì tiếp», chọn skill | Thông báo `Sẽ chạy \`…\` để xử lý …` rồi đọc SOP lá |
| [minipower-router-init](../../skills/minipower-router-init/SKILL.md) | Khởi tạo dự án | **Nhắc CLI** `minipower init` — không LLM ghi profile |
| [minipower-router-deliberation](../../skills/minipower-router-deliberation/SKILL.md) | Full: premise, có nên làm | PROCEED / RESHAPE / STOP → `memory/decision-log`, `open-questions` |
| [minipower-router-readiness](../../skills/minipower-router-readiness/SKILL.md) | Trước code / test / deploy | Soát intent; hỏi **trọn gói một lượt** thiếu sót; hoãn → memory |

```mermaid
flowchart LR
  R[minipower-router]
  R --> I[router-init]
  R --> D[router-deliberation]
  R --> RD[router-readiness]
  D -->|feed| P1[discovery-survey]
  D -->|feed| P2[architecture-sad]
  D -->|feed| P3[analyze-cr]
  RD --> PR[prereq_by_intent]
```

**Phân tầng micro / light / full** (router SKILL): deliberation bắt buộc ở **Full**; `minipower-review-*` theo vai khuyến nghị (light) hoặc bắt người ký (full). Discovery scope mới và change-control **luôn Full**.

## 5. Gợi ý loại việc theo intent (dispatcher)

Bảng trong [minipower-router/SKILL.md](../../skills/minipower-router/SKILL.md) — tóm tắt:

| Ngữ cảnh người gõ | Loại việc / lá |
|-------------------|----------------|
| init | `router-init` |
| premise, nghị luận | `router-deliberation` |
| soát tiền đề trước thực thi | `router-readiness` |
| DOC-01/02/03, painpoint | `minipower-discovery-*` |
| UC, FR, SRS, AC, prototype, CR nội dung | `minipower-analyze-*` |
| SAD, ADR, API, SOL | `minipower-architecture-*` |
| WBS, kế hoạch, ticket CR | `minipower-plan-*` |
| registry, publish | `minipower-doc-*` |
| test strategy, autotest | `minipower-test-*` |
| deploy, incident, metrics | `minipower-ops-*` |
| báo giá, ULNL | `minipower-presales-*` |
| Outline | `minipower-docs-*` |
| OpenProject / Lark task | `minipower-tasks-*` |
| Slack / Lark IM | `minipower-chat-*` |
| GitLab MR | `minipower-vcs-*` |
| .NET Jarvis | `minipower-backend-*` |
| React `@platform/core` | `minipower-frontend-*` |
| as-built / legacy | `minipower-architecture-as-built` |
| review, soát chất lượng artifact | `minipower-review-*` (vai chủ artifact) |
| viết skill / loại việc mới | `minipower-toolbox-*` |

Keyword chi tiết: [lib/intent-dispatch.js](../lib/intent-dispatch.js) (`INTENT_RULES`).

## 6. Phase, DOC và skill lá mặc định (auto-routing)

Map DOC → phase: `phase_by_doc` trong [rules.json](../hooks/lib/rules.json). Hook `auto-routing` khi phát hiện **một** phase từ prompt/file, có thể enrich:

| Phase | Skill lá mặc định (đường dưới `src/`) |
|-------|----------------------------------------|
| `discovery` | `skills/minipower-discovery-survey/SKILL.md` |
| `requirements` | `skills/minipower-analyze-srs/SKILL.md` |
| `architecture` | `skills/minipower-architecture-sad/SKILL.md` |
| `planning` | `skills/minipower-plan-project/SKILL.md` |
| `change-control` | `skills/minipower-analyze-cr/SKILL.md` |
| `delivery` + DOC-16 | `skills/minipower-test-strategy/SKILL.md` |
| `delivery` + DOC-17 | `skills/minipower-ops-deploy/SKILL.md` |

Xung đột `Phase:` trong prompt vs phase suy ra từ DOC → hook **block** và hướng dẫn sửa prompt ([auto-routing.js](../hooks/lib/auto-routing.js)).

Luồng artifact theo phase: [pipeline.md](pipeline.md).

## 7. Tiền đề theo intent (`prereq-gate`)

Dữ liệu: `prereq_by_intent` trong `rules.json`. Bảng đầy đủ (generated): [router-readiness/SKILL.md](../../skills/minipower-router-readiness/SKILL.md).

| Intent `id` | DOC yêu cầu |
|-------------|-------------------------|
| `write-requirements` | 03 |
| `prototype` | 04 |
| `design-architecture` | 03, 06, 13 |
| `implement` | 06, 07, 08, 11, 12, 19 |
| `test` | 06, 07, 16 |
| `deploy` | 15, 17 |

Mức gate khai ở `rules.json → gate_levels.prereq` (warn / block / off), một mức cho mọi dự án. Kiểm **theo module** khi DOC scope = module ([`doc_scope`](../hooks/lib/rules.json)).

## 8. Spine: handoff H0–H6

Boundary có tên: [contracts/handoff.md](../../../contracts/handoff.md). Mỗi boundary **per-module** — module A qua H4 trong khi module B còn ở H2 là trạng thái hợp lệ.

```mermaid
flowchart TB
  subgraph H0["H0 — trước ký"]
    DISC[discovery]
    SOL[architecture solution-lite]
    PRE[presales]
    DISC --> SOL --> PRE
  end

  DISC -->|H1| AN[analyze]
  AN -->|H2| ARCH[architecture]
  AN -->|H3| PM[plan]
  ARCH -->|H4| CODE[backend / frontend]
  AN -->|H5| QA[test]
  CODE -->|H6| OPS[ops]

  subgraph Chan["Kênh — ngoài spine H1–H6"]
    DOCS[docs]
    TASKS[tasks]
    CHAT[chat]
    VCS[vcs]
    SUP[doc]
  end
```

| Loại việc | `consumes` (tóm tắt) | `produces` (tóm tắt) | Handoff |
|------|----------------------|----------------------|---------|
| discovery | biên bản, painpoint | DOC-01–03, SUR-* | out H0, H1 |
| presales | khảo sát, SOL-* lite | estimate, quotation | in H0 |
| analyze | DOC-03 | UC/FR/BR/AC, DOC-04–07, 13, 19 | in H1; out H2, H3, H5 |
| architecture | DOC-03, 06, 13 | SOL-*, DOC-08–12, ADR | in H2; out H4 |
| plan | DOC-06 Must-have | DOC-14, 15, 18 | in H3 |
| backend / frontend | DOC-08, 11, 12, FR/AC | CMP-*, code traced | in H4; out H6 |
| test | DOC-07, 16, AC | TC-* (`tc.md`), `autotest/` | in H5 |
| ops | DOC-17 | runbook, incident | in H6 |
| router | intent, profile | gợi ý lá | — |
| toolbox | AGENTS, contracts | skill / loại việc mới | meta-repo |

Đầu vào / đầu ra chi tiết: `description` + README của từng lá; input tối thiểu theo boundary ở [contracts/handoff.md](../../../contracts/handoff.md).

## 9. Cấu trúc catalog skill lá

Quy ước tên (ADR-047 QĐ-1): `minipower-{loại-việc}-{capability}[-{stack}]` — thư mục lá ≡ `name:` trong frontmatter, bắt buộc `description`. Review theo vai: `minipower-review-{vai}[-{stack}]`.

```text
src/skills/                                  (phẳng — loại việc nằm trong tên)
  minipower-router*
  minipower-discovery-survey
  minipower-analyze-{srs|cr|impact}
  minipower-architecture-{solution-lite|boundary|sad|as-built|tenant-org|impact}
  minipower-plan-{project|cr-track}
  minipower-test-strategy
  minipower-doc-{registry|publish}
  minipower-review-{vai}[-{stack}]
  minipower-ops-{deploy|incident|metrics}
  minipower-presales-{estimation-ulnl|quotation}
  minipower-backend-*-dotnet/                (+ providers/, patterns/ con)
  minipower-frontend-*-react/                (+ patterns/ con)
  minipower-{docs|tasks|chat|vcs}-…
  minipower-work-*
  minipower-toolbox-{skill-author|backlog}
src/core/                                    hook, docgraph, template, skeleton
```

**Phụ thuộc nội bộ lá:** lá cha (ví dụ `authentication-dotnet`) trỏ variant trong `providers/` hoặc `patterns/` — vẫn **một** lá được dispatcher chọn; variant không đăng ký riêng trong `INTENT_RULES` trừ khi có keyword riêng.

**Review theo vai:** `minipower-review-{vai}` (ADR-047 QĐ-6) — QC gate mềm; không sửa DOC của owner khác (fan-out review: một subagent / vai — vai chủ, mức full thêm vai tiêu thụ theo `review-plan`; agent chính gộp góp ý trùng).

Test catalog + intent: `src/core/hooks/test/minipower-catalog.test.js`, `leaf-types.test.js`, `intent-dispatch.test.js`.

## 10. Mức gate máy

Khai thẳng ở `rules.json → gate_levels` (`prereq`) cho mọi dự án — không có chế độ dự án. Tài liệu xây dần theo tiến trình; chỗ chưa điền ghi nợ `memory/doc-debt.md`, không đổi cấu hình.

## 11. Tài liệu liên quan

| Tài liệu | Nội dung |
|----------|----------|
| [pipeline.md](pipeline.md) | 6 phase, luồng folder `docs/` |
| [parallel-work.md](parallel-work.md) | Fan-out theo module, ownership |
| [token-guard.md](token-guard.md) | Scope đọc/sửa DOC |
| [decision-log.md](decision-log.md) | DEC, staleness |
| [contracts/trace-spine.md](../../../contracts/trace-spine.md) | ID UC→FR→AC→Test |
| [contracts/pack-manifest.md](../../../contracts/pack-manifest.md) | Manifest pack — đã bỏ (ADR-047) |
| [agents/README.md § Skill dùng chung](../../agents/README.md#skill-dùng-chung-agent-chính) | Bảng lá `minipower-router*` (agent chính) |
| [channels.md](channels.md) | Skill kênh theo nhà cung cấp |

## 12. Bảo trì khi đổi routing

1. Thêm intent prereq / DOC → sửa [rules.json](../hooks/lib/rules.json) → `npm run gen` → `npm test` → `npm run gen:check`.
2. Thêm keyword gợi ý skill → [intent-dispatch.js](../lib/intent-dispatch.js) + test `intent-dispatch.test.js`.
3. Đổi lá mặc định theo phase → [auto-routing.js](../hooks/lib/auto-routing.js) + test hook.
4. Loại việc mới → skill lá ([minipower-toolbox-skill-author](../../skills/minipower-toolbox-skill-author/SKILL.md)), cập nhật bảng gợi ý trong router SKILL (nếu là nghề chính).

---

*Cập nhật cùng repo Minipower — khi lệch generated table, ưu tiên `rules.json` + `npm run gen`.*
