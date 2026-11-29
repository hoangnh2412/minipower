---
name: minipower-router
description: Phân loại intent Minipower, triage đơn hay phức, rồi gợi ý đúng một lá cho mỗi task. Dùng khi làm gì tiếp, chọn skill, dispatcher, không biết mở pack nào — không tự gọi MCP L3, không agent bàn giao agent.
metadata:
  workflow: github
  version: 1.3.0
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

## Cách chọn lá

1. Đọc catalog lá đã cài (`minipower-*`, `name:` trong SKILL.md).
2. LLM chọn **đúng một** lá **cho mỗi task** (đúng loại việc + đúng capability). Không bịa tên.
3. **Thông báo rồi mới đọc SOP:**

   `Sẽ chạy \`minipower-…\` để xử lý {việc}.`

4. Việc PHỨC (§ Triage): kế hoạch theo [minipower-router-plan](../minipower-router-plan/SKILL.md), **chờ người OK** rồi mới làm. Không agent bàn giao agent; task độc lập fan-out theo kế hoạch người đã OK, đích về agent chính. Không L3 hộ nghề.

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
| UC FR BR AC SRS NFR prototype CR nội dung | `minipower-analyze-*` |
| SAD ADR API data integration giải pháp bán SOL | `minipower-architecture-*` |
| WBS kế hoạch rủi ro ticket CR | `minipower-plan-*` |
| registry họp nhắc thiếu publish chỉ đạo kênh | `minipower-doc-*` |
| test strategy TEST autotest | `minipower-test-*` |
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

## Gọi chung

Người không cần nhớ tên lá. Prompt kiểu *minipower* · *làm gì tiếp* · mô tả việc trong Agent là đủ.

1. LLM map việc → **một** lá catalog cho mỗi task (bảng gợi ý chỉ định hướng; nhiều task → § Triage).
2. **Thông báo** — một dòng `Sẽ chạy \`minipower-…\` để xử lý {việc}.`
3. Đọc `SKILL.md` của đúng lá. Không agent bàn giao agent. Không L3 hộ nghề.

Loader Cursor có thể tự gắn lá theo `description`; dispatcher vẫn khuyến nghị bước 2.

## Phân tầng công việc (micro / light / full)

**Chi phí tương xứng:** không phải việc nào cũng qua đủ gate. Trước khi áp workflow, tự phân tầng — **hook token-guard đã hạ cảnh báo cho micro rõ ràng và có thể tiêm gợi ý "[Minipower tier]"; nhưng verdict cuối là của bạn** (hook chỉ đoán bề mặt).

**Phép thử:** *việc này có đổi nội dung/quyết định, hay ảnh hưởng DOC khác không?* Không → micro. Đổi nội dung trong DOC đã có → light. Cấu trúc/quyết định mới → full.

| Gate | Micro | Light | Full |
|------|:---:|:---:|:---:|
| Ví dụ | typo, format, đổi version, thêm 1 dòng đã soạn | sửa/thêm 1 FR, cập nhật 1 section | module/DOC mới, đổi kiến trúc |
| Khai `Phase:` | không cần | ✅ | ✅ |
| Token-guard scope (Phase+Module+DOC) | bỏ qua | ✅ | ✅ |
| [minipower-router-deliberation](../minipower-router-deliberation/SKILL.md) Premise Check | ❌ | ❌ | ✅ |
| `minipower-review-*` theo vai | ❌ | ⚠ khuyến nghị | ✅ (người ký) |
| `decision-log.md` | ❌ | chỉ khi có quyết định thật | ✅ |
| Verdict gate (PROCEED/PASS) | ❌ | ❌ | ✅ |

**Ràng buộc cứng — không tầng nào phá được:**
- `discovery` (scope dự án mới) và `change-control` (mở CR) **luôn Full**.
- Không chắc micro hay light → chọn **light** (an toàn hơn: micro sai bỏ mất gate).

## Cursor — hooks (`profile-guard`, …)

`minipower install --client cursor` ghi `.cursor/hooks.json` gọi:

`node .minipower/core/hooks/bin/*.js`

**`.minipower/core` là link tới `src/core/` của repo minipower** (có `hooks/`, `lib/`, `templates/`) — CLI tạo cùng lúc ghi `.cursor/hooks.json`. Thư mục lá trong `.cursor/skills/` chỉ chứa skill, không chứa hook.

Kiểm tra: `test -f .minipower/core/hooks/bin/profile-guard.js`.

Hướng dẫn người: [README.md](README.md) · [cli/cursor/README.md](../../../cli/cursor/README.md).
