# Cài Minipower — OpenCode (plugins)

Chạy từ **root workspace project docs**. `$REPO` là gốc repo factory; `$MP` là `$REPO/src/core` (hook).

OpenCode dùng:

| Cursor | OpenCode |
|--------|----------|
| `.cursor/rules/*.mdc` (always-on) | `AGENTS.md` dự án |
| `.cursor/hooks.json` → `node hooks/bin/*.js` | `.opencode/plugins/minipower.ts` (hook `chat.message`) |

**SSOT logic guard:** [hooks/lib/*.js](../../src/core/hooks/) — dùng chung Cursor/Claude/OpenCode. Plugin OpenCode (`minipower.ts`) là glue mỏng: import thẳng lib `.js` (Bun chạy `.ts` + `.js` trực tiếp, không build).

## Agent theo vai (`.opencode/agents/`)

`minipower install` sinh `.opencode/agents/minipower-agent-{id}.md` cho từng agent đã chọn (`--agents`, hoặc `roles` trong `memory/profile.user.json`): `description`, `mode: subagent`, dòng trỏ `.agents/minipower-agent-{id}/AGENT.md` (link về repo — một nguồn), và `permission` (map, luật khớp cuối thắng):

- `edit`: `"*": deny`, rồi `allow` từng mẫu `rules.json → roles[].writes` + `role_common_writes` của vai.
- `task`: `"*": deny` — agent vai không gọi agent khác.

Khoá số ít `permission:` — đã kiểm trên opencode 1.18.18 bằng `opencode debug agent <tên>`: khoá số nhiều `permissions:` dạng danh sách bị bỏ qua (quyền thực tế thành `* allow`).

Mục `docs/_shared/**/_index.md` giao cho vai thay đổi theo đầu mục nên không biểu diễn tĩnh được (kể cả việc chặn `_index.md` và mục của vai khác bên trong một mẫu `**`): phần đó OpenCode dựa **lớp kiểm sau bước** — agent chính chạy `role-write-check` quanh mỗi lần gọi agent vai ([minipower-router-plan](../../src/skills/minipower-router-plan/SKILL.md)). File máy sinh — không sửa tay; `minipower install --check` báo lệch.

## Lời nhắc

`AGENTS.md` dự án (mẫu [SAMPLE-agents.md](../../src/core/templates/SAMPLE-agents.md)) giữ slice, sửa DOC và profile. Không có file rule OpenCode lặp các đoạn đó. Hook `profile-guard` vẫn chặn khi thiếu profile.

## Plugins (hooks)

Plugin gói **một file entry** (`minipower.ts`) + `lib/parts.ts` (glue OpenCode). Logic guard đến từ [hooks/lib/*.js](../../src/core/hooks/) dùng chung — bản cài trong dự án import qua `.minipower/core/hooks/lib/*.js` (mục *Plugin sinh vào dự án*).

| Hook OpenCode | Tương đương Cursor | Mục đích |
|---------------|-------------------|----------|
| `chat.message` | `beforeSubmitPrompt` → token-guard + auto-routing | Scope, @docs rộng, conflict phase |
| `chat.message` (message **đầu phiên**) | Claude SessionStart | Decision-log staleness advisory (không chặn) |
| `tool.execute.before` (tool `task`) | Claude `PreToolUse` `Agent\|Task` (Cursor: không có) | `workflow-gate` — gọi `minipower-agent-{vai}` ngoài workflow đã duyệt → ném lỗi, tool không chạy |

Biến môi trường tuỳ chọn: `MINIPOWER_ROOT` (mặc định `minipower/src/core`) — path gợi ý skill trong auto-route.

### Plugin sinh vào dự án

`minipower install --client opencode` **sinh** plugin vào dự án — không link, không chép rời tay:

- `.opencode/plugins/minipower.ts` (entry) + **mọi file nó import** (`lib/parts.ts`). Nguồn: `cli/opencode/plugins/` của repo.
- Import `src/core/hooks/lib/*.js` của nguồn được viết lại thành `../../.minipower/core/hooks/lib/*.js` — link `.minipower/core` → `src/core` do `install` dựng ở mọi client, nên file sinh không chứa đường dẫn của máy nào.
- Dòng đầu mỗi file: ``// Sinh bởi `minipower install` — không sửa tay…``. Cài lại **ghi đè** bản do minipower sinh; đã có file cùng tên **không** mang dòng này (bạn tự viết, hoặc bản chép / link tay kiểu cũ) → `install` dừng, báo tên file, chưa ghi gì — dời / xoá file đó rồi cài lại.
- `minipower install --check` so từng byte với bản sinh lại; sửa tay hoặc thiếu file → FAIL.

OpenCode tự load `.opencode/plugins/` lúc khởi động — không cần khai báo thêm trong `opencode.json` (trừ khi dùng npm plugin).

### Auto-routing (DOC → phase)

Chạy trong `chat.message` **sau** token guard:

| Tình huống | Hành vi |
|------------|---------|
| Tag 1 DOC, đúng `Phase:` | Cho gửi |
| Tag 1 DOC, thiếu `Phase:` | Cho gửi + **chèn** `/minipower-router`, `Phase:`, `@skill` vào prompt |
| Tag DOC khác phase (vd. DOC-07 + DOC-16) | **Chặn** + gợi ý tách prompt |
| `Phase:` sai so với file DOC | **Chặn** |

**SSOT:** [auto-routing.js](../../src/core/hooks/lib/auto-routing.js) (`phase_by_doc` trong [rules.json](../../src/core/hooks/lib/rules.json))

### Decision-log staleness (advisory)

Ở **message đầu tiên mỗi phiên** (mô phỏng SessionStart), plugin gọi `checkDecisionStaleness` từ [hooks/lib/decision-staleness.js](../../src/core/hooks/lib/decision-staleness.js): so ngày DEC (còn hiệu lực) với lịch sử git của DOC trong `Trace:`; DOC đổi sau ngày → chèn cảnh báo vào context. Git thuần qua `child_process`, không cần python. **Không chặn** — lỗi hook không ảnh hưởng luồng. Cùng logic với Cursor/Claude (một file `.js`).

## Kiểm tra

1. Khởi động lại OpenCode — plugin load không lỗi (xem log).
2. Dự án mới (chưa có `memory/profile.json`): `/minipower-router Init project HRM` → hook `profile-guard` chặn việc minipower cho đến khi init xong. Lời nhắc profile nằm ở `AGENTS.md` mục 0.
3. Prompt thiếu scope: `/minipower-router` + `đồng bộ requirements` (không @ file) → cảnh báo token guard trong context.
4. `@docs/` hoặc `@docs/_shared/` không kèm file → bị chặn.
5. Tag DOC-07 + DOC-16 cùng lúc → bị chặn (auto-routing).

## Bypass

Giống Cursor: prefix `BYPASS` hoặc `@{skill} BYPASS` trong prompt để bỏ qua guard.

## Skill Minipower

Cài skill + agent bằng `minipower install` (nếu chưa có) — xem [README.md](../../README.md). Trong chat: `/minipower-router` hoặc attach `SKILL.md`, kèm `Phase: discovery` (hoặc requirements, architecture, …).
