---
name: minipower-router
description: Triage intent Minipower đơn / phức, gợi ý lá + agent cho mỗi task. Dùng khi làm gì tiếp, chọn skill, chọn agent, dispatcher — không gọi MCP L3; agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt.
metadata:
  workflow: github
  version: 1.7.0
---

# minipower-router

Dispatcher, không orchestrator runtime. **Route = LLM** (ADR-034 QĐ-4). Keyword [`intent-dispatch.js`](../../core/lib/intent-dispatch.js) chỉ gợi ý / test vàng — *Khởi tạo dự án sample* → lá init **để nhắc CLI**, không để LLM ghi profile.

## Triage — đơn hay phức

Trước khi chọn lá, hỏi một câu: **một lá trong catalog có phủ trọn yêu cầu không?** Có → **ĐƠN**, đi thẳng theo § Cách chọn lá. Không → **PHỨC**, mở [minipower-router-plan](../minipower-router-plan/SKILL.md) lập kế hoạch.

| | Dấu hiệu PHỨC (gặp một là đủ) | Ví dụ |
|---|---|---|
| a | Chạm ≥ 2 capability hoặc ≥ 2 loại việc | FR (analyze) + code (backend) |
| b | Có từ nối chuỗi | *rồi · sau đó · và review · cuối cùng · xong thì* |
| c | Đầu ra ≥ 2 artifact khác loại | DOC + code |
| d | Đã là tầng Full | module mới, DOC mới |
| e | `matchIntents` gợi ý ≥ 2 lá | tín hiệu gợi ý, không phải verdict |

**Không chắc → PHỨC** — kế hoạch ba dòng rẻ hơn bỏ sót một lá. Người gạt *"không cần plan"* → đi thẳng lá đầu, nhắc một dòng phần việc còn lại. Sau khi người OK kế hoạch, mỗi task là một lượt chọn lá như dưới, thêm nhãn `(task n/N)`.

**Tín hiệu thực thi ngắn (#27):** prompt ngắn xác nhận thực thi ("ok", "làm đi", "bắt đầu"…) cho context PHỨC mà session chưa có workflow → hỏi xác nhận tạo workflow, không tự thực thi. Hook `triage-gate` nhắc (level `suggest`).

## Cách chọn lá

1. Đọc catalog lá đã cài (`minipower-*`, `name:` trong SKILL.md).
2. LLM chọn **đúng một** lá **cho mỗi task** (đúng loại việc + đúng capability). Không bịa tên.
3. Gợi ý **agent** của lá đó theo § Lá → agent — một dòng: `minipower-agent-…`, hoặc *agent chính* / *nhiều vai* / *agent khung*.
4. **Thông báo rồi mới đọc SOP:**

   `Sẽ chạy \`minipower-…\` để xử lý {việc}.`

5. Việc PHỨC (§ Triage): kế hoạch `workflow.yaml` theo [minipower-router-plan](../minipower-router-plan/SKILL.md), **chờ người duyệt** rồi mới làm. Agent vai không gọi agent khác; chuyển bước qua agent chính theo workflow đã duyệt. Không L3 hộ nghề.

Hai lá ngang nhau → hỏi người.

Bảng dưới là **gợi ý loại việc** khi LLM định hướng, không phải matcher máy thay bước 2.

## Gợi ý loại việc (một task = một lá)

| Intent (gõ) | Loại việc / skill |
|---|---|
| init project, khởi tạo | `minipower-router-init` |
| premise, có nên làm, nghị luận | `minipower-router-deliberation` |
| soát tiền đề trước code/test/deploy | `minipower-router-readiness` |
| lập kế hoạch nhiều skill, chia task, plan trước khi làm | `minipower-router-plan` |
| chưa tốt, sai rồi, rút kinh nghiệm, báo lỗi skill | `minipower-router-retro` |
| khảo sát, DOC-01/02/03, painpoint | `minipower-discovery-*` |
| UC FR BR AC SRS NFR CR nội dung | `minipower-analyze-*` |
| SAD ADR API data integration giải pháp bán SOL | `minipower-architecture-*` |
| WBS kế hoạch rủi ro ticket CR | `minipower-plan-*` |
| registry họp nhắc thiếu publish chỉ đạo kênh | `minipower-doc-*` |
| test strategy, test case TC, autotest | `minipower-test-*` |
| DOC-17 deploy incident metrics | `minipower-ops-*` |
| báo giá ULNL estimate quotation trước ký | `minipower-presales-*` |
| Outline wiki publish docs | `minipower-docs-*` |
| tiến độ, việc của tôi, việc của đội, báo cáo định kỳ, chuyển trạng thái ticket | `minipower-work-*` |
| task Lark / OpenProject — gọi MCP, kết nối | `minipower-tasks-*` |
| tin nhắn Slack/Lark | `minipower-chat-*` |
| MR GitLab commit push | `minipower-vcs-*` |
| code .NET Jarvis | `minipower-backend-*` |
| code React kit `@platform/core` | `minipower-frontend-*` |
| as-built / tiếp quản hệ cũ | `minipower-architecture-as-built` |
| review, soát chất lượng artifact trước khi duyệt | `minipower-review-*` — lá của vai chủ artifact |

Thiếu input tối thiểu của lá → **hỏi một lượt**, không bịa, không làm hộ lá trước (QĐ-19).

## Lá → agent

Agent sở hữu lá suy từ skill của vai (`rules.json → roles[].skills`) + skill tuỳ chọn khớp provider trong `memory/profile.json` (`roles[].skills_optional`) + dùng chung `minipower-router*`, `minipower-meeting-note` (`agent_shared_prefixes`) — hàm `agentForSkill`: một vai → agent đó · lá nhiều vai → vai có trong `memory/profile.user.json → roles` của người ngồi máy; vẫn nhiều hoặc không có → hỏi người · lá dùng chung → agent chính tự chạy. Việc của vai chưa có skill (prototype → designer, app mobile → mobile-developer, pipeline dữ liệu → data-engineer) → gợi ý agent khung: agent làm theo phần lời `AGENT.md` và hỏi người.

Gọi agent vai làm subagent **chỉ trong workflow đã duyệt**, kể cả việc một bước: hook `workflow-gate` chặn lần gọi khi chưa có `workflow.yaml` approved / running có `approvals`, hoặc dòng `runs` mới nhất không phải vai đó. Việc ĐƠN không mở workflow → agent chính đọc SOP lá và làm như cũ.

<!-- BEGIN generated: router-agents (nguồn: hooks/lib/rules.json — chạy `npm run gen`) -->

| Agent | Lá riêng của vai | Lá nhiều vai (chọn theo vai người / hỏi) |
|-------|------------------|------------------------------------------|
| `minipower-agent-presales` | `minipower-architecture-solution-lite` · `minipower-presales-estimation-ulnl` · `minipower-presales-quotation` | `minipower-discovery-survey` · `minipower-docs-outline` |
| `minipower-agent-business-analyst` | `minipower-analyze-srs` · `minipower-analyze-cr` · `minipower-review-business-analyst` | `minipower-discovery-survey` · `minipower-analyze-impact` · `minipower-docs-outline` |
| `minipower-agent-designer` | `minipower-design-prototype-react` | — |
| `minipower-agent-project-manager` | `minipower-plan-project` · `minipower-plan-cr-track` · `minipower-doc-registry` · `minipower-doc-publish` · `minipower-work-desk` (chưa cài) · `minipower-work-status` (chưa cài) · `minipower-work-report` (chưa cài) · `minipower-work-profile` (chưa cài) | `minipower-tasks-openproject` · `minipower-tasks-lark` · `minipower-tasks-github` · `minipower-chat-lark` · `minipower-docs-outline` |
| `minipower-agent-solution-architect` | `minipower-architecture-boundary` · `minipower-architecture-sad` · `minipower-architecture-db` · `minipower-architecture-tenant-org` · `minipower-architecture-as-built` · `minipower-architecture-impact` · `minipower-review-solution-architect` | `minipower-backend-architecture-dotnet` · `minipower-frontend-architecture-react` · `minipower-docs-outline` |
| `minipower-agent-backend-developer` | `minipower-backend-plan-dotnet` · `minipower-backend-scaffold-dotnet` · `minipower-backend-convention-dotnet` · `minipower-backend-authentication-dotnet` · `minipower-backend-tenants-dotnet` · `minipower-backend-orgs-dotnet` · `minipower-backend-orgstructure-dotnet` · `minipower-backend-caching-dotnet` · `minipower-backend-blobstoring-dotnet` · `minipower-backend-notification-dotnet` · `minipower-backend-realtime-dotnet` · `minipower-backend-observability-dotnet` · `minipower-backend-swashbuckle-dotnet` · `minipower-review-backend-developer-dotnet` | `minipower-backend-architecture-dotnet` · `minipower-backend-entityframework-dotnet` · `minipower-vcs-gitlab` |
| `minipower-agent-frontend-developer` | `minipower-frontend-plan-react` · `minipower-frontend-scaffold-react` · `minipower-frontend-convention-react` · `minipower-frontend-api-react` · `minipower-frontend-crud-react` · `minipower-frontend-form-react` · `minipower-frontend-navigation-react` · `minipower-frontend-customization-react` · `minipower-review-frontend-developer-react` | `minipower-frontend-architecture-react` · `minipower-vcs-gitlab` |
| `minipower-agent-mobile-developer` | chưa có skill — agent khung | — |
| `minipower-agent-data-engineer` | chưa có skill — agent khung | — |
| `minipower-agent-quality-control` | `minipower-test-strategy` · `minipower-review-quality-control` | — |
| `minipower-agent-devsecops` | `minipower-ops-deploy` · `minipower-ops-metrics` · `minipower-review-devsecops` | `minipower-ops-incident` · `minipower-backend-entityframework-dotnet` · `minipower-vcs-gitlab` |
| `minipower-agent-support` | — | `minipower-ops-incident` · `minipower-analyze-impact` · `minipower-docs-outline` · `minipower-tasks-openproject` · `minipower-tasks-lark` · `minipower-tasks-github` · `minipower-chat-lark` |
| agent chính | `minipower-router*` · `minipower-meeting-note*` — dùng chung, không gọi agent vai | — |

<!-- END generated: router-agents -->

## Gọi chung

Người không cần nhớ tên lá. Prompt kiểu *minipower* · *làm gì tiếp* · mô tả việc trong Agent là đủ.

1. LLM map việc → **một** lá catalog cho mỗi task (bảng gợi ý chỉ định hướng; nhiều task → § Triage) + agent của lá (§ Lá → agent).
2. **Thông báo** — một dòng `Sẽ chạy \`minipower-…\` để xử lý {việc}.`
3. Đọc `SKILL.md` của đúng lá. Agent vai không gọi agent khác; chuyển bước qua agent chính theo workflow đã duyệt. Không L3 hộ nghề.

Loader Cursor có thể tự gắn lá theo `description`; dispatcher vẫn khuyến nghị bước 2.

## Phân tầng công việc (micro / light / full)

**Chi phí tương xứng:** không phải việc nào cũng qua đủ gate. Trước khi áp workflow, tự phân tầng — **hook chỉ đoán bề mặt prompt, verdict cuối là của bạn**. **Hook hỗ trợ triage (#23) — chỉ ƯỚC LƯỢNG, chốt lại sau khi có kế hoạch (#70):**
- `auto-routing`: ngoài map DOC→phase (có sẵn), nay **bắt cả keyword intent** từ [`intent-match.js`](../../core/hooks/lib/intent-match.js) khi prompt không nhắc DOC/file. ≥ 2 skills hoặc từ nối chuỗi → chèn tín hiệu PHỨC + nhắc `minipower-router-plan`.
- `triage-gate`: chạy sau auto-routing. Prompt có intent nhưng **chưa phân tầng** (thiếu `Phase:` và `@minipower-router`) → chèn context nhắc triage. ≥ 2 intents / từ nối chuỗi → **BẮT BUỘC lập kế hoạch**. Tín hiệu micro bề mặt → bỏ qua. `BYPASS` thoát được. Gate mềm (chèn context, không block).

### Phiếu chấm — thay phép thử bằng lời (#70)

Chấm **công việc đã xác định**, không chấm **câu yêu cầu**: số intent khớp và độ dài prompt không còn là căn cứ — "sửa 1 dòng trong `contracts/handoff.md`" ngắn mà là việc lớn (cam kết chung, ≥ 4 nơi dựa vào), issue mô tả kỹ một lỗi 1 dòng thì dài mà là việc nhỏ. Yêu cầu ngắn ("ok làm đi") → truy ngược đủ *việc gì · chạm đâu · ai làm · ghi vào đâu* rồi mới chấm; chưa đủ ⇒ dừng, hỏi người. Mốc + trọng số là SSOT ở [`rules.json → complexity`](../../core/hooks/lib/rules.json), không chép lại nơi khác.

| # | Câu hỏi | Đếm gì | 0 | 1 | 2 | 3 |
|---|---|---|---|---|---|---|
| 1 | `decisions` — mấy quyết định độc lập / mấy vai | số vùng = số vai + số module | ≤ 2 vùng | ≥ 3 vùng | — | — |
| 2 | `blast` — làm sai thì mấy chỗ hỏng theo | số nơi dựa vào (inbound link + vai tiêu thụ) | 0 | 1 | 2–3 | ≥ 4 |
| 3 | `novelty` — việc mới hay đã có khuôn | lớp | sửa câu chữ | điền khuôn sẵn có | thêm mục vào file sẵn có | artifact / module / ADR mới |
| 5 | `clarity` — đầu vào đủ rõ chưa | số điểm còn phải chốt (prereq thiếu + TBD + câu hỏi mở) | 0 | 1 | 2–3 | ≥ 4 |

**Điểm duyệt** = tổng bốn câu (0–10) → **micro ≤ 2 · light 3–6 · full ≥ 7**; hạng model thêm câu 6 ở [minipower-router-model](../minipower-router-model/SKILL.md). **Sàn — chỉ NÂNG, không cộng điểm** (cộng cho thứ tích luỹ được, đặt sàn cho thứ không tích luỹ): chạm `contracts/**` · `docs/_shared/adr/**` → **full** · bước `gate: deliver` / `production` → **full** · ghi mã nguồn (`.js .mjs .cjs .ts .cs`) → không bao giờ **micro** · `discovery` scope mới · `change-control` → **full**. Lệnh (dự án khách, sau khi có kế hoạch): `node .minipower/core/hooks/bin/complexity.js workflows/WF-…/workflow.yaml` — vector từng bước + tổng, kèm `thresholds unit=`. **Chưa được kiểm:** bộ mốc hiệu chỉnh trên 24 ca ở **cấp issue** (20 full + 4 light, **0 ca micro** — bậc micro là số đặt cho chạy được); chấm **từng bước** cho vector thấp hơn chấm cả bó nên chỉ là ước lượng, lệnh tự in cảnh báo lệch đơn vị. Không chắc micro hay light → chọn **light**. Mỗi ca đã quyết ghi một dòng vào `memory/complexity-casebook.jsonl` kèm **cả kết luận máy lẫn kết luận người** — thiếu cột người chọn thì sổ vô dụng cho việc hiệu chỉnh.

| Gate | Micro | Light | Full |
|------|:---:|:---:|:---:|
| Ví dụ | typo, format, đổi version, thêm 1 dòng đã soạn | sửa/thêm 1 FR, cập nhật 1 section | module/DOC mới, đổi kiến trúc |
| Khai `Phase:` | không cần | ✅ | ✅ |
| Token-guard scope (Phase+Module+DOC) | bỏ qua | ✅ | ✅ |
| [minipower-router-deliberation](../minipower-router-deliberation/SKILL.md) Premise Check | ❌ | ❌ | ✅ |
| `minipower-review-*` theo vai (`review:plan --level`) | ❌ | ⚠ khuyến nghị — vai chủ (`light`) | ✅ vai chủ + vai tiêu thụ (`full`), người ký |
| `decision-log.md` | ❌ | chỉ khi có quyết định thật | ✅ |
| Verdict / kết luận gate (PROCEED · đạt) | ❌ | ❌ | ✅ |

## Cursor — hooks (`profile-guard`, …)

`minipower install --client cursor` ghi `.cursor/hooks.json` gọi:

`node .minipower/core/hooks/bin/*.js`

**`.minipower/core` là link tới `src/core/` của repo minipower** (có `hooks/`, `lib/`, `templates/`) — CLI tạo cùng lúc ghi `.cursor/hooks.json`. Thư mục lá trong `.cursor/skills/` chỉ chứa skill, không chứa hook.

Kiểm tra: `test -f .minipower/core/hooks/bin/profile-guard.js`.

Hướng dẫn người: [README.md](README.md) · [cli/cursor/README.md](../../../cli/cursor/README.md).
