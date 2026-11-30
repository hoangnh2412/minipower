# Agent theo vai

12 agent theo vai của Minipower (ADR-047 QĐ-2, QĐ-3). Mỗi agent là **trợ lý cho người giữ vai** — chuẩn bị, phản biện, làm bước được giao trong kế hoạch đã duyệt; người quyết. Một người giữ nhiều vai thì dùng nhiều agent; đổi người giữ vai chỉ sửa `memory/tasks-config/members.json`.

## Chỉ mục vai

**Dữ liệu** ở [rules.json](../core/hooks/lib/rules.json) (`roles` — phần cứng của 12 vai). Bảng dưới **sinh tự động** (`npm run gen`).

<!-- BEGIN generated: roles-index (nguồn: hooks/lib/rules.json — chạy `npm run gen`) -->

| Vai | Chức danh | Agent |
|-----|-----------|-------|
| **presales** | Presales / Solution Consultant | [minipower-agent-presales](minipower-agent-presales/AGENT.md) · [README](minipower-agent-presales/README.md) |
| **business-analyst** | Business Analyst (+ Product Owner) | [minipower-agent-business-analyst](minipower-agent-business-analyst/AGENT.md) · [README](minipower-agent-business-analyst/README.md) |
| **designer** | UI/UX Designer (prototype HTML/CSS/JS) | [minipower-agent-designer](minipower-agent-designer/AGENT.md) · [README](minipower-agent-designer/README.md) |
| **project-manager** | Project Manager (+ Scrum Master, quản lý tài liệu dự án) | [minipower-agent-project-manager](minipower-agent-project-manager/AGENT.md) · [README](minipower-agent-project-manager/README.md) |
| **solution-architect** | Solution Architect (gồm thiết kế dữ liệu) | [minipower-agent-solution-architect](minipower-agent-solution-architect/AGENT.md) · [README](minipower-agent-solution-architect/README.md) |
| **backend-developer** | Backend Developer (.NET / Jarvis) | [minipower-agent-backend-developer](minipower-agent-backend-developer/AGENT.md) · [README](minipower-agent-backend-developer/README.md) |
| **frontend-developer** | Frontend Developer (React / @platform/core) | [minipower-agent-frontend-developer](minipower-agent-frontend-developer/AGENT.md) · [README](minipower-agent-frontend-developer/README.md) |
| **mobile-developer** | Mobile Developer | [minipower-agent-mobile-developer](minipower-agent-mobile-developer/AGENT.md) · [README](minipower-agent-mobile-developer/README.md) |
| **data-engineer** | Data Engineer | [minipower-agent-data-engineer](minipower-agent-data-engineer/AGENT.md) · [README](minipower-agent-data-engineer/README.md) |
| **quality-control** | QC — Test Automation | [minipower-agent-quality-control](minipower-agent-quality-control/AGENT.md) · [README](minipower-agent-quality-control/README.md) |
| **devsecops** | DevSecOps (DevOps + Security + SRE + thực thi CSDL) | [minipower-agent-devsecops](minipower-agent-devsecops/AGENT.md) · [README](minipower-agent-devsecops/README.md) |
| **support** | Support / Maintenance | [minipower-agent-support](minipower-agent-support/AGENT.md) · [README](minipower-agent-support/README.md) |

<!-- END generated: roles-index -->

Ba agent **khung** — `designer`, `mobile-developer`, `data-engineer` — chưa có skill chuyên môn; đủ 12 mục để dùng ngay, skill bổ sung sau (`skills_planned`).

## Cấu trúc thư mục

```text
src/agents/
├── README.md                  # chỉ mục này
├── _common.md                 # luật chung mọi vai — nguồn của vùng `agent-common`
├── _engineer.md               # luật "platform trước" — nguồn của vùng `agent-engineer`
└── minipower-agent-{vai}/
    ├── AGENT.md               # cho agent đọc
    ├── README.md              # cho người: hỗ trợ ai, khi nào gọi, bảng skill, prompt mẫu
    └── CHANGELOG.md
```

`AGENT.md` gồm: frontmatter (`name` ≡ tên thư mục ≡ `roles[].name` · `description` một câu · `metadata.version`), các vùng generated, rồi 12 mục chuẩn — Sứ mệnh · Phạm vi · Đầu ra · Bắt đầu khi · Skill · Lăng kính · Câu hỏi trước khi làm · Dừng và leo thang · Giao việc · Review · Tự kiểm · Memory — cộng mục riêng của vai nếu cần.

| Vùng generated | Nguồn | Có ở |
|---|---|---|
| `agent-hard` — phần cứng: skill, vùng ghi, đọc, đầu vào, giao cho, review, MCP | `rules.json → roles[]` (+ `install_exclude_prefixes` đánh dấu skill chưa cài) | mọi agent |
| `agent-common` — luật chung | [`_common.md`](_common.md), chép nguyên văn | mọi agent |
| `agent-engineer` — platform trước, tự viết sau | [`_engineer.md`](_engineer.md), chép nguyên văn | agent nào tự đặt marker: backend · frontend · mobile · data · devsecops · quality-control |

Sửa luật chung = sửa `_common.md` / `_engineer.md` rồi `npm run gen` — **không sửa tay vùng generated**. Phần lời của từng vai viết tay, không lặp lại thứ đã có trong vùng generated.

Máy canh: `test/agent-catalog.test.js` (thư mục ≡ `roles`, frontmatter, 12 mục, các vùng generated, `CHANGELOG.md`, không còn tag duyệt nháp) · `npm run gen:check` · `npm run version:check` (thư mục agent đổi mà `metadata.version` không đổi → WARN, như lá).

## Skill dùng chung (agent chính)

Mười lá **dispatcher** `minipower-router*` (ADR-033 QĐ-1/QĐ-14 · ADR-043) không thuộc vai nào — là bộ của **agent chính**: triage đơn hay phức, gợi ý một lá cho mỗi task, việc PHỨC thì lập `workflow.yaml` rồi điều phối agent vai theo từng bước người đã duyệt. Agent vai không gọi agent khác; chuyển bước qua agent chính theo workflow đã duyệt. Init = CLI `minipower init`, không phỏng vấn LLM. Hook máy neo `src/core/hooks/` (ADR-037).

Cài theo agent (ADR-047 QĐ-5): `install` cài agent của vai + skill vai đó tham chiếu + skill tuỳ chọn của vai khớp provider trong `memory/profile.json` (`roles[].skills_optional`, QĐ-10) + mười lá này và lá biên bản họp `minipower-meeting-note` (`rules.json → agent_shared_prefixes`), trừ tiền tố `install_exclude_prefixes`. Skill không nạp sẵn vào agent — agent gọi skill khi cần.

| Skill | Tài liệu | Việc |
|---|---|---|
| **minipower-router** | [skills/minipower-router/README.md](../skills/minipower-router/README.md) | Intent → triage → một lá cho mỗi task; việc PHỨC → kế hoạch |
| **minipower-router-plan** | [skills/minipower-router-plan/README.md](../skills/minipower-router-plan/README.md) | Yêu cầu PHỨC → `workflow.yaml` mỗi bước một vai, tiêu chí đo được, người duyệt một lần, tự kiểm ≤ 3 lần, review ≤ 3 vòng |
| **minipower-router-init** | [skills/minipower-router-init/README.md](../skills/minipower-router-init/README.md) | Nhắc CLI `minipower init`; đã có marker thì không hỏi lại |
| **minipower-router-deliberation** | [skills/minipower-router-deliberation/README.md](../skills/minipower-router-deliberation/README.md) | Premise gate mềm PROCEED/RESHAPE/STOP |
| **minipower-router-readiness** | [skills/minipower-router-readiness/README.md](../skills/minipower-router-readiness/README.md) | Soát tiền đề trước thực thi, hỏi một lượt |
| **minipower-router-retro** | [skills/minipower-router-retro/README.md](../skills/minipower-router-retro/README.md) | Bắt bài học "làm chưa tốt" → một trong 4 nơi: vai · dự án · skill minipower (kèm nháp GitHub Issue ẩn danh, người OK rồi mới đăng) · platform; `sweep` ở retro: bài học `open` → `retired`, gom platform gap |
| **minipower-router-model** | [skills/minipower-router-model/README.md](../skills/minipower-router-model/README.md) | Chọn model theo độ phức tạp việc, tiết kiệm token |
| **minipower-router-selfcheck** | [skills/minipower-router-selfcheck/README.md](../skills/minipower-router-selfcheck/README.md) | Tự kiểm một bước theo AC, tối đa 3 lần thử |
| **minipower-router-mistake** | [skills/minipower-router-mistake/README.md](../skills/minipower-router-mistake/README.md) | Ghi nhật ký sai lầm/lần thử theo khuôn chung |
| **minipower-router-implement** | [skills/minipower-router-implement/README.md](../skills/minipower-router-implement/README.md) | Thực thi một task tiết kiệm token: chọn model → làm → tự kiểm → ghi nhật ký |
| **minipower-meeting-note** | [skills/minipower-meeting-note/README.md](../skills/minipower-meeting-note/README.md) | Biên bản họp theo `TPL-meeting-note` (vai chủ trì ghi); tách quyết định → `decision-log`, câu hỏi → `open-questions`, link khách → `assets/links/`, việc → giao PM |

Tài liệu: [router-and-skills.md](../core/docs/router-and-skills.md) — router, hook, phụ thuộc skill & handoff. Luật hook ở `src/core/rules/` ([dispatch](../core/rules/dispatch.md) · [identity](../core/rules/identity.md) · [l3](../core/rules/l3.md)), máy ở `src/core/hooks/` ([face-mismatch](../core/hooks/face-mismatch.md) — L3 lệch provider → dừng).

Skill kênh theo nhà cung cấp (`minipower-docs-*` · `tasks-*` · `chat-*` · `vcs-*`): [channels.md](../core/docs/channels.md). Hub còn giữ: [toolbox](../core/docs/hubs/toolbox.md) · [work](../core/docs/hubs/work.md).

## Kết nối

- Phase ↔ vai: `rules.json → phase_meta`; hook gắn `State:` / `Role:` khi `@` file DOC.
- Thứ tự đọc tài liệu theo vai: [SAMPLE-agents.md](../core/templates/SAMPLE-agents.md) mục 2.
- Trước khi thực thi: [readiness](../skills/minipower-router-readiness/SKILL.md). Quyết định lớn → [decision-log](../core/docs/decision-log.md).
