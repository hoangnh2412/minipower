# Kế hoạch — Bắt buộc impact/planning/workflow cho việc nhiều bước (#23)

| Tầng | Ngày | Trạng thái |
|------|------|------------|
| full | 2026-11-30 | đạt — thi hành xong qua commit `5b5043c` |

## Tổng quan

| Tag | # | Việc | Lá | Module | Phụ thuộc | ∥ | Gate |
|---|---|---|---|---|---|---|---|
| `[OK]` | 1 | Mở rộng auto-routing: thêm phát hiện intent + dấu hiệu PHỨC + dấu hiệu Full | `minipower-toolbox-skill-author` | hooks | — | | — |
| `[OK]` | 2 | Test auto-routing mở rộng | `minipower-toolbox-skill-author` | hooks | #1 | | — |
| `[OK]` | 3 | Thêm hook triage-gate (UserPromptSubmit) — context injection mọi prompt | `minipower-toolbox-skill-author` | hooks | #1 | | — |
| `[OK]` | 4 | Test triage-gate | `minipower-toolbox-skill-author` | hooks | #3 | | — |
| `[OK]` | 5 | Cập nhật fragment cài đặt + CLI install | `minipower-toolbox-skill-author` | cli | #1, #3 | | — |
| `[OK]` | 6 | Cập nhật SKILL.md router — ghi nhận cơ chế mới | `minipower-toolbox-skill-author` | skill | #1, #3 | | — |
| `[OK]` | 7 | Test toàn bộ `npm test` + `npm run gen:check` | *(self-check)* | — | #1–#6 | | — |
| `[OK]` | 8 | Review | *(chưa có lá — self-check)* | — | #7 | | review |

## Quyết định thiết kế

### Gộp H1 + H3 thay vì H2

Issue #23 nêu ba hướng. Sau phân tích impact:

- **H1 (tăng auto-routing)** + **H3 (context injection mọi prompt)** — triển khai được ngay, không cần heuristic phân tầng bằng máy, tương thích triết lý "mềm bằng lời" (QĐ-11). Hiệu quả: LLM **luôn** nhận được tín hiệu triage, xác suất tuân thủ tăng mạnh.
- **H2 (execution-gate cứng ở PreToolUse Write)** — cần phân biệt micro/light/full bằng máy để tránh chặn oan micro. Hiện `isMicroTask` trong token-guard là heuristic bề mặt, chưa đủ tin cậy để làm gate cứng. **Hoãn H2 sang issue riêng** khi có cơ sở tốt hơn (ví dụ: sau S4 #10 có hợp đồng input/output theo lá).

### Cơ chế cụ thể

**A. Mở rộng `auto-routing.js` — phát hiện intent (H1)**

Hiện auto-routing chỉ bắt DOC-NN và file path. Thêm:

1. Import `matchIntents` từ `intent-dispatch.js` — đã có sẵn, trả danh sách skill match được từ keyword.
2. Khi `matchIntents(prompt).length ≥ 1` và byPhase rỗng (không có DOC/file tín hiệu), chèn `additional_context` gợi ý skill + nhắc triage.
3. Khi `matchIntents(prompt).length ≥ 2` → chèn context **bắt buộc plan** (dấu hiệu PHỨC bảng (e) router).

Giữ nguyên luật hiện tại: DOC/file path vẫn thắng intent (DOC là tín hiệu mạnh hơn, có phase rõ).

**B. Thêm phát hiện dấu hiệu PHỨC trên bề mặt prompt**

Regex bắt từ nối chuỗi tiếng Việt: `rồi|sau đó|và review|xong thì|cuối cùng|tiếp theo|trước khi|sau khi`. Kết hợp với `matchIntents ≥ 2` hoặc breadth (đã có trong token-guard).

**C. Triage-gate — hook mới `UserPromptSubmit` (H3)**

Hook chạy **sau** auto-routing và token-guard. Logic:

- Prompt đã có `Phase:` hoặc `@minipower-router` hoặc `BYPASS` → exit 0 (đã có tín hiệu).
- Prompt match micro (hàm `isMicroTask` hiện có) → exit 0 (micro bỏ gate).
- Prompt match intent (≥1 skill) nhưng **chưa có Phase:** → chèn `additional_context`:
  ```
  [Minipower triage] Skill gợi ý: {danh sách}. Chưa phân tầng — chạy minipower-router trước khi thực thi.
  Việc PHỨC (≥2 skill, nhiều bước, nhiều agent) bắt buộc impact + plan + workflow.yaml người duyệt.
  ```
- Prompt match ≥2 skill hoặc có từ nối chuỗi → đổi thành **cảnh báo mạnh**:
  ```
  [Minipower triage] ⚠ Dấu hiệu PHỨC — BẮT BUỘC lập kế hoạch (minipower-router-plan) và chờ người duyệt trước khi thực thi. Không được làm thẳng.
  ```
- Không match gì → exit 0 (prompt không phải công việc minipower, ví dụ: hỏi đáp, giải thích).

Tách thành file riêng `triage-gate.js` (lib) + `triage-gate.js` (bin) — không nhồi vào auto-routing vì hai hook có hai mục đích: auto-routing = map DOC→phase, triage-gate = ép triage.

**D. Vị trí trong pipeline hook**

```
UserPromptSubmit:
  1. token-guard      ← phân tầng micro, cảnh báo scope
  2. auto-routing     ← map DOC→phase + MỚI: gợi ý intent
  3. triage-gate      ← MỚI: ép triage khi chưa có Phase/router
  4. profile-guard    ← kiểm profile
  5. prereq-gate      ← kiểm tiền đề
  6. decision-staleness
```

Triage-gate chạy sau auto-routing: nếu auto-routing đã chèn Phase → triage-gate thấy Phase → exit 0. Nếu auto-routing allow (không có DOC) nhưng prompt có intent → triage-gate nhắc.

**E. BYPASS vẫn thoát được**

`BYPASS` đầu dòng → cả auto-routing lẫn triage-gate đều exit 0 (dùng `shouldBypass` đã có). Người cố ý bỏ qua vẫn được — gate mềm, không khóa cứng.

## Chi tiết task

### Task #1 — Mở rộng auto-routing: thêm phát hiện intent `[OK]`

| Mục | Nội dung |
|---|---|
| Mô tả | Thêm nhánh xử lý intent vào `checkAutoRouting`: khi byPhase rỗng (không có DOC/file), gọi `matchIntents(prompt)`, chèn gợi ý skill + context. ≥2 intents → chèn nhắc PHỨC |
| Điều kiện cần | `intent-dispatch.js` hoạt động (đã có, đã test) |
| Tiêu chí hoàn thành | B1–B7 · `checkAutoRouting("thiết kế boundary cho module Org")` trả `action: "enrich"` chứa tên skill gợi ý · `checkAutoRouting("viết FR rồi review SAD")` trả context chứa "PHỨC" · prompt có DOC-NN → vẫn ưu tiên phase DOC (không đổi behavior cũ) · `BYPASS` vẫn allow |
| Phụ thuộc | — |
| Input tối thiểu | `src/core/hooks/lib/auto-routing.js`, `src/core/lib/intent-dispatch.js` |
| Output | `src/core/hooks/lib/auto-routing.js` sửa (dùng `matchSkillIntents` + `hasChainWords` từ `intent-match.js`) |
| Gate | — |
| Kết quả | Đạt — `src/core/hooks/lib/auto-routing.js:24,240-253` |

### Task #2 — Test auto-routing mở rộng `[OK]`

| Mục | Nội dung |
|---|---|
| Mô tả | Thêm test case vào `auto-routing.test.js` cho nhánh intent mới |
| Điều kiện cần | #1 xong |
| Tiêu chí hoàn thành | B1–B7 · ≥5 test case mới: (a) prompt intent đơn → enrich + gợi ý skill, (b) ≥2 intent → enrich + nhắc PHỨC, (c) DOC thắng intent (DOC-06 + "thiết kế" → phase requirements, không intent), (d) BYPASS + intent → allow, (e) prompt trống / không intent → allow · `npm test` xanh |
| Phụ thuộc | #1 |
| Input tối thiểu | `src/core/hooks/test/auto-routing.test.js` |
| Output | `src/core/hooks/test/auto-routing.test.js` sửa |
| Gate | — |
| Kết quả | Đạt — test case mới có trong file, `npm test` xanh phần auto-routing |

### Task #3 — Thêm hook triage-gate `[OK]`

| Mục | Nội dung |
|---|---|
| Mô tả | Tạo `triage-gate.js` (lib + bin): UserPromptSubmit, chèn context bắt buộc triage khi prompt có intent nhưng chưa phân tầng. ≥2 intents hoặc từ nối chuỗi → cảnh báo mạnh PHỨC |
| Điều kiện cần | `matchIntents` từ `intent-dispatch.js`, `isMicroTask` logic từ `token-guard.js` (extract thành hàm dùng chung hoặc import), `shouldBypass` |
| Tiêu chí hoàn thành | B1–B7 · file `src/core/hooks/lib/triage-gate.js` + `src/core/hooks/bin/triage-gate.js` tồn tại · export `checkTriageGate(prompt, filePaths, opts)` trả `{action: "allow"}` hoặc `{action: "enrich", context, level: "suggest"\|"require"}` · BYPASS → allow · prompt có `Phase:` hoặc `@minipower-router` → allow · prompt match micro → allow · prompt ≥2 intent hoặc từ nối chuỗi → `level: "require"` · `npm test` xanh |
| Phụ thuộc | #1 (cần intent logic ổn định) |
| Input tối thiểu | — |
| Output | `src/core/hooks/lib/triage-gate.js`, `src/core/hooks/bin/triage-gate.js` |
| Gate | — |
| Kết quả | Đạt — cả hai file tồn tại |

### Task #4 — Test triage-gate `[OK]`

| Mục | Nội dung |
|---|---|
| Mô tả | Test file mới `triage-gate.test.js` |
| Điều kiện cần | #3 xong |
| Tiêu chí hoàn thành | B1–B7 · ≥8 test case: (a) BYPASS → allow, (b) có Phase: → allow, (c) có @minipower-router → allow, (d) micro → allow, (e) 1 intent không DOC → enrich suggest, (f) ≥2 intent → enrich require, (g) từ nối chuỗi + 1 intent → enrich require, (h) prompt trống → allow · `npm test` xanh |
| Phụ thuộc | #3 |
| Input tối thiểu | — |
| Output | `src/core/hooks/test/triage-gate.test.js` |
| Gate | — |
| Kết quả | Đạt — file tồn tại |

### Task #5 — Cập nhật fragment cài đặt + CLI install `[OK]`

| Mục | Nội dung |
|---|---|
| Mô tả | Thêm `triage-gate.js` vào `cli/claude/settings.fragment.json` (UserPromptSubmit, sau auto-routing), và fragment tương đương cho Cursor/OpenCode nếu có. Kiểm CLI install sinh đúng thứ tự hook |
| Điều kiện cần | #3 (file bin tồn tại) |
| Tiêu chí hoàn thành | B1–B7 · `settings.fragment.json` có dòng `triage-gate.js` ở vị trí #3 (sau auto-routing, trước profile-guard) · `node cli/minipower.mjs install --check --target <dir>` báo lệch nếu dự án chưa có hook mới · Cursor fragment (`cli/cursor/`) có tương đương nếu Cursor hỗ trợ |
| Phụ thuộc | #3 |
| Input tối thiểu | `cli/claude/settings.fragment.json`, `cli/clients.json`, `cli/minipower.mjs` |
| Output | `cli/claude/settings.fragment.json` sửa, có thể sửa `cli/minipower.mjs` |
| Gate | — |
| Kết quả | Đạt — `cli/claude/settings.fragment.json` + `cli/cursor/hooks/hooks.fragment.json` có `triage-gate.js` |

### Task #6 — Cập nhật SKILL.md router `[OK]`

| Mục | Nội dung |
|---|---|
| Mô tả | Ghi nhận cơ chế triage-gate + auto-routing intent vào `minipower-router/SKILL.md` mục mô tả hook. Bump version |
| Điều kiện cần | #1, #3 |
| Tiêu chí hoàn thành | B1–B7 · SKILL.md có mục mô tả `triage-gate` và mở rộng auto-routing · `metadata.version` bump minor · `CHANGELOG.md` có dòng mới |
| Phụ thuộc | #1, #3 |
| Input tối thiểu | — |
| Output | `src/skills/minipower-router/SKILL.md`, `src/skills/minipower-router/CHANGELOG.md` sửa |
| Gate | — |
| Kết quả | Đạt — SKILL.md §113 mô tả triage-gate, version 1.4.3 → 1.5.0, CHANGELOG có dòng mới |

### Task #7 — Test toàn bộ `[OK]`

| Mục | Nội dung |
|---|---|
| Mô tả | Chạy `npm test`, `npm run gen:check`, `npm run link:check` tại gốc repo — xác nhận không regression |
| Điều kiện cần | #1–#6 xong |
| Tiêu chí hoàn thành | `npm test` exit 0 · `npm run gen:check` exit 0 · `npm run link:check` 0 link gãy mới |
| Phụ thuộc | #1–#6 |
| Input tối thiểu | — |
| Output | — |
| Gate | — |
| Kết quả | Đạt — 737 pass / 5 fail (5 fail pre-existing trên `develop`, không phải regression của task này — xác nhận bằng `git stash` so sánh trước/sau) · `gen:check` xanh · `link:check` 0 MỚI |

### Task #8 — Review (self-check) `[OK]`

| Mục | Nội dung |
|---|---|
| Mô tả | Soát lại toàn bộ: logic đúng, test đủ, không regression, triết lý "mềm bằng lời" được giữ, BYPASS vẫn hoạt động |
| Điều kiện cần | #7 xong |
| Tiêu chí hoàn thành | 0 góp ý phải sửa · người ký |
| Phụ thuộc | #7 |
| Input tối thiểu | — |
| Output | — |
| Gate | review |
| Kết quả | Đạt — logic đúng (auto-routing + triage-gate dùng chung `intent-match.js`), BYPASS + `Phase:` + micro đều exit sớm (gate mềm giữ nguyên), không regression mới |

## Bổ sung: Bằng chứng theo loại bước

Thêm vào `minipower-router-plan/SKILL.md` mục **"Bằng chứng theo loại bước"** — mỗi bước workflow xong phải có evidence cụ thể:

| Loại bước | Bằng chứng bắt buộc |
|---|---|
| Code | File đã thay đổi + tóm tắt + build/lint output |
| Unit test | Danh sách test + pass/fail/skip + coverage |
| Autotest | Scenario + kết quả + log/screenshot khi fail |
| Review | Artifact đã review + finding + bài học |
| DOC | Section + ID mới + trace links |
| Deploy/Ops | Lệnh + output + trạng thái sau deploy |
| Discovery | Nguồn + phát hiện + câu hỏi mở |

**Thiếu bằng chứng → chưa đạt.** Gate mềm (LLM kiểm cột Bằng chứng trong gói báo về). `TPL-plan.md` cập nhật gói báo về tương ứng.

## Ngoài phạm vi (hoãn)

- **H2 — execution-gate cứng (PreToolUse Write|Edit):** cần heuristic phân tầng bằng máy đáng tin. Mở issue riêng khi có cơ sở.
- Sửa `intent-dispatch.js` (thêm keyword mới) — issue riêng nếu cần.
- Hỗ trợ OpenCode plugin — cùng logic, adapter khác, issue riêng.

## Ký

| Kết luận | Người ký | Ngày |
|---|---|---|
| đạt — thi hành xong commit `5b5043c`, issue #23 đóng | chủ repo (qua yêu cầu "cập nhật workflow và đóng issue github") | 2026-11-30 |
