# Cài Minipower — Claude Code (skill + rules + hooks)

Chạy từ **root workspace project docs**. `$REPO` là gốc repo factory; `$MP` là `$REPO/src/core` (hook).

## Đăng ký skill (để gõ `/minipower-router`)

Claude Code nhận skill tại **`.claude/skills/{tên}/SKILL.md`**. CLI `install` cài theo agent (ADR-047 QĐ-5): symlink skill của các vai được cài + `minipower-router*` dùng chung vào đó; dispatcher là lá `minipower-router`. Cài tay (vòng lặp dưới link **mọi** lá — chỉ khi không dùng `install`):

```bash
REPO=/path/to/minipower
mkdir -p .claude/skills
for d in "$REPO"/src/skills/minipower-*/; do ln -snf "$d" ".claude/skills/$(basename "$d")"; done

# Kiểm tra
test -f .claude/skills/minipower-router/SKILL.md && echo "OK"
```

```powershell
$REPO = "D:\path\to\minipower"
New-Item -ItemType Directory -Force -Path .claude\skills
Get-ChildItem -Directory "$REPO\src\skills\minipower-*" | ForEach-Object {
  New-Item -ItemType SymbolicLink -Force -Path (Join-Path ".claude\skills" $_.Name) -Target $_.FullName
}
```

## Agent theo vai (`.claude/agents/`)

`minipower install --agents <id,…|all>` (không có cờ → `roles` trong `memory/profile.user.json`) cài theo agent (ADR-047 QĐ-5): link `.agents/minipower-agent-{id}/` → `src/agents/…` (một nguồn) và sinh file trỏ `.claude/agents/minipower-agent-{id}.md` — Cursor đọc chung thư mục này. File trỏ chỉ có trường riêng của client + dòng *"Trước mọi việc, đọc và làm theo `.agents/minipower-agent-{id}/AGENT.md`"*:

- `name` · `description` (frontmatter `AGENT.md`) · `disallowedTools: [Agent]` (agent vai không gọi agent khác — hook `workflow-gate` chặn thêm bằng máy). **Không** có trường `skills`: trường này nạp toàn văn skill vào mỗi lần gọi agent — agent gọi skill khi cần qua tool `Skill`; skill vẫn chỉ cài theo vai.
- **Không** có `hooks`: chạy thật Claude Code 2.1.319 (2026-11-30) — hook `PreToolUse` khai trong frontmatter agent dự án **không chạy**. Chặn ghi theo vai là hook `role-write-guard` ở `.claude/settings.json` (mục [Permissions + hooks](#permissions--hooks-tuỳ-chọn)).

File máy sinh — không sửa tay; `minipower install --check` so từng byte, lệch → FAIL. Plugin (mục dưới) **không** nạp agent (`plugin.json → "agents": []`): thiếu khoá thì plugin nạp mọi `src/agents/*/AGENT.md` làm subagent, bỏ qua file trỏ cài theo vai, và tên agent mang namespace `minipower:` nên hook không nhận ra là agent vai.

## Cài bằng plugin (tùy chọn — gộp skill + hook)

Thay cho symlink skill + wire hook thủ công, có thể nạp toàn bộ skill như **plugin**. Gốc plugin = `src/`, manifest ở `src/.claude-plugin/plugin.json`.

```bash
# Dev/local — không cần marketplace
claude --plugin-dir /path/to/minipower/src
```

- **Skill namespaced:** gọi `/minipower:minipower-router`, `/minipower:minipower-analyze-srs`, … (không phải `/minipower-router` gọn như đường project-skill ở trên).
- **Hook tự nạp** từ `core/hooks/hooks.json` (cùng bộ hook với `settings.fragment.json`, sinh từ `rules.json → install_hooks` qua `npm run gen`; lệnh gọi `${CLAUDE_PLUGIN_ROOT}/core/hooks/bin/…`). **KHÔNG** chạy `install.mjs` khi đã dùng plugin — nếu không hook chạy **hai lần** (settings + plugin).

> Chọn **một** kênh: **project-skill + install.mjs** (mục dưới) *hoặc* **plugin** — đừng dùng cả hai, tránh trùng skill/hook.

## Lời nhắc

`AGENTS.md` và `CLAUDE.md` cùng một thân, viết từ [SAMPLE-agents.md](../../src/core/templates/SAMPLE-agents.md). Không symlink rule lặp slice / sửa DOC / profile.

## Permissions + hooks (tuỳ chọn)

**Khuyên dùng — script tự cài + verify** (thay find & replace tay, ADR R5). Đứng ở **root project docs** (nơi có/định tạo `.claude/settings.json`):

```bash
REPO=/path/to/minipower
MP=$REPO/src/core
node "$REPO/cli/claude/install.mjs"          # merge hook + link .minipower/core
# node "$REPO/cli/claude/install.mjs" --check  # chỉ verify shim, không ghi
# node "$REPO/cli/claude/install.mjs" --print  # in fragment ra stdout
```

Lệnh hook là `cd "$CLAUDE_PROJECT_DIR" && node .minipower/core/hooks/bin/<shim>.js` — chạy ở gốc dự án kể cả khi phiên đã `cd` vào thư mục con; đường dẫn **tương đối gốc dự án**: `install` dựng link `.minipower/core` → `src/core` của repo trên máy này, nên `.claude/settings.json` commit được: máy khác chạy `minipower install` là có link của máy đó. Hai hook **cổng** (`PreToolUse`: `workflow-gate`, `role-write-guard`) thêm đuôi: shim chỉ được trả 0 (cho) hoặc 2 (chặn); mã khác — thiếu cài, link hỏng, shim lỗi (Claude Code coi exit 1 là *không chặn*) — thì in `minipower: không chạy được hook <shim> (mã N) — chạy \`minipower install\` trong dự án` và exit 2. Cổng không mở im lặng. Script **merge an toàn**: giữ nguyên hook/permission khác của bạn, idempotent (chạy lại không nhân đôi), backup `.claude/settings.json.bak` trước khi ghi đè, và **verify** bằng cách chạy thật 5 shim dưới `node` hiện tại. Yêu cầu **Node ≥ 22**.

Fragment gồm:

- **`hooks.UserPromptSubmit`** — token-guard → auto-routing → profile-guard → **prereq-gate** → decision-staleness (cùng logic Cursor).
- **`hooks.PreToolUse`** matcher `Agent|Task` → **workflow-gate** — phiên chính gọi `minipower-agent-{vai}` chỉ khi có `workflows/*/workflow.yaml` approved / running có `approvals`, `workflow:check` 0 lỗi, và dòng `runs` mới nhất là vai đó (bước chưa `done` / `skipped`); ngược lại exit 2 kèm thiếu gì + cách làm đúng. **Agent vai gọi agent** (đầu vào có `agent_type` = `minipower-agent-*`) → chặn bất kể workflow. Subagent khác cho qua, không đọc file nào của dự án.
- **`hooks.PreToolUse`** matcher `Write|Edit|MultiEdit|NotebookEdit` → **role-write-guard** — agent vai ghi ngoài vùng ghi của vai → exit 2 kèm file, vai, vùng ghi, cách làm đúng. Vai lấy từ trường **`agent_type`** của đầu vào hook: chạy thật Claude Code 2.1.319 (2026-11-30), hook ở settings chạy cho cả tool call của subagent, và khi **subagent** gọi tool đầu vào có thêm `agent_type` (= `name` của subagent, vd `minipower-agent-quality-control`) cùng `agent_id`; **agent chính** gọi thì không có hai trường đó. `minipower-agent-{id}` → luật vùng ghi của vai `{id}` (id lạ → chặn); không có `agent_type` (agent chính ghi `workflow.yaml`, `runs`…) hoặc subagent khác → cho qua ngay, không đọc file nào của dự án. Client không gửi `agent_type` thì không phân biệt được agent chính / subagent → guard cho qua; lớp kiểm sau bước `role-write-check` của agent chính vẫn bắt.

> Giới hạn: `SendMessage` tiếp tục một agent vai đã chạy không đi qua matcher `Agent|Task` (`workflow-gate` không thấy); ghi file bằng `Bash` không qua `role-write-guard` — cả hai chỉ có lớp kiểm sau bước `role-write-check` bắt.

> Cài tay: merge nguyên văn [settings.fragment.json](settings.fragment.json) rồi link `.minipower/core` → `$REPO/src/core` ở gốc dự án. Script ở trên làm đúng việc đó; cài lại dọn lệnh hook bản cũ (kể cả dạng đường dẫn tuyệt đối).

Tất cả gọi `node .minipower/core/hooks/bin/*.js` — **một implementation dùng chung** với Cursor/OpenCode ([hooks/lib/*.js](../../src/core/hooks/)). Yêu cầu: **Node ≥ 22** + `git` (cho staleness). **Không còn cần `python3`**; bản `.sh`/`.ps1` cũ đã bỏ.

> Trước đây chỉ `SessionStart` (staleness) được wire, 2 prompt-guard là file chết. Nay wire đủ; staleness chuyển sang keyword-gated trên `UserPromptSubmit` như Cursor.

Chạy staleness thủ công bất kỳ lúc nào:

```bash
REPO=/path/to/minipower
MP=$REPO/src/core
echo '{"prompt":"đánh giá lại quyết định"}' | node "$MP/hooks/bin/decision-staleness.js"   # từ root dự án
```

Kiểm tra: `/memory` — thấy minipower rules.
