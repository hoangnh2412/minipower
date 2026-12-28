# Minipower

**Minipower** là **AgentOS của doanh nghiệp** — lớp điều hành cho đội agent AI làm việc cùng con người: tổ chức agent theo vai, giao việc theo workflow người đã duyệt, giới hạn quyền của từng vai và để lại bằng chứng ở mỗi bước.

Hệ điều hành đứng giữa ứng dụng và phần cứng; Minipower đứng giữa AI client (Claude Code, Cursor, OpenCode) và bộ công cụ công ty đang dùng:

| Hệ điều hành | Minipower |
|--------------|-----------|
| Tiến trình | Agent theo vai — mỗi vai một agent, trợ lý cho người giữ vai |
| Chương trình | Skill lá — kỹ năng vị trí và quy trình đóng gói dùng lại được |
| Lập lịch | `workflow.yaml` — agent chính điều phối, bước độc lập chạy song song |
| Phân quyền | Vùng ghi theo vai, gate, các chỗ người duyệt |
| Bộ nhớ | `memory/` của dự án, chỉ mục tài liệu (docgraph), chỉ mục code |
| Driver thiết bị | Skill kênh nối công cụ qua MCP — quản lý việc, wiki, Git, chat |
| Nhật ký hệ thống | Bằng chứng từng bước, sổ quyết định, truy vết UC → FR → AC → Test |

Minipower **không tự chạy model**: việc thực thi do AI client đảm nhiệm, model là engine thay được. Tài sản nằm ở tri thức, memory và cách làm việc — tức **AI Operating Model**, mô hình vận hành viết thành dạng AI thi hành được. Minipower chứa **kỹ năng của từng vị trí** và **quy trình của từng phòng ban — kể cả quy trình liên phòng ban**, dưới dạng AI thi hành được; tích hợp với bộ công cụ công ty đang dùng (quản lý việc, wiki, Git, giám sát) để doanh nghiệp **vận hành theo quy trình phát triển phần mềm thống nhất**.

Cách làm dựa trên ba nguyên tắc:

1. **Đặt AI vào quy trình có kỷ luật — con người cầm lái.** AI làm phần chuẩn bị: phỏng vấn khách, soạn tài liệu, phản biện, phân tích trade-off; **con người là người quyết ở từng chặng**. Thiếu thông tin thì ghi `TBD`, không bịa. Mọi sản phẩm — từ yêu cầu tới test — nối nhau bằng ID truy vết được (UC → FR → AC → Test): đổi một yêu cầu là thấy ngay nó chạm tài liệu nào, code nào, test nào.
2. **Đóng gói kinh nghiệm thành skill dùng lại được.** Kinh nghiệm dẫn dự án (BA/SA/PM) và kinh nghiệm dựng code (.NET) không nằm trong đầu ai nữa — nằm trong các skill, cài thẳng vào công cụ AI đang dùng (Cursor, Claude, OpenCode). Ai cần gì cài phần đó; gõ "minipower" trong ô search là thấy toàn bộ đồ nghề.
3. **Giữ cách làm, không giữ dữ liệu.** minipower chứa quy trình, template và quy tắc truy vết — tức *cách làm việc*; còn tài liệu nghiệp vụ, code và task của từng dự án vẫn nằm ở hệ thống chuyên trách của chúng (wiki, Git, công cụ quản lý việc). minipower không phải kho lưu trữ.

**Phiên bản:** 2.0.0 · [Release note](release-notes/v2.0.0.md) · **License:** [MIT](LICENSE) · Copyright (c) 2026 Hoàng Nguyễn

---

## Có gì mới — v2.0.0

- **Index code qua MCP** — agent tra code qua chỉ mục thay vì đọc cả file; giảm khoảng 85% token khi đọc code.
- **Index tài liệu qua MCP** — `docgraph` lập chỉ mục `docs/`, agent lấy đúng phần cần; giảm khoảng 90% token khi đọc tài liệu.
- **Tài liệu theo tính năng** — mỗi tính năng một bộ BR · FR · UC · AC; giảm khoảng 70% token khi đọc theo tính năng. Tổng hợp lại thành bộ tài liệu tiêu chuẩn, xuất Word / Excel theo style chung hoặc style của khách.
- **Workflow theo loại việc** — code, fix bug, tài liệu; subagent chạy song song, mỗi bước để lại bằng chứng.
- **Đánh giá ảnh hưởng và lập kế hoạch tự động** — kế hoạch tổng thể rồi chi tiết; người duyệt xong, agent tự chia subagent chạy song song hoặc tuần tự.
- **Lark qua MCP** — ticket Milestone / Story / Release / Sprint / Task / Bug, assign, estimate và deadline, note tiến độ, comment, brainstorm break task theo quy trình công ty.
- **Chỉ trả phần cần xem** — agent trả nội dung chưa review hoặc đã review nhưng bị ảnh hưởng, dạng gạch đầu dòng từng ý.
- **Bộ tiêu chí đánh giá chất lượng Minipower** — check tự động trên toàn repo ([evals](evals/README.md)).

Chi tiết và lưu ý nâng cấp: [release-notes/v2.0.0.md](release-notes/v2.0.0.md). Mỗi lần phát hành một file trong [`release-notes/`](release-notes/).

---

## Minipower có gì?

**Skill lá theo loại việc** (gồm lá **kênh** — ADR-033: SOP MCP, không luật UC/FR) + **hạ tầng** + **tầng nền** + **kho tạm**. Mọi skill lá nằm phẳng ở `src/skills/`, loại việc là đoạn thứ hai của tên (ADR-047 QĐ-1); hạ tầng (hook, docgraph, template, skeleton) ở `src/core/`; code cài đặt nằm `cli/` (không chứa `hooks/` — hook ở `src/core/hooks/`). Bảng dưới nhóm skill theo loại việc; nhóm thuộc vai trỏ README agent ở `src/agents/`; skill dùng chung `minipower-router*` trỏ [chỉ mục agent](src/agents/README.md#skill-dùng-chung-agent-chính), skill kênh trỏ [channels.md](src/core/docs/channels.md), toolbox / work trỏ hub ở `src/core/docs/hubs/`.

| Thành phần | Loại | Giải quyết việc gì | Bắt đầu |
|------------|------|--------------------|---------|
| **Dispatcher** — `minipower-router*` | Dispatcher | Gợi ý lá; triage đơn / phức; gate mềm; init provider + bề mặt. Hook, skeleton, TPL nằm ở hạ tầng `src/core/` | [skill dùng chung](src/agents/README.md#skill-dùng-chung-agent-chính) |
| **Tài liệu dự án** — `minipower-discovery-*` · `minipower-analyze-*` · `minipower-architecture-*` · `minipower-plan-*` · `minipower-test-*` · `minipower-doc-*` | Loại việc | Khảo sát → SRS → SAD → kế hoạch → test strategy → registry / công bố; trace UC → FR → AC → Test | agent [business-analyst](src/agents/minipower-agent-business-analyst/README.md) · [solution-architect](src/agents/minipower-agent-solution-architect/README.md) · [project-manager](src/agents/minipower-agent-project-manager/README.md) · [quality-control](src/agents/minipower-agent-quality-control/README.md) |
| **Review theo vai** — `minipower-review-*` | Loại việc | QC gate mềm: soát artifact theo vai chủ (ADR-047 QĐ-6); người ký PASS / BLOCK | dòng review trong README agent của vai |
| **Biên bản họp** — `minipower-meeting-*` | Loại việc | Ghi biên bản theo `TPL-meeting-note` (vai chủ trì ghi), tách quyết định / câu hỏi mở / link khách / việc giao PM — dùng chung, cài kèm mọi agent | [skill dùng chung](src/agents/README.md#skill-dùng-chung-agent-chính) |
| **Code backend .NET** — `minipower-backend-*` | Loại việc | Dựng backend .NET theo framework Jarvis chuẩn công ty: scaffold chạy được ngay, gắn auth / cache / EF / observability theo nhu cầu, review PR trước khi merge — 15 skill `minipower-backend-*` | [agent backend-developer](src/agents/minipower-agent-backend-developer/README.md) · cài: [§ Cài vào Cursor](src/agents/minipower-agent-backend-developer/README.md#cài-vào-cursor) |
| **Code frontend React** — `minipower-frontend-*` | Loại việc | Dựng frontend React theo kit UI `@platform/core` chuẩn công ty: app host chạy được ngay, feature module đúng cấu trúc kit (API · form · CRUD · route · quyền), tuỳ biến page có sẵn của kit không fork, lint ép convention + kiến trúc, review PR — 9 skill `minipower-frontend-*` (ADR-040) | [agent frontend-developer](src/agents/minipower-agent-frontend-developer/README.md) · cài: [§ Cài vào Cursor](src/agents/minipower-agent-frontend-developer/README.md#cài-vào-cursor) |
| **Prototype thiết kế** — `minipower-design-*` | Loại việc | Dựng prototype React chạy được, dùng component thật của kit `@platform/core` (giống 100% frontend thật, không phải HTML/CSS/JS bắt chước), nhiều phương án song song cho khách chọn, không đụng code thật đã tích hợp — bàn giao cho frontend-developer qua script `tools/promote.mjs` (ADR-048) | [agent designer](src/agents/minipower-agent-designer/README.md) |
| **Vận hành hạ tầng** — `minipower-ops-*` | Loại việc | Kỹ năng DevOps/SRE: thu thập metrics Grafana/Prometheus chuẩn hoá cho AI chẩn đoán sự cố; sẽ mở rộng dần sang chẩn đoán theo case (memory leak, deadlock, log flow), cài server, CI/CD — skill `minipower-ops-*` (ADR-023) | [agent devsecops](src/agents/minipower-agent-devsecops/README.md) |
| **Presales** — `minipower-presales-*` | Loại việc | ULNL + quotation trước ký — không sở hữu khảo sát | [agent presales](src/agents/minipower-agent-presales/README.md) |
| **Công cụ làm ra Minipower** — `minipower-toolbox-*` | Loại việc | Viết/soát skill, backlog của repo. `install` không cài vào workspace khách | [hub toolbox](src/core/docs/hubs/toolbox.md) |
| **Tài liệu (Outline)** — `minipower-docs-*` | Kênh | SOP MCP mặt `docs`: tra / publish / migrate Outline (`minipower-docs-outline`) | [kênh docs](src/core/docs/channels.md#docs--kênh-tài-liệu) |
| **Việc (OpenProject / Lark / GitHub)** — `minipower-tasks-*` | Kênh | SOP MCP mặt `tasks` (`minipower-tasks-openproject` · `minipower-tasks-lark` · `minipower-tasks-github`); `none` thì việc theo dõi bằng `workflows/` (bước + `status`) | [kênh tasks](src/core/docs/channels.md#tasks--kênh-quản-lý-việc) |
| **Quản lý công việc** — `minipower-work-*` | Nghiệp vụ | Tầng trên lá kênh `tasks`: làm việc trên ticket không mở app, xem tình hình, báo cáo định kỳ, giữ cấu hình board của đội — `minipower-work-*` (ADR-046). Không gắn vai, không gọi MCP thẳng; tri thức của đội ở `memory/tasks-config/` ngoài repo | [hub work](src/core/docs/hubs/work.md) |
| **Chat (Lark IM)** — `minipower-chat-*` | Kênh | SOP MCP mặt `chat` (`minipower-chat-lark`) — tách khỏi task | [kênh chat](src/core/docs/channels.md#chat--kênh-hội-thoại) |
| **Mã nguồn (GitLab)** — `minipower-vcs-*` | Kênh | SOP MCP/git mặt `code` (`minipower-vcs-gitlab`) | [kênh vcs](src/core/docs/channels.md#vcs--kênh-mã-nguồn) |
| **Agent theo vai** — `minipower-agent-*` | Agent | Mỗi vai một agent trợ lý cho người giữ vai; đơn vị cài đặt là agent (ADR-047 QĐ-5). Agent chính điều phối theo `workflow.yaml` người đã duyệt, agent vai không gọi agent khác | [chỉ mục agent](src/agents/README.md) |
| **Docgraph** — `src/core/docgraph/` | Hạ tầng | Lập chỉ mục tài liệu dự án, phục vụ agent qua MCP (`docgraph_*`): tra theo ID, chuỗi truy vết, đánh giá ảnh hưởng, trạng thái workflow. Kiểm `docgraph:check`; tổng hợp `docs/` thành bộ bàn giao | [convention](src/core/docgraph/convention.md) |
| **Index code** — CodeGraph | Hạ tầng | Repo code đã index thì agent tra code qua MCP thay vì đọc cả file; rule `codegraph-when-indexed` do `install` gắn cho Cursor | [cli/cursor](cli/cursor/README.md) |
| [`evals/`](evals/) | Chất lượng | Bộ tiêu chí đánh giá chính repo Minipower — check không cần LLM, chạy trong CI | [evals/README.md](evals/README.md) |
| [`contracts/`](contracts/) | Tầng nền | Luật chơi chung giữa các skill và giữa repo tài liệu ↔ repo code: trace spine, điểm bàn giao H0–H6 giữa các vai, quy ước chung, bảng DOC × loại việc | [contracts/README.md](contracts/README.md) |
| [`staging/`](staging/) | Kho tạm | Kiến thức nền .NET / DDD / testing, bộ phỏng vấn kỹ thuật — **nội dung cũ viết tạm, đang rút dần thành skill/template**; dùng bằng cách `@` thẳng file trong workspace, không cần cài. *(Kho chứa tài liệu chờ chuẩn hoá — không liên quan tới "môi trường staging" của việc triển khai.)* | [staging/](staging/) |

---

## Tài liệu xây dần theo tiến trình

Minipower **không** bắt chọn chế độ dự án hay «bộ tài liệu cần» từ đầu. Mọi dự án dùng **một cấu trúc thư mục**; tài liệu được viết **trong quá trình phát triển**, đến cuối chỉ **tổng hợp lại** rồi duyệt. Chỗ chưa điền ghi vào `memory/doc-debt.md` — nợ hiện hình, trả trước khi duyệt bước bàn giao.

**Tài liệu theo tính năng.** Trong `docs/`, mỗi module một thư mục, mỗi tính năng một thư mục con chứa bộ file riêng — agent làm tính năng nào chỉ đọc bộ của tính năng đó:

```text
docs/
├── _shared/              # tài liệu dùng chung mọi vai
├── _governance/          # quy tắc riêng dự án
└── {module}/{feature}/   # br.md · uc.md · fr.md · ac.md · nfr.md · tc.md · sad.md
```

- **Tra cứu:** `docgraph` lập chỉ mục các file này; agent hỏi qua MCP theo ID thay vì mở cả tài liệu.
- **Bàn giao:** `src/core/docgraph/delivery/compile.js` gom các file lẻ thành bộ tài liệu tiêu chuẩn theo template trong `delivery/_standard/`, hoặc `delivery/{client}/` cho format và style riêng của khách; xuất Markdown, Word, Excel.
- Quy ước đầy đủ: [docgraph convention](src/core/docgraph/convention.md).

Hook `prereq-gate` chỉ **nhắc** khi thiếu tiền đề (mức khai ở `rules.json → gate_levels`). **Con người là người ra lệnh** — hệ cảnh báo, bạn xác nhận là chạy.

---

## Hướng dẫn bắt đầu

**1. Cài** — một lệnh, script hỏi thư mục / client (số + Enter). Cài **theo agent** (ADR-047 QĐ-5): agent của vai bạn giữ + skill vai đó tham chiếu + `minipower-router*` dùng chung, trừ tiền tố `rules.json → install_exclude_prefixes`. Vai lấy từ `--agents <id,…|all>`; không có cờ → `roles` trong `memory/profile.user.json` của thư mục đích (do `init` ghi); chưa có cả hai → dừng, không cài mặc định. Skill không nạp sẵn vào agent — agent gọi skill khi cần. Không tự dò IDE.

```bash
node cli/minipower.mjs install --agents business-analyst,project-manager
```

Flag (`--client`, `--target`) chỉ khi script/CI. Thêm client sau: chạy `install` lại, chọn client mới. Đổi vai → chạy lại `install`: agent / skill không còn dùng chỉ được **đề xuất gỡ**, không tự xoá. `install --check --target DIR` báo file trỏ agent lệch.

Cursor **User Rules (bắt buộc cho Agent Chat):** [cli/cursor/USER-RULES.md](cli/cursor/USER-RULES.md) — dán always-on vào Settings. File `~/.cursor/rules` do `install` ghi **không đủ** trên Cursor hiện tại (`--no-user-rules` nếu không muốn file máy).

Hook neo `src/core/hooks/` (Cursor gọi qua link `.minipower/core` → `src/core/`); dispatcher: [skill dùng chung](src/agents/README.md#skill-dùng-chung-agent-chính). Lá: symlink `src/skills/{tên}/` → `.cursor/skills/{tên}/`. Agent: link `.agents/minipower-agent-{vai}/` + file trỏ `.claude/agents/`, `.opencode/agents/`.

**2. Init dự án** — một lệnh, script hỏi từng bước (số + Enter = mặc định). Không JSON, không LLM.

Trong folder đã `install` (ví dụ `sample`):

```bash
node .minipower/bin/minipower init
```

Hoặc từ repo factory:

```bash
node cli/minipower.mjs init --target /path/toi/sample
```

`--answers file.json` chỉ cho CI/script. `init --check` soát cây đã ghi.

**3. Làm việc — một task một lá** (ADR-033 QĐ-1/QĐ-11 · ADR-043)

| Cách | Khi nào | Ví dụ |
|------|---------|--------|
| **Agent / minipower chung** | Không nhớ tên lá | Chat Agent hoặc `/minipower-router` + mô tả việc — [§ Gọi chung](#gọi-chung--tự-chọn-skill) |
| **Mô tả bằng lời** | Lá-rời (`description` kích hoạt) | *thêm cache Redis* → `minipower-backend-caching-dotnet` |
| **`/` + tên skill** | Đã cài symlink, đã biết lá | `/minipower-analyze-srs` |
| **`@` file** | Chỉ định đúng SOP | `@src/skills/minipower-analyze-srs/SKILL.md` |

Kênh MCP: **L1 đọc tự do · L3 chỉ sau bảng preview và một lần OK**. Nghề soạn nháp trong chat; `minipower-doc-publish` chỉ đạo publish, không nuốt schema MCP.

### Gọi chung — tự chọn skill

**Có.** Không cần gõ đúng tên lá. Hai lớp:

1. **Dispatcher Minipower** — `/minipower-router` hoặc câu có *minipower* / *làm gì tiếp*. Agent đọc [bảng intent → loại việc](src/skills/minipower-router/SKILL.md), triage đơn hay phức, chọn **đúng một** lá cho mỗi task; việc PHỨC → [minipower-router-plan](src/skills/minipower-router-plan/SKILL.md) lập kế hoạch, người OK rồi mới chạy.
2. **Loader Cursor** — chat Agent thường: mô tả việc; Cursor khớp `description` của skill đã symlink. Không phải runtime fan-out; độ chính xác phụ thuộc skill đã cài.

**Trước khi đọc SOP / làm việc**, agent **thông báo một dòng** rồi mới chạy (không chờ OK trừ L3 MCP hoặc đụng Git):

> Sẽ chạy **`minipower-…`** để xử lý **…**.

Hai lá cùng lúc → kế hoạch (`minipower-router-plan`), người OK rồi mới chạy; task độc lập fan-out qua harness, đích về agent chính. Agent vai không gọi agent khác; chuyển bước qua agent chính theo workflow đã duyệt. Hook `auto-routing` chỉ gắn **phase theo DOC** khi bạn `@` file DOC — không chọn lá nghề.

### Workflow theo loại việc

Mỗi công việc ở dự án đích là một thư mục `workflows/WF-yyyyMMddHHmm-slug/` với `workflow.yaml` — loại `feature` · `bugfix` · `refactor` · `research` ([khuôn](src/core/templates/TPL-workflow.yaml) · [hướng dẫn](src/core/project-skeleton/workflows/README.md)).

- **Lập kế hoạch:** agent đánh giá ảnh hưởng (`minipower-analyze-impact` · `minipower-architecture-impact`), rồi [minipower-router-plan](src/skills/minipower-router-plan/SKILL.md) ghi kế hoạch: mỗi bước một vai `owner`, đầu vào tối thiểu, tiêu chí nghiệm thu đo được.
- **Duyệt:** người duyệt `workflow.yaml` một lần; bản ghi duyệt nằm trong `approvals`.
- **Thực thi:** agent chính gọi agent vai theo từng bước, bước độc lập chạy song song. Mỗi bước để lại file `NN-step-name.md` làm bằng chứng; mỗi lần gọi ghi một dòng `runs`.
- **Chặn bằng máy:** `workflow-gate` (chưa duyệt hoặc sai vai thì chặn) · `workflow:check` · `role-write-check` (agent vai ghi ngoài vùng của mình thì báo lỗi).
- **Chỗ người duyệt:** kế hoạch · bước `review` · bước `deliver`; bước `production` luôn cần người duyệt trước khi chạy.

### Chạy test (toàn Minipower)

Node ≥ 22. Từ **gốc repo** (ủy quyền `src/core/hooks/` — catalog mọi lá):

```bash
npm test              # mọi skill lá · kho SOP · agents · hook · docgraph
npm run gen:check     # bảng generated khớp rules.json
npm run link:check    # link markdown gãy mới (ngoài baseline)
npm run check:integrity   # bộ tiêu chí chất lượng repo (evals)
npm run check         # chạy tất cả các lệnh kiểm
```

Cùng lệnh nếu đang ở `src/core/hooks/`. Chạm `rules.json` / `lib/*.js`: `npm run gen` → `npm test` → `npm run gen:check`.

Một file: `node --test test/minipower-catalog.test.js` (cwd `src/core/hooks`). Trace ID trên **dự án đích**: `npm run docgraph:check`. CI: [minipower-hooks.yml](.github/workflows/minipower-hooks.yml).

---

## Danh mục skill & cách dùng

Skill **đăng ký loader** = thư mục lá `src/skills/minipower-…` (có `SKILL.md` + `description`). Các nhóm dưới đây theo loại việc trong tên lá (ADR-047 QĐ-1); dispatcher = [`minipower-router`](src/skills/minipower-router/SKILL.md).

Hub: [toolbox](src/core/docs/hubs/toolbox.md) · [work](src/core/docs/hubs/work.md). Kênh: [channels](src/core/docs/channels.md). Skill dùng chung: [chỉ mục agent § Skill dùng chung](src/agents/README.md#skill-dùng-chung-agent-chính). Agent theo vai: [chỉ mục](src/agents/README.md) · [business-analyst](src/agents/minipower-agent-business-analyst/README.md) · [solution-architect](src/agents/minipower-agent-solution-architect/README.md) · [project-manager](src/agents/minipower-agent-project-manager/README.md) · [support](src/agents/minipower-agent-support/README.md) · [quality-control](src/agents/minipower-agent-quality-control/README.md) · [presales](src/agents/minipower-agent-presales/README.md) · [devsecops](src/agents/minipower-agent-devsecops/README.md) · [backend-developer](src/agents/minipower-agent-backend-developer/README.md) · [frontend-developer](src/agents/minipower-agent-frontend-developer/README.md) · [data-engineer](src/agents/minipower-agent-data-engineer/README.md) · [designer](src/agents/minipower-agent-designer/README.md) · [mobile-developer](src/agents/minipower-agent-mobile-developer/README.md).

### Dispatcher — `minipower-router*` · [skill dùng chung](src/agents/README.md#skill-dùng-chung-agent-chính)

| Skill | Dùng khi (gõ) | Cách dùng |
|-------|----------------|-----------|
| **[minipower-router](src/skills/minipower-router/SKILL.md)** | làm gì tiếp, chọn skill | `/minipower-router` + mô tả việc; **không** L3 hộ nghề |
| **[minipower-router-init](src/skills/minipower-router-init/SKILL.md)** | nhắc CLI init | `node cli/minipower.mjs init` (hoặc `.minipower/bin/minipower init`) |
| **[minipower-router-deliberation](src/skills/minipower-router-deliberation/SKILL.md)** | có nên làm, premise | Trước việc Full; PROCEED/RESHAPE/STOP **do người** |
| **[minipower-router-readiness](src/skills/minipower-router-readiness/SKILL.md)** | đủ chưa, trước code/test/deploy | Hỏi **một lượt** mọi thiếu; ghi nợ `doc-debt.md` |
| **[minipower-router-plan](src/skills/minipower-router-plan/SKILL.md)** | nhiều skill, nhiều bước, chia task, plan trước khi làm | Router triage PHỨC → kế hoạch có tiêu chí đo được; người OK một lần; tự kiểm ≤ 3 lần, review ≤ 3 vòng; người ký PASS |
| **[minipower-router-retro](src/skills/minipower-router-retro/SKILL.md)** | chưa tốt, sai rồi, rút kinh nghiệm, báo lỗi skill | Phân loại bài học về 4 nơi — vai (`memory/agents/{vai}/lessons.md`) · dự án (`docs/_governance/lessons.md`) · skill minipower (sổ vai + nháp GitHub Issue ẩn danh, người OK rồi mới đăng) · platform (`platform-gaps.md`); `sweep` ở retro: bài học `open` → `retired`, gom platform gap |
| **[minipower-router-model](src/skills/minipower-router-model/SKILL.md)** | chọn model, tiết kiệm token | Gợi ý bậc model theo độ phức tạp việc; chọn model đắt phải nêu lý do |
| **[minipower-router-selfcheck](src/skills/minipower-router-selfcheck/SKILL.md)** | tự kiểm theo AC, kiểm sau một bước | Đối chiếu tiêu chí, tối đa 3 lần thử, dừng theo 4 điều kiện |
| **[minipower-router-mistake](src/skills/minipower-router-mistake/SKILL.md)** | ghi nhật ký sai lầm, log lần thử | Bảng chung Lần/Tiêu chí chưa đạt/Cách xử lý/Kết quả |
| **[minipower-router-implement](src/skills/minipower-router-implement/SKILL.md)** | thực thi một task, tiết kiệm token lúc làm | Chọn model → làm → tự kiểm → ghi nhật ký khi sai |

### Biên bản họp — `minipower-meeting-*` · [skill dùng chung](src/agents/README.md#skill-dùng-chung-agent-chính) (mọi vai)

| Skill | Dùng khi (gõ) | Cách dùng |
|-------|----------------|-----------|
| **[minipower-meeting-note](src/skills/minipower-meeting-note/README.md)** | ghi biên bản, meeting note, họp khách, kickoff, sprint review | *Ghi biên bản buổi làm rõ yêu cầu chiều nay, ghi chép ở dưới* — tách quyết định → `decision-log`, câu hỏi → `open-questions`, link → `assets/links/`; việc giao PM, lá không tạo ticket |

### Khảo sát — `minipower-discovery-*` · [agent business-analyst](src/agents/minipower-agent-business-analyst/README.md)

| Skill | Dùng khi | Cách dùng |
|-------|----------|-----------|
| **[minipower-discovery-survey](src/skills/minipower-discovery-survey/SKILL.md)** | khảo sát, BRD, DOC-01…03 | *Khảo sát painpoint module X* — dừng trước FR/giá |
| **[minipower-review-business-analyst](src/skills/minipower-review-business-analyst/SKILL.md)** | QC gói khảo sát — workflow `own-discovery` | *Soi DOC-03 đã nhảy giải pháp chưa* |

### Phân tích — `minipower-analyze-*` · [agent business-analyst](src/agents/minipower-agent-business-analyst/README.md)

| Skill | Dùng khi | Cách dùng |
|-------|----------|-----------|
| **[minipower-analyze-srs](src/skills/minipower-analyze-srs/SKILL.md)** | UC, FR, BR, AC, SRS, NFR, prototype | *Viết FR luồng đặt hàng, ORD, DOC-06* |
| **[minipower-review-business-analyst](src/skills/minipower-review-business-analyst/SKILL.md)** | QC BA, trace UC→FR→AC — workflow `own-requirements` | *Review SRS ORD trước khi duyệt* |
| **[minipower-analyze-cr](src/skills/minipower-analyze-cr/SKILL.md)** | CR **nội dung** đổi FR/AC | *Soạn CR đổi ORD-FR-012* — ticket = PM |
| **[minipower-analyze-impact](src/skills/minipower-analyze-impact/SKILL.md)** | impact thay đổi, góc nghiệp vụ | *Đánh giá impact nghiệp vụ trước khi soạn CR* |

### Kiến trúc — `minipower-architecture-*` · [agent solution-architect](src/agents/minipower-agent-solution-architect/README.md)

| Skill | Dùng khi | Cách dùng |
|-------|----------|-----------|
| **[minipower-architecture-solution-lite](src/skills/minipower-architecture-solution-lite/SKILL.md)** | giải pháp mức bán, trước ký | *Phương án module cho báo giá* — không ULNL |
| **[minipower-architecture-boundary](src/skills/minipower-architecture-boundary/SKILL.md)** | ranh giới module, ownership capability/data | *Capability "quản lý hạn mức" thuộc module nào* |
| **[minipower-architecture-sad](src/skills/minipower-architecture-sad/SKILL.md)** | SAD, ADR, API (DOC-08/09/10/12) | *Viết SAD + API cho ORD* |
| **[minipower-architecture-db](src/skills/minipower-architecture-db/SKILL.md)** | ERD theo DOC-11, dữ liệu mẫu, query mẫu | *Thiết kế ERD cho feature duyệt hồ sơ* |
| **[minipower-review-solution-architect](src/skills/minipower-review-solution-architect/SKILL.md)** | QC SAD/ADR | *Soi ADR header DOC-09* |
| **[minipower-architecture-as-built](src/skills/minipower-architecture-as-built/SKILL.md)** | tiếp quản hệ cũ, legacy, CodeGraph | *Khai quật bounded context thanh toán* — người trigger |
| **[minipower-architecture-tenant-org](src/skills/minipower-architecture-tenant-org/SKILL.md)** | xếp Tenant, Org, OrgStructure | *Chi nhánh này là tenant con hay phòng ban* |
| **[minipower-architecture-impact](src/skills/minipower-architecture-impact/SKILL.md)** | impact thay đổi, góc kỹ thuật | *Đánh giá impact kỹ thuật trước khi sửa DOC-08/12* |

### Kế hoạch — `minipower-plan-*` · [agent project-manager](src/agents/minipower-agent-project-manager/README.md)

| Skill | Dùng khi | Cách dùng |
|-------|----------|-----------|
| **[minipower-plan-project](src/skills/minipower-plan-project/SKILL.md)** | WBS, Story Point, DOC-14/15 | *Lập kế hoạch từ FR must-have* — không ULNL |
| **[minipower-plan-cr-track](src/skills/minipower-plan-cr-track/SKILL.md)** | ticket CR, board | *Ghi CR-003 lên Lark/OP* — không soạn lại FR |

### Tài liệu dự án — `minipower-doc-*` · [agent project-manager](src/agents/minipower-agent-project-manager/README.md)

| Skill | Dùng khi | Cách dùng |
|-------|----------|-----------|
| **[minipower-doc-registry](src/skills/minipower-doc-registry/SKILL.md)** | registry, DOC chưa điền | *Rà registry còn thiếu gì* — nhắc, không sửa FR |
| **[minipower-doc-publish](src/skills/minipower-doc-publish/SKILL.md)** | công bố Outline/chat | *Công bố ORD-FR-012 lên Outline* → Read skill kênh, L2/L3 |

### Kiểm thử — `minipower-test-*` · [agent quality-control](src/agents/minipower-agent-quality-control/README.md)

| Skill | Dùng khi | Cách dùng |
|-------|----------|-----------|
| **[minipower-test-strategy](src/skills/minipower-test-strategy/SKILL.md)** | DOC-16, test case `{MOD}-TC-NNN`, test tự động | *Viết test case + test tự động cho ORD-AC-001* |
| **[minipower-review-quality-control](src/skills/minipower-review-quality-control/SKILL.md)** | QC test, không fake pass | *Soi suite ORD còn AC nào thiếu TC* |

### Presales — `minipower-presales-*` · [agent presales](src/agents/minipower-agent-presales/README.md)

| Skill | Dùng khi | Cách dùng |
|-------|----------|-----------|
| **[minipower-presales-estimation-ulnl](src/skills/minipower-presales-estimation-ulnl/SKILL.md)** | MH, mã loại, trước ký | Số đếm được → máy `classify`/`sumMH`. Không khảo sát lại |
| **[minipower-presales-quotation](src/skills/minipower-presales-quotation/SKILL.md)** | MD, buffer, ROM, tờ giá | Đọc `estimate-v1.0.json`; `rate_md` local không commit |

### Vận hành — `minipower-ops-*` · [agent devsecops](src/agents/minipower-agent-devsecops/README.md)

| Skill | Dùng khi | Cách dùng |
|-------|----------|-----------|
| **[minipower-ops-metrics](src/skills/minipower-ops-metrics/README.md)** | Grafana, Prometheus, spike | *Lấy panel 6h job X* |
| **[minipower-ops-deploy](src/skills/minipower-ops-deploy/README.md)** | DOC-17, cutover | *Soạn runbook deploy staging* |
| **[minipower-ops-incident](src/skills/minipower-ops-incident/README.md)** | SEV, postmortem | *Ghi incident SEV2 + postmortem* |
| **[minipower-review-devsecops](src/skills/minipower-review-devsecops/README.md)** | bảo mật thiết kế DOC-08/11/12 | *Soát bảo mật thiết kế API spec ORD* |

### Backend .NET — `minipower-backend-*` · [agent backend-developer](src/agents/minipower-agent-backend-developer/README.md)

Lá-rời: **mô tả việc**. Provider/pattern con chỉ đọc khi skill cha gọi. Cài: [backend § Cài vào Cursor](src/agents/minipower-agent-backend-developer/README.md#cài-vào-cursor).

| Skill | Dùng khi | Cách dùng |
|-------|----------|-----------|
| **[minipower-backend-scaffold-dotnet](src/skills/minipower-backend-scaffold-dotnet/README.md)** | solution mới | *Scaffold backend Product=Acme* |
| **[minipower-backend-architecture-dotnet](src/skills/minipower-backend-architecture-dotnet/README.md)** | layer DDD, ArchUnit | *Thêm use case cắt dọc 5 layer* |
| **[minipower-backend-convention-dotnet](src/skills/minipower-backend-convention-dotnet/README.md)** | viết/sửa C# | Đi kèm mọi lá backend |
| **[minipower-backend-authentication-dotnet](src/skills/minipower-backend-authentication-dotnet/README.md)** | JWT, API Key, Cognito | *Bật Bearer cho API* |
| **[minipower-backend-caching-dotnet](src/skills/minipower-backend-caching-dotnet/README.md)** | Redis / memory cache | *Thêm cache Redis service đơn hàng* |
| **[minipower-backend-entityframework-dotnet](src/skills/minipower-backend-entityframework-dotnet/README.md)** | EF, multitenancy, migration, auto migrate Host | *Init CoreDbContext hybrid tenant* · *Tạo migration AddOrderStatus cho AppDbContext* |
| **[minipower-backend-swashbuckle-dotnet](src/skills/minipower-backend-swashbuckle-dotnet/README.md)** | Swagger | *Bọc BaseResponse + JWT trên Swagger* |
| **[minipower-backend-observability-dotnet](src/skills/minipower-backend-observability-dotnet/README.md)** | OTEL, `/health/*`, Prometheus, Grafana | *Onboard metric service X* · *Bật OTLP + enrich* · *Thêm readiness Redis + SQL* |
| **[minipower-backend-notification-dotnet](src/skills/minipower-backend-notification-dotnet/README.md)** | email SMTP | *Gửi mail transactional Mailkit* |
| **[minipower-backend-blobstoring-dotnet](src/skills/minipower-backend-blobstoring-dotnet/README.md)** | MinIO / filesystem | *Upload chứng từ MinIO* |
| **[minipower-backend-realtime-dotnet](src/skills/minipower-backend-realtime-dotnet/README.md)** | SignalR | *AddCoreRealtime + Redis backplane* |
| **[minipower-backend-tenants-dotnet](src/skills/minipower-backend-tenants-dotnet/README.md)** | catalog tenant `Platform.Tenants` | *Thêm tenant cha-con, chuỗi kết nối tenant* |
| **[minipower-backend-orgs-dotnet](src/skills/minipower-backend-orgs-dotnet/README.md)** | catalog org `Platform.Orgs` | *Thêm người bán trên hóa đơn, header X-Org-Id* |
| **[minipower-backend-orgstructure-dotnet](src/skills/minipower-backend-orgstructure-dotnet/README.md)** | cây tổ chức `Platform.OrgStructure` | *Thêm phòng ban, gán PositionId cho user* |
| **[minipower-review-backend-developer-dotnet](src/skills/minipower-review-backend-developer-dotnet/README.md)** | review PR C# | *Review diff trước khi mở MR* |
| **[minipower-backend-plan-dotnet](src/skills/minipower-backend-plan-dotnet/README.md)** | input kỹ thuật cho PM lập WBS | *Breakdown kỹ thuật backend cho module BILLING theo BILL-FR-021* |

### Frontend React — `minipower-frontend-*` · [agent frontend-developer](src/agents/minipower-agent-frontend-developer/README.md)

Lá-rời theo kit `@platform/core`: **mô tả việc**. Pattern con chỉ đọc khi skill cha gọi. Cài: [frontend § Cài vào Cursor](src/agents/minipower-agent-frontend-developer/README.md#cài-vào-cursor).

| Skill | Dùng khi | Cách dùng |
|-------|----------|-----------|
| **[minipower-frontend-scaffold-react](src/skills/minipower-frontend-scaffold-react/README.md)** | app mới, gắn kit, mount module kit | *Dựng frontend Acme, kit link file:* |
| **[minipower-frontend-architecture-react](src/skills/minipower-frontend-architecture-react/README.md)** | feature mới, đặt file, lint R1–R7 | *Thêm feature Employee cắt dọc* |
| **[minipower-frontend-convention-react](src/skills/minipower-frontend-convention-react/README.md)** | viết/sửa TS/React | Đi kèm mọi lá frontend |
| **[minipower-frontend-api-react](src/skills/minipower-frontend-api-react/README.md)** | `call*`, list params, mock, Bearer | *Nối v1/hrm/employees theo DOC-12* |
| **[minipower-frontend-form-react](src/skills/minipower-frontend-form-react/README.md)** | Zod + react-hook-form | *Thêm trường ngày vào làm + phòng ban* |
| **[minipower-frontend-crud-react](src/skills/minipower-frontend-crud-react/README.md)** | danh sách / tạo-sửa / chi tiết | *Màn Employee theo route* |
| **[minipower-frontend-navigation-react](src/skills/minipower-frontend-navigation-react/README.md)** | route, bridge, menu, quyền | *Gắn route + menu lọc quyền* |
| **[minipower-frontend-customization-react](src/skills/minipower-frontend-customization-react/README.md)** | tuỳ biến page kit không fork | *RoleListPage nối API thật* |
| **[minipower-review-frontend-developer-react](src/skills/minipower-review-frontend-developer-react/README.md)** | review PR TS/React | *Review diff frontend so với develop* |
| **[minipower-frontend-plan-react](src/skills/minipower-frontend-plan-react/README.md)** | input kỹ thuật cho PM lập WBS | *Breakdown kỹ thuật frontend cho module HRM theo HRM-UC-003* |

### Prototype thiết kế — `minipower-design-*` · [agent designer](src/agents/minipower-agent-designer/README.md)

| Skill | Dùng khi | Cách dùng |
|-------|----------|-----------|
| **[minipower-design-prototype-react](src/skills/minipower-design-prototype-react/README.md)** | prototype, wireframe, demo luồng UC trước khi code | *Dựng màn danh sách + chi tiết hồ sơ cho UC HSO-UC-002, đủ trạng thái rỗng/tải/lỗi/không quyền* — không đụng code thật |

### Toolbox — `minipower-toolbox-*` · [hub](src/core/docs/hubs/toolbox.md) (chỉ repo minipower)

| Skill | Dùng khi | Cách dùng |
|-------|----------|-----------|
| **[minipower-toolbox-skill-author](src/skills/minipower-toolbox-skill-author/README.md)** | viết/soát skill lá | *Tạo skill gửi email đúng chuẩn minipower* |
| **[minipower-toolbox-backlog](src/skills/minipower-toolbox-backlog/README.md)** | backlog của chính repo minipower | *Ghi ý tưởng này thành issue cho minipower* |

### Work — `minipower-work-*` · [hub](src/core/docs/hubs/work.md) (nghiệp vụ, không gắn vai)

Tầng trên lá kênh `tasks`. Không một tên trường, trạng thái hay dự án nào nằm trong lá `minipower-work-*` — tất cả đọc từ `memory/tasks-config/` của workspace ([ADR-046](issues/archive/ADR-046-2026-11-15-tang-nghiep-vu-work-tren-la-kenh-tasks.md)).

| Skill | Khi nào | Prompt mẫu |
|-------|---------|------------|
| **[minipower-work-profile](src/skills/minipower-work-profile/README.md)** | chưa có cấu hình, board đổi, sửa bằng lời | *Dựng cấu hình cho board của đội* · *Thêm X vào đội DEV* |
| **[minipower-work-desk](src/skills/minipower-work-desk/README.md)** | tạo · sửa · chuyển trạng thái · bình luận · đóng ticket | *Chuyển ticket này sang review* — chặn nhảy cóc, lùi bước phải nêu lý do |
| **[minipower-work-status](src/skills/minipower-work-status/README.md)** | "đang có chuyện gì" | *Tiến độ dự án X đến đâu* · *Việc của tôi tuần này* |
| **[minipower-work-report](src/skills/minipower-work-report/README.md)** | báo cáo ngắn theo nhịp | *Báo cáo tiến độ hôm nay* |

### Kênh MCP

| Skill | Mặt profile | Dùng khi | Cách dùng |
|-------|-------------|----------|-----------|
| **[minipower-docs-outline](src/skills/minipower-docs-outline/README.md)** | `docs=outline` | wiki Outline, publish | L1 đọc · L3 publish/migrate một bảng |
| **[minipower-tasks-openproject](src/skills/minipower-tasks-openproject/README.md)** | `tasks=openproject` | work package OpenProject | connect MCP · L1 search · L3 nếu có tool ghi |
| **[minipower-tasks-lark](src/skills/minipower-tasks-lark/README.md)** | `tasks=lark` | tasklist Lark | L1 list · L3 nếu MCP có tool ghi |
| **[minipower-tasks-github](src/skills/minipower-tasks-github/README.md)** | `tasks=github` | GitHub Issue, nhãn, board | L1 đọc · L3 ghi sau OK; repo từ `git remote` |
| **[minipower-chat-lark](src/skills/minipower-chat-lark/README.md)** | `chat=lark` | tin nhóm, nhắc việc | L1 đọc · L3 gửi sau OK |
| **[minipower-vcs-gitlab](src/skills/minipower-vcs-gitlab/README.md)** | `code=gitlab` | MR, pipeline | L1 search · L3 MR/comment; commit sau preview |

`tasks=none` → việc theo dõi bằng `workflows/` (bước + `status`). `docs=local` → git `docs/`. Bảng đủ: [channels.md](src/core/docs/channels.md).

### Gate & cross-cut (lá `minipower-router*` + lá theo loại việc)

| File | Vai |
|------|-----|
| [survey](src/skills/minipower-discovery-survey/SKILL.md) · [srs](src/skills/minipower-analyze-srs/SKILL.md) · [sad](src/skills/minipower-architecture-sad/SKILL.md) | SOP khảo sát, SRS, SAD |
| [plan-project](src/skills/minipower-plan-project/SKILL.md) · [ops-deploy](src/skills/minipower-ops-deploy/SKILL.md) · [analyze-cr](src/skills/minipower-analyze-cr/SKILL.md) | Kế hoạch · deploy · CR nội dung |
| [deliberation](src/skills/minipower-router-deliberation/SKILL.md) · [readiness](src/skills/minipower-router-readiness/SKILL.md) · [plan](src/skills/minipower-router-plan/SKILL.md) | Gate mềm · kế hoạch nhiều task |
| [parallel-work](src/core/docs/parallel-work.md) | Fan-out = pipeline theo module, hoặc task độc lập của kế hoạch đã OK (harness, Minipower không viết runtime) |
| [as-built](src/skills/minipower-architecture-as-built/SKILL.md) | Tiếp quản hệ cũ / legacy |
| `minipower-review-*` theo vai | QC — người ký |

---

## Cấu trúc thư mục

Repo tổ chức theo **skill lá phẳng** (nhóm theo loại việc trong tên, không theo thư mục — ADR-047 QĐ-1), **hạ tầng** dùng chung, **tầng nền** (luật chơi chung, đọc trực tiếp, không cần cài) và một **kho tạm** (nội dung cũ viết tạm, rút dần thành skill/template — chỉ rút, không nạp):

```text
minipower/
├── src/                   # gốc plugin Claude Code
│   ├── .claude-plugin/    # plugin.json
│   ├── skills/            # mọi skill lá, phẳng: minipower-{loại-việc}-{capability}[-{stack}]
│   ├── core/              # hạ tầng: hooks/ · docgraph/ · lib/ · rules/
│   │                      #   templates/ (TPL + DOC-*) · docs/ (+ hubs/) · *-skeleton/
│   └── agents/            # 12 agent theo vai minipower-agent-{vai}/ (AGENT.md · README.md · CHANGELOG.md)
├── cli/                   # minipower install / init + fragment IDE
├── contracts/ · issues/   # tầng nền — issues/WRK-NNN-slug/ gắn GitHub Issue
├── evals/                 # check toàn vẹn repo
├── release-notes/         # mỗi lần phát hành một file vX.Y.Z.md
└── staging/               # kho tạm
```

Nguyên tắc tổ chức:

- **Tên theo loại việc (ADR-047 QĐ-1):** `minipower` là thương hiệu; đoạn thứ hai là loại việc. Skill lá: `minipower-{loại-việc}-{capability}[-{stack}]`; review theo vai `minipower-review-{vai}[-{stack}]`; agent `minipower-agent-{vai}` (đợt 4).
- **Mỗi thư mục một vai:** `SKILL.md` viết cho agent (quy tắc, workflow); `README.md` viết cho người (hướng dẫn, bảng tra). Lá mới chỉ tạo khi đã có skill thật.
- **Nguồn chân lý duy nhất:** các bảng routing/phase trong tài liệu được **sinh tự động** từ [`src/core/hooks/lib/rules.json`](src/core/hooks/lib/rules.json) — sửa rules rồi chạy `npm run gen`, không sửa tay vùng generated.

---

## Liên kết nhanh

- [Danh mục skill & cách dùng](#danh-mục-skill--cách-dùng) · [Tutorial tài liệu](src/core/docs/tutorial.md) · [Gọi chung](#gọi-chung--tự-chọn-skill) · [Chạy test](#chạy-test-toàn-minipower) · [Release note](release-notes/v2.0.0.md) · [dispatcher SKILL](src/skills/minipower-router/SKILL.md) · [TPL](src/core/templates/README.md)
- [skill dùng chung](src/agents/README.md#skill-dùng-chung-agent-chính) · [toolbox](src/core/docs/hubs/toolbox.md) · [work](src/core/docs/hubs/work.md) · [agent theo vai](src/agents/README.md)
- [business-analyst](src/agents/minipower-agent-business-analyst/README.md) · [solution-architect](src/agents/minipower-agent-solution-architect/README.md) · [project-manager](src/agents/minipower-agent-project-manager/README.md) · [support](src/agents/minipower-agent-support/README.md) · [quality-control](src/agents/minipower-agent-quality-control/README.md) · [presales](src/agents/minipower-agent-presales/README.md)
- [backend-developer](src/agents/minipower-agent-backend-developer/README.md) · [frontend-developer](src/agents/minipower-agent-frontend-developer/README.md) · [devsecops](src/agents/minipower-agent-devsecops/README.md) · [data-engineer](src/agents/minipower-agent-data-engineer/README.md) · [designer](src/agents/minipower-agent-designer/README.md) · [mobile-developer](src/agents/minipower-agent-mobile-developer/README.md)
- [kênh](src/core/docs/channels.md): [docs](src/core/docs/channels.md#docs--kênh-tài-liệu) · [tasks](src/core/docs/channels.md#tasks--kênh-quản-lý-việc) · [chat](src/core/docs/channels.md#chat--kênh-hội-thoại) · [vcs](src/core/docs/channels.md#vcs--kênh-mã-nguồn)
- [contracts](contracts/README.md) · [staging](staging/) · [interview](staging/interview/)
