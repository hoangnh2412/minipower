# Cài Minipower — Cursor (rules + hooks)

**Always-on mọi workspace (User Rules):** xem [USER-RULES.md](USER-RULES.md) — dán vào Settings. Không thay bằng symlink project.

Chạy từ **root workspace project docs**. `$REPO` là gốc repo factory; `$MP` là `$REPO/src/core` (hook).

## Rules

Lời nhắc phiên (một slice, sửa DOC, đọc `profile.user.json`) ở `AGENTS.md` dự án — mẫu [SAMPLE-agents.md](../../src/core/templates/SAMPLE-agents.md). Không có rule IDE lặp các đoạn đó.

`cli/cursor/rules/` chứa rule always-on (`minipower-always-on.mdc`, `codegraph-when-indexed.mdc`, …). CLI `install` symlink **mọi** `.mdc` vào `.cursor/rules/` project và `~/.cursor/rules/`. Agent phải **verify marker/index trên disk** (`test -d` / `Read`), không suy từ Glob. Xem [USER-RULES.md](USER-RULES.md).

## Hooks

**Một implementation Node duy nhất** cho cả 3 nền tảng (Cursor/Claude/OpenCode). Logic ở [`hooks/lib/*.js`](../../src/core/hooks/), shim CLI ở [`hooks/bin/*.js`](../../src/core/hooks/bin/). Yêu cầu **Node ≥ 22** trên PATH — không còn cần `python3`, không còn bản `.ps1`/`.sh` riêng.

> Vì sao đổi: 4 bản cài đặt cũ (`.py`/`.ps1`/`.sh`/`.ts`) đã lệch nhau thành nhiều bug thật (regex có dấu/không dấu, path `/` vs `\`, `DOC-0[0-9]` bỏ sót DOC-10…18). Gộp về một bản Node + golden test (`node --test`) + CI 3 OS. Xem `issues/archive/`.

| Hook (`beforeSubmitPrompt`) | Shim | Mục đích |
|------|------|----------|
| Token guard | `bin/token-guard.js` | Thiếu scope, `@docs/` quá rộng |
| Auto-routing DOC → phase | `bin/auto-routing.js` | Chèn `Phase:` / chặn conflict khi tag nhiều DOC |
| Profile guard | `bin/profile-guard.js` | Chặn việc minipower khi thiếu `memory/profile.json` |
| Prereq gate | `bin/prereq-gate.js` | Thiếu DOC tiền đề theo intent × **module** — mức khai `rules.json → gate_levels.prereq` |
| Decision-log staleness | `bin/decision-staleness.js` | Advisory (không chặn), keyword-gated |

**SSOT map DOC → phase:** [auto-routing.js](../../src/core/hooks/lib/auto-routing.js) (`phase_by_doc` trong [rules.json](../../src/core/hooks/lib/rules.json)).

### Auto-routing (DOC → phase)

| Tình huống | Hành vi |
|------------|---------|
| Tag 1 DOC, đúng `Phase:` | Cho gửi |
| Tag 1 DOC, thiếu `Phase:` | Cho gửi + **chèn** `/minipower-router`, `Phase:`, `@skill` (`updated_input` + `additional_context`) |
| Tag DOC khác phase (vd. DOC-07 + DOC-16) | **Chặn** + gợi ý tách prompt |
| `Phase:` sai so với file DOC | **Chặn** |

Biến môi trường tuỳ chọn: `MINIPOWER_ROOT` (mặc định `minipower/src/core`) — path gợi ý skill trong message hook.

### Decision-log staleness (advisory)

**Keyword-gated** — chỉ quét khi prompt bàn về quyết định (`decision|deliberation|premise|quyết định|đánh giá lại|supersede|stale|lỗi thời`). So ngày DEC (còn hiệu lực) với lịch sử git của DOC trong `Trace:`; DOC đổi sau ngày → cảnh báo (`additional_context`). **Không chặn.** Git thuần, không cần python.

### Cài đặt

`minipower install --client cursor` tạo link `.minipower/core` → `src/core/` của repo minipower (có `hooks/bin/` + `hooks/lib/`) → **không cần symlink script riêng**. Chỉ cần merge một fragment.

Merge [hooks.fragment.json](hooks/hooks.fragment.json) vào `.cursor/hooks.json` (giữ hook khác nếu đã có). Fragment gọi `node .minipower/core/hooks/bin/*.js` — giống hệt trên Windows/macOS/Linux.

Smoke: `test -f .minipower/core/hooks/bin/profile-guard.js`. Thư mục lá trong `.cursor/skills/` chỉ chứa skill, không chứa hook.

> Cài tay không qua CLI: tạo link `.minipower/core` → `…/minipower/src/core/`, hoặc sửa path trong fragment thành đường dẫn tới `…/src/core/hooks/bin/`.

**Agent theo vai:** Cursor đọc chung file trỏ `.claude/agents/minipower-agent-{id}.md` mà `minipower install` sinh ([Claude README](../claude/README.md#agent-theo-vai-claudeagents)) — không cần file riêng. Cursor không có công tắc tắt agent gọi agent, không chặn ghi theo vai, và không có hook trước khi gọi tool (nên không có `workflow-gate` như Claude Code / OpenCode); lớp cứng duy nhất là kiểm sau bước `role-write-check` của agent chính.

### Kiểm tra

1. **Settings → Hooks** — hook hiển thị, không lỗi path.
2. Prompt thiếu scope: `/minipower-router` + `đồng bộ requirements` (không @ file) → cảnh báo token guard.
3. `@docs/` hoặc `@docs/_shared/` không kèm file → bị chặn.
4. `@` DOC-07 + DOC-16 cùng lúc → bị chặn (auto-routing).
5. Nhắc `DOC-16` + `DOC-04` trong text → bị chặn (delivery vs requirements).

### Smoke test (mọi OS, giống hệt nhau)

```bash
REPO=/path/to/minipower
MP=$REPO/src/core

echo '{"prompt":"@docs/_shared/"}' | node "$MP/hooks/bin/token-guard.js"
# Kỳ vọng: exit 2, {"continue":false,...}

echo '{"prompt":"Phase: requirements — Module: billing, DOC-06"}' | node "$MP/hooks/bin/token-guard.js"
# Kỳ vọng: exit 0, {"continue":true}

echo '{"prompt":"review DOC-06 và DOC-08"}' | node "$MP/hooks/bin/auto-routing.js"
# Kỳ vọng: exit 2, continue:false (requirements vs architecture)
```

Chạy toàn bộ golden test: `cd "$MP/hooks" && node --test` (169 case, không cần cài gì).
