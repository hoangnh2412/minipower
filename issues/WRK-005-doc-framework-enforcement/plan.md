# Kế hoạch — khung tài liệu và cơ chế ép khuôn (epic #53, 16 issue)

| Tầng | Ngày | Trạng thái |
|------|------|------------|
| full | 2026-12-23 | đã OK |

Hồ sơ: [issue.md](issue.md) · GitHub #53. Khuôn: [TPL-plan.md](../../src/core/templates/TPL-plan.md) — tiêu chí cơ bản **B1–B7** kế thừa, không chép lại. Ở repo này **B6** nghĩa là `npm test` · `npm run gen:check` · `npm run link:check` xanh; chạm `rules.json` / `lib/*.js` thì bắt buộc vòng `npm run gen` → `npm test` → `npm run gen:check`.

**Tầng full** vì: đổi `rules.json` (vùng ghi 12 vai + schema khung tài liệu) · đổi định nghĩa *declaration* của parser — thứ mọi số liệu trace dựa vào · thêm điều kiện cứng mới (FAIL) vào `workflow:check` và `docgraph:check` · đổi quy ước đặt tên workflow trên 40+ file.

**Không lá `minipower-review-*` nào phủ hạ tầng Node ESM của repo này** (`-dotnet`, `-react` lệch stack) ⇒ review là self-check, người ký kết luận — theo tiền lệ WRK-004.

## Tổng quan

| # | Việc | Lá | Module | Phụ thuộc | ∥ | Gate |
|---|---|---|---|---|---|---|
| 1 | Đo: 2 workflow đỏ do bản cài cũ hay do luật 10 không ai kích hoạt | *(chưa có — self-check)* | hooks | — | ∥ | — |
| 2 | `.minipower/VERSION` — bản cài tự khai phiên bản | *(chưa có — self-check)* | cli | #1 | | — |
| 3 | **#46-A** — owner cho 40 file `docs/` không ai ghi được | *(chưa có — self-check)* | hooks | — | ∥ | — |
| 4 | **#42** — `isDeclaration` bỏ backtick + nghiêng | *(chưa có — self-check)* | docgraph | — | ∥ | — |
| 5 | **#47** — `stripYamlComment` + chặn cắt cụt im lặng | *(chưa có — self-check)* | docgraph | — | ∥ | — |
| 6 | **#48** — mọi hàm trả mảng bọc `{_index, items}` | *(chưa có — self-check)* | docgraph | — | ∥ | — |
| 7 | Khuôn `workflow.yaml` khai đủ trường (`context` · `closure` · `criteria` · `questions` · `evidence`) | `minipower-router-plan` | hooks | — | ∥ | — |
| 8 | 5 luật mới cho `workflow:check` (khoá lạ · questions · selfcheck/evident · số file · evidence) | *(chưa có — self-check)* | hooks | #1, #7 | | — |
| 9 | **#49** — `protected_paths` kiểm trước nhánh thoát sớm | *(chưa có — self-check)* | hooks | — | ∥ | — |
| 10 | **#31** — 3 dòng văn bản còn thiếu + test canh check↔convention | *(chưa có — self-check)* | docgraph | — | ∥ | — |
| 11 | **#50 + #41** — § Viết tài liệu + comment có hạn sử dụng | *(chưa có — self-check)* | contracts | — | ∥ | — |
| 12 | **#50** — `must_read` theo vai, sinh vào `AGENT.md` | *(chưa có — self-check)* | hooks | #11 | | — |
| 13 | **#44** — khung BRD: `BRQ`/`BPM` + trace + nguồn + sơ đồ | `minipower-analyze-srs` | docgraph | #4 | | — |
| 14 | **#45** — khung SAD 10 mục + schema + 8 luật FAIL + baseline | `minipower-architecture-sad` | docgraph | #3, #13 | | — |
| 15 | **#46-B** — khuôn `module/README.md` + `project/section.md` | *(chưa có — self-check)* | skeleton | #14 | | — |
| 16 | **#37** — `WF-yyyyMMddHHmm` (UTC) + `duplicate-workflow-id` | *(chưa có — self-check)* | docgraph | — | ∥ | — |
| 17 | Dọn backlog GitHub: 2 issue tách, đóng #30, sửa mô tả 4 issue | `minipower-toolbox-backlog` | — | #3 | | ⏸ người |
| 18 | Review toàn bộ thay đổi + ký kết luận | *(chưa có — self-check)* | — | #1–#17 | | review |

**Gộp task có chủ đích:** #7 gộp C6 + D5-khuôn + E4-schema vì cả ba sửa **cùng một file** `TPL-workflow.yaml`; #8 gộp C7 + D4 + D5-luật + E4-luật vì cùng `lib/workflow-check.js` + một file test; #11 gộp E1 + E3 vì cùng `contracts/shared-conventions.md`.

**Ràng buộc thứ tự không được đảo:**
- #7 → #8 — bật FAIL "khoá lạ" trước khi khuôn khai đủ trường thì **mọi `workflow.yaml` của dự án đích đỏ cùng lúc**.
- #3 → #14 — luật C5 của #45 đọc `rules.json → roles[].writes`, phải có owner trước.
- #13 → #14 → #15 — hook #45 kiểm cả khuôn BRD lẫn khuôn module; viết khuôn module trước khi chốt khung SAD 10 mục là **viết hai lần** (cạnh ngược epic bỏ sót).
- #1 → #8 — chưa biết nguyên nhân thật thì luật mới chỉ là phán đoán (lý do issue lặp 6 lần).

**Không nằm trong kế hoạch này:** sửa bất cứ gì trong repo Platform (đổi tên 17 thư mục workflow, dọn 4 SAD lệch khuôn, bỏ `assets/internal|public`) — là việc của dự án đích sau khi core xong.

## Chi tiết task

### Task #1 — Đo nguyên nhân thật của #52

| Mục | Nội dung |
|---|---|
| Mô tả | Phân biệt hai khả năng cho 2 workflow có bước `done` mà 0 file bằng chứng: **(a)** bản cài trên dự án đích cũ hơn `37055e8` nên chưa có luật 10, **(b)** luật 10 đã có nhưng không điểm nào kích hoạt (`workflow-gate` chỉ chạy ở `pre_tool` matcher `Agent\|Task`) |
| Điều kiện cần | Quyền đọc `D:\Working\LLA\platform` (chỉ đọc) · `.minipower/core` là junction nên so được hash file |
| Tiêu chí hoàn thành | Kết luận **(a)** hay **(b)** kèm bằng chứng: `checkEvidence` có mặt trong bản cài hay không (`grep -n "Bằng chứng" .minipower/core/hooks/lib/workflow-check.js`) · chạy `node .minipower/core/hooks/bin/workflow-check.js workflows/` trên dự án đích và **ghi lại nguyên văn output** · nếu (b) thì nêu đúng chuỗi thao tác đã tạo ra 2 workflow đó (có gọi subagent hay không) · ghi kết quả vào mục "Nhật ký" của hồ sơ này |
| Phụ thuộc | — |
| Input tối thiểu | 2 workflow đỏ đã nêu trong #52 |
| Output | Mục "Nhật ký đo #1" trong `plan.md` này |
| Gate | — |

### Task #2 — `.minipower/VERSION`

| Mục | Nội dung |
|---|---|
| Mô tả | Bản cài tự khai phiên bản minipower, để lần sau không ai đổ lỗi cho "bản cũ" mà không kiểm được |
| Điều kiện cần | Kết luận #1 (nếu #1 ra (b) thì VERSION vẫn cần, nhưng không phải nguyên nhân) |
| Tiêu chí hoàn thành | `minipower install` ghi `.minipower/VERSION` chứa version của `src/.claude-plugin/` (hoặc `package.json` của hooks) · `install --check` FAIL khi VERSION lệch bản đang cài · test mới trong `test/install*.test.js`: cài vào thư mục tạm ⇒ VERSION tồn tại và khớp; sửa tay VERSION ⇒ `--check` exit ≠ 0 |
| Phụ thuộc | #1: kết luận nguyên nhân (quyết định thông điệp của `--check`) |
| Input tối thiểu | `cli/minipower.mjs` + `lib/install-fragments.js` |
| Output | `cli/minipower.mjs`, `test/install*.test.js` |
| Gate | — |

### Task #3 — #46-A: owner cho 40 file `docs/` không ai ghi được

| Mục | Nội dung |
|---|---|
| Mô tả | Patch `rules.json → roles[].writes` cho 8 nhóm đường dẫn hiện **chặn cả 12 vai**, gồm 19 file module-level (phần `rules.json` của #30) và toàn bộ 11 file `_template/**` |
| Điều kiện cần | ✅ Chốt: owner `README`→PM · `sad/db/api`→SA · `nfr`→**BA** (cả khuôn lẫn nội dung) · `project/section.md`→BA. `reservedDocsSegmentOk` (`lib/role-write-guard.js:75-81`) buộc glob dưới `docs/_*` phải viết **literal** đoạn đó |
| Tiêu chí hoàn thành | Chạy `ownersOf()` trên corpus 277 file ⇒ **0 file không owner** và **0 file có >1 owner** · phủ đủ 8 nhóm kể cả `docs/README.md`, `_shared/changes/README.md`, `_shared/guide/**` lồng sâu, `iam/{permission-catalog,policy-catalog}.md` · **test bất biến mới**: mọi đường dẫn mà convention `docs/` khai đều có **đúng một** vai ghi được (FAIL khi thêm tầng mà quên owner) · ca hồi quy: `docs/iam/xxx/sad.md` (subfolder giả) **không** còn được phép trong khi `docs/iam/sad.md` được phép · `npm run gen` → `npm test` → `npm run gen:check` xanh |
| Phụ thuộc | — |
| Input tối thiểu | `rules.json → roles` · danh sách 8 nhóm trong [issue.md](issue.md) § Đính chính #4 |
| Output | `lib/rules.json`, `test/role-write-guard.test.js`, `test/roles.test.js`, bảng generated |
| Gate | — |

### Task #4 — #42: `isDeclaration` bỏ backtick + nghiêng

| Mục | Nội dung |
|---|---|
| Mô tả | Ô đầu bảng viết `` `ID` `` hoặc `_ID_` vẫn phải tính là **khai báo**; giữ nguyên link `[ID](...)` là *nhắc* |
| Điều kiện cần | ✅ Chốt C1: không bỏ link — bảng tham chiếu sẽ thành khai báo ⇒ `duplicate-id` giả |
| Tiêu chí hoàn thành | `parser.js:676` bỏ thêm `` ` `` và `_` · ca `isDeclaration`: `` \| `ORD-BR-032` \| `` → true · `\| _ORD-BR-033_ \|` → true · ô đầu là **link markdown** trỏ sang file khác (ID bọc trong ngoặc vuông kèm đường dẫn) → **false** · **ca end-to-end bắt buộc** (chỉ test `isDeclaration` là chưa đủ — còn cửa `fileType` ở `:460`): fixture `br.md` frontmatter `kind: BR` + bảng ID backtick ⇒ `artifacts` chứa ID loại `br` · chạy lại index trên dự án đích: số artifact `br` từ 3 lên ≥ 150 (hồ sơ có 173 ID duy nhất) |
| Phụ thuộc | — |
| Input tối thiểu | `lib/parser.js`, `test/parser.test.js:100` |
| Output | `lib/parser.js`, `test/parser.test.js` |
| Gate | — |

### Task #5 — #47: `stripYamlComment` + chặn cắt cụt im lặng

| Mục | Nội dung |
|---|---|
| Mô tả | Dời `stripYamlComment` xuống **sau** khi tách key/value, và biến giá trị nháy-hở ở chế độ thường thành lỗi có số dòng thay vì cắt cụt im lặng |
| Điều kiện cần | ✅ Chốt C3: chấp nhận lần chạy đầu số file index **giảm** vì file hỏng lộ ra `skipped` |
| Tiêu chí hoàn thành | `- text: "Nhắc issue #45 giữa câu"` parse ra `text` **nguyên văn** ở cả hai chế độ · chế độ thường với nháy hở ⇒ lỗi kèm số dòng, **không** trả giá trị cắt cụt · cả ba chỗ dùng `afterDash` (`:184`, `:202`, nhánh non-strict) tự gọi `stripYamlComment` — test cũ `parser.test.js:467` ("comment cuối dòng") vẫn xanh · 6 ca 5.1–5.6 trong comment của issue, ca 5.1 chạy **cả hai** chế độ · một ca mức `parseWorkflow` với `criteria[].text` chứa `#45` |
| Phụ thuộc | — |
| Input tối thiểu | `lib/parser.js:140` |
| Output | `lib/parser.js`, `test/parser.test.js` |
| Gate | — |

### Task #6 — #48: bọc `{_index, items}` cho hàm trả mảng

| Mục | Nội dung |
|---|---|
| Mô tả | `workflowStatus`, `workflowsByModule`, `orphans`, `governanceList` phải nói được "có file trượt index" — hiện trả thẳng hàng DB nên 2 workflow vô hình mà `workflows: 13` trông bình thường |
| Điều kiện cần | ✅ Chốt C4: một khuôn `{_index, items}` theo đúng `coverage()`; `stats()` **giữ phẳng** vì lý do đã ghi ở `traverser.js:258`. ✅ Chốt C5: `docgraph:index` giữ exit 0, cổng là `docgraph:check` |
| Tiêu chí hoàn thành | Bốn hàm trên trả `{ _index, items }`, `_index` = `indexFreshness(db)` · 4 MCP tool tương ứng trả kèm · `printHuman` in được cảnh báo của `_index` (không chìm trong object con) · test: rebuild corpus có 1 `workflow.yaml` hỏng ⇒ `workflowStatus()` và `workflowsByModule()` trả `skipped` không rỗng + `warning` khác `null` · `bin/index.js` vẫn exit 0 khi có file trượt, `docgraph:check` vẫn FAIL `index-error` |
| Phụ thuộc | — |
| Input tối thiểu | `lib/traverser.js`, `mcp/server.js` |
| Output | `lib/traverser.js`, `mcp/server.js`, `test/traverser.test.js`, `test/server.test.js` |
| Gate | — |

### Task #7 — Khuôn `workflow.yaml` khai đủ trường

| Mục | Nội dung |
|---|---|
| Mô tả | `TPL-workflow.yaml` khai tường minh mọi trường được phép: `context` (**danh sách dòng**, không dùng `\|`/`>`), `closure`, `criteria` + `verify`/`expect`, `questions[]`, `evidence` của bước |
| Điều kiện cần | ✅ C6 (không mở rộng parser) · ✅ D5 (`evidence` phải **bằng** `<id>.md`) · ✅ E4 (`questions[]` trong workflow) · ✅ E5 (**không** thêm bước `00-draft`, dùng `status: draft` + `approvals: []` sẵn có). `questions[]` cần trường `recommendation` — tiêu chí 5 của #43 đòi khuyến nghị mà schema gốc không có chỗ chứa |
| Tiêu chí hoàn thành | Khuôn khai đủ: `context` (danh sách dòng) · `closure` · `criteria[].{text,verify,expect,owner}` · `questions[].{text,layer,scope,answer,answered_by,recommendation}` · `steps[].evidence` · **không** xuất hiện `\|`, `>`, `{`, `}` trong khuôn · `test/templates.test.js` khẳng định đủ danh sách trường + kiểu (**không** dùng `grep -c` như issue đề xuất — đếm chuỗi pass giả) · `minipower-router-plan` bump **minor** + dòng CHANGELOG · `node bin/workflow-check.js` trên chính khuôn ⇒ 0 FAIL |
| Phụ thuộc | — |
| Input tối thiểu | `src/core/templates/TPL-workflow.yaml` |
| Output | `TPL-workflow.yaml`, `src/skills/minipower-router-plan/{SKILL.md,CHANGELOG.md}`, `test/templates.test.js` |
| Gate | — |

### Task #8 — 5 luật mới cho `workflow:check`

| Mục | Nội dung |
|---|---|
| Mô tả | Biến 4 luật đang là **lời** thành FAIL máy kiểm được, trong cùng một lần chạm `lib/workflow-check.js` |
| Điều kiện cần | #7 xong (khuôn khai đủ trường — bật FAIL trước là đỏ hàng loạt) · #1 xong (biết nguyên nhân thật) · `router-plan/SKILL.md:41` đã khai `NN-selfcheck`/`NN-evident` nhưng grep trong `lib/*.js` = **0 hit** |
| Tiêu chí hoàn thành | **5 luật, mỗi luật ≥1 ca FAIL + 1 ca PASS trong `test/workflow-check.test.js`:** (1) khoá ngoài schema → FAIL · (2) `questions[]` thiếu trường bắt buộc → FAIL, `layer: technical` thiếu `recommendation` → FAIL, `text` **trùng tuyệt đối** sau chuẩn hoá → FAIL (không dùng heuristic ≥80% như issue đề xuất — sẽ báo nhầm) · (3) kế hoạch thiếu bước `NN-selfcheck` hoặc `NN-evident` → FAIL · (4) số file `NN-*.md` ≠ số bước → FAIL · (5) `evidence` khác `<id>.md`, hoặc file khai không tồn tại / không có `## Bằng chứng` → FAIL · `answered_by` so `memory/tasks-config/members.json` (cảnh báo, dùng lại cơ chế `approved_by`) · một ca end-to-end ở `test/workflow-gate.test.js` (hiện 0 hit cho `evidence`): bước `done` thiếu bằng chứng ⇒ gate chặn lần gọi agent vai kế |
| Phụ thuộc | #7: danh sách trường hợp lệ · #1: nguyên nhân thật để chọn đúng điểm chặn |
| Input tối thiểu | `lib/workflow-check.js` (luật 9 `:301-317` và luật 10 `:250-280` giữ nguyên) |
| Output | `lib/workflow-check.js`, `test/workflow-check.test.js`, `test/workflow-gate.test.js`, `minipower-router-plan` (mục Tự kiểm) |
| Gate | — |

### Task #9 — #49: `protected_paths`

| Mục | Nội dung |
|---|---|
| Mô tả | Chặn mọi caller ghi vào `.minipower/core/**` — vùng là junction trỏ thẳng vào repo minipower |
| Điều kiện cần | ✅ Chốt D1: khai tên trong `rules.json`, kiểm **trước** nhánh thoát sớm `bin/role-write-guard.js:44`, áp mọi caller. ✅ Chốt D2: **không** ghi luật vào tài liệu nào — thông điệp hook là nơi duy nhất. Phần "agent chính chặn-mặc-định theo `writes`" **không** làm ở task này |
| Tiêu chí hoàn thành | `rules.json` có khoá `protected_paths` không rỗng, không chứa `.minipower` trần (`test/rules.test.js`) · agent chính (không `agent_type`) ghi `.minipower/core/x.js` → **exit 2**, stderr nêu "mở issue ở repo minipower" · agent chính ghi `.minipower/clients.json` → **exit 0** (canh phạm vi không nới ra cả `.minipower/**`) · subagent lạ ghi `.minipower/core/**` → exit 2 · agent vai → vẫn exit 2 (chống hồi quy `lib/role-write-guard.js:287-289`) · **ca `test/role-write-guard.test.js:242` được sửa lại** cho khớp luật mới (ca cũ đang khoá hành vi "agent chính → 0") · thêm `test/role-write-check.test.js`: file sửa *bên trong* junction **không** vào snapshot — ghi thành test để giới hạn này là *đã biết* |
| Phụ thuộc | — |
| Input tối thiểu | `bin/role-write-guard.js`, `lib/role-write-guard.js`, `lib/rules.json` |
| Output | 3 file trên + `test/role-write-guard.test.js`, `test/rules.test.js`, `test/role-write-check.test.js` |
| Gate | — |

### Task #10 — #31: 3 dòng văn bản còn thiếu

| Mục | Nội dung |
|---|---|
| Mô tả | Check `uc-no-fr` đã merge ở `302a45b` nhưng phần chặn **nguyên nhân gốc** chưa làm — agent vẫn bỏ trống `id:` đúng theo hướng dẫn template hiện tại |
| Điều kiện cần | — |
| Tiêu chí hoàn thành | `_template/feature/fr.md` nói rõ `id:` điền FR nào và `traces.refines` gom **mọi** UC · `docgraph/convention.md:93` thêm *"regex fallback chỉ tạo node, không tạo edge"* · `convention.md:99` dòng `FR → UC refines` ghi tên check `uc-no-fr` ở cột "Máy đọc" · **test canh mới**: mỗi `code` check trong `checker.js` (`duplicate-id`, `fr-no-ac`, `uc-no-fr`, `ac-no-test`) xuất hiện ≥1 lần trong `convention.md` ⇒ FAIL khi thêm check mà quên ghi vào bảng |
| Phụ thuộc | — |
| Input tối thiểu | `checker.js` (danh sách `code`) |
| Output | `_template/feature/fr.md`, `docgraph/convention.md`, `test/docs-consistency.test.js` |
| Gate | — |

### Task #11 — #50 + #41: § Viết tài liệu + comment có hạn sử dụng

| Mục | Nội dung |
|---|---|
| Mô tả | Hai mục luật vào cùng `contracts/shared-conventions.md`: nguyên tắc viết tài liệu (4 nhóm) và comment/thông tin **có hạn sử dụng** |
| Điều kiện cần | ✅ E1: **không** tạo `contracts/doc-writing.md`, nối § mới song song "§ Viết code" (`:42-69`). ✅ E3: `shortcut:` (`:66`) là **ngoại lệ duy nhất** của C1; thêm `security-debt:` đối xứng. Platform đã có bản của mình (`AGENTS.md:192`) — không chép ngược, chỉ nâng phần chung |
| Tiêu chí hoàn thành | `shared-conventions.md` có **§ Viết tài liệu** phủ 4 nhóm (chung · nghiệp vụ · kỹ thuật `sad/db/api/nfr` · README điều hướng) và **§ comment có hạn sử dụng** với bảng C1–C4 + bảng "thay comment bằng rào chắn" + ngoại lệ `security-debt:` · mỗi § **tự khai trạng thái** như `:44` đã làm (cứng bằng máy ở đâu, mềm ở đâu) · câu nào không FAIL được bằng máy thì viết "khuyến nghị", **không** viết "bắt buộc" · `npm run link:check` 0 gãy mới · `contracts/README.md` cập nhật nếu có mục lục |
| Phụ thuộc | — |
| Input tối thiểu | `contracts/shared-conventions.md`, Platform `AGENTS.md:192` (tham khảo, chỉ đọc) |
| Output | `contracts/shared-conventions.md`, `contracts/README.md` |
| Gate | — |

### Task #12 — #50: `must_read` theo vai

| Mục | Nội dung |
|---|---|
| Mô tả | Mỗi vai khai tài liệu quy ước phải đọc trước khi ghi; sinh vào `AGENT.md` của vai qua `npm run gen` |
| Điều kiện cần | #11 xong (có đường dẫn `#anchor` thật để trỏ). ✅ E2: làm **cả** `must_read` **và** hậu kiểm khung (#45) — `must_read` để agent học giọng văn/quy ước, hậu kiểm để máy bắt khi sai |
| Tiêu chí hoàn thành | `rules.json → roles[].must_read` có ở **mọi** vai · `test/rules.test.js`: mọi đường dẫn trong `must_read` **tồn tại trên đĩa** và anchor khớp heading thật ⇒ FAIL khi đổi tên mục mà quên sửa · 12 `AGENT.md` có vùng generated chứa danh sách đó · `npm run gen:check` xanh · tài liệu **không** hứa "hook kiểm việc đã đọc" (không có cơ chế đó) |
| Phụ thuộc | #11: đường dẫn + anchor của § mới |
| Output | `lib/rules.json`, `gen-agents-doc.js`, 12 `src/agents/*/AGENT.md`, `test/rules.test.js` |
| Gate | — |

### Task #13 — #44: khung BRD

| Mục | Nội dung |
|---|---|
| Mô tả | `BRQ`/`BPM` vào parser + 4 cạnh trace · `provider: file\|research\|survey` cho `LNK` · mục `05a`/`06a` Mermaid · cập nhật `DOC-03-brd.md` |
| Điều kiện cần | #4 xong (cùng đụng `isDeclaration`). ✅ F7: mục `NN-slug.md` **không khai `id`** ở frontmatter — nếu khai thì cửa `parser.js:444+460` chặn mọi ID khác loại trong bảng, thêm regex cũng vô ích. ✅ F8 `\d{2,4}` · ✅ F9 miễn rà link cho 3 provider · ✅ F10 AS-IS→BA, TO-BE→SA |
| Tiêu chí hoàn thành | `ID_RE` nhận `BRQ`/`BPM` dạng `\d{2,4}`; `KIND_MAP` có cả hai ⇒ `guessTypeFromId("BRQ-001")` trả `"brq"` **không** rơi về `"doc"` (rơi về `doc` thì lọt `duplicate-id` vì `DOC-NN` được miễn xét trùng) · 4 cạnh trace mới parse được · `provider: file\|research\|survey` không sinh cảnh báo tiêu chí 1 của `docgraph:links` (`test/links.test.js`) · `DOC-03-brd.md` có mục `05a`/`06a`, tách mục bằng **hậu tố chữ**, không thư mục con · **test canh mới**: mọi ID xuất hiện trong `src/core/templates/*.md` thuộc một họ parser nhận ⇒ chính test này bắt được bug 4 khuôn đang trace tới `BRQ` mà máy không đọc được · `rules.json` khai owner sơ đồ AS-IS→BA, TO-BE→SA |
| Phụ thuộc | #4: định nghĩa *declaration* đã ổn định |
| Input tối thiểu | `lib/parser.js`, `templates/DOC-03-brd.md`, `templates/TPL-link.md`, `docs-skeleton/_shared/brd/_index.md` |
| Output | `lib/parser.js`, `lib/links.js`, 4 file khuôn, `test/parser.test.js`, `test/templates.test.js`, `test/links.test.js` |
| Gate | — |

### Task #14 — #45: khung SAD 10 mục + 8 luật kiểm khung

| Mục | Nội dung |
|---|---|
| Mô tả | Khung SAD 10 mục (mục 8 có 6 tiểu mục cố định, mục 9 bắt buộc) · schema khung tài liệu vào `rules.json` · 8 luật C1–C8 chạy trong `docgraph:check`, mức FAIL + baseline |
| Điều kiện cần | #3 xong (**luật C5 đọc `roles[].writes`**) · #13 xong (C2/C5 kiểm cả khuôn BRD) · ✅ F4 schema vào `rules.json` không tạo file YAML thứ hai · ✅ F5 chạy ở `docgraph:check` trước, chưa làm `PostToolUse` · ✅ F6 FAIL + baseline theo khuôn `link-check.baseline.txt` · C4 mở rộng từ #41 (task #11) |
| Tiêu chí hoàn thành | `DOC-08-sad.md` 10 mục (hiện 8), `_shared/sad/_index.md` khai khớp · schema khung ở `rules.json`, `npm run gen:check` xanh · 8 luật C1–C8 trong `checker.js`, mỗi luật ≥1 ca FAIL + 1 ca PASS ở `checker.test.js` · **baseline hoạt động**: lệch đang có trong `docgraph-frame.baseline.txt` ⇒ `docgraph:check` xanh; thêm một lệch mới ⇒ **FAIL**; `--update-baseline` cập nhật được · dự án đích chạy `docgraph:check` sau khi cấp baseline ⇒ exit 0 (4/6 SAD lệch nằm trong baseline) |
| Phụ thuộc | #3: owner để C5 đối chiếu · #13: khuôn BRD để C2 kiểm |
| Input tối thiểu | SAD mẫu đã duyệt (nêu trong #45) · `lib/checker.js` (221 dòng, 4 luật) |
| Output | `templates/DOC-08-sad.md`, `docs-skeleton/_shared/sad/_index.md`, `lib/rules.json`, `lib/checker.js`, `docgraph-frame.baseline.txt`, `test/checker.test.js` |
| Gate | — |

### Task #15 — #46-B: khuôn tầng module và tầng dự án

| Mục | Nội dung |
|---|---|
| Mô tả | `_template/module/README.md` (đang thiếu) · `_template/project/section.md` (thư mục chưa có) · đồng bộ `_template/module/sad.md` theo khung 10 mục |
| Điều kiện cần | #14 xong — `module/sad.md:1-12` đang theo khung cũ (`id: {MOD}-CMP-NNN`, `traces.refines → FR`); viết trước khi chốt khung là viết hai lần. ✅ F11: **một** khuôn chung cho mục, không 19 khuôn theo DOC. ✅ F3: owner `nfr.md` = BA ⇒ **`AGENTS.md` § fan-out phải sửa theo** (đang nói SA giữ cả 4 file module-level, lệch `docs-skeleton/README.md:32`) |
| Tiêu chí hoàn thành | `_template/module/` đủ **5** file · `_template/project/section.md` tồn tại, chốt: frontmatter tối thiểu · `# NN — {Tiêu đề}` · `writer` lấy từ `_index.md` không khai lại · **không khai `id`** (theo F7) · `module/sad.md` khớp khung 10 mục của #14 · `AGENTS.md` § fan-out và `docs-skeleton/README.md` **nói cùng một owner** cho `nfr.md` (test `docs-consistency.test.js` so hai chỗ) · `test/skeleton.test.js` golden cập nhật · `docgraph:check` không đỏ vì `_template` (`indexer.js:31` `SKIP_DIR` đã bỏ qua) |
| Phụ thuộc | #14: khung SAD 10 mục chốt rồi mới viết khuôn module |
| Output | `_template/module/{README,sad}.md`, `_template/project/section.md`, `AGENTS.md`, `docs-skeleton/README.md`, `test/skeleton.test.js`, `test/docs-consistency.test.js` |
| Gate | — |

### Task #16 — #37: `WF-yyyyMMddHHmm` (UTC) + `duplicate-workflow-id`

| Mục | Nội dung |
|---|---|
| Mô tả | Đổi quy ước đặt tên workflow sang timestamp UTC trên toàn repo, và thêm luật chống trùng `id` cho docgraph |
| Điều kiện cần | ✅ F12: `id` **đổi theo** tên thư mục (giữ `WF-NNN` cho `id` thì vô nghĩa vì `indexer.js:218` khoá theo `id`) · múi giờ **UTC** · `WF-000-brainstorm` **đổi luôn**, không giữ ngoại lệ ⇒ sửa hằng `BRAINSTORM_WF` trong `cli/minipower.mjs`. ✅ F13: phía hook đã có luật 9 (`workflow-check.js:301-317`), chỉ còn docgraph |
| Tiêu chí hoàn thành | `grep -rn "WF-NNN\|WF-000" src/ cli/` ⇒ **0 hit** (hiện 70 hit trong 40+ file) · `test/docs-consistency.test.js` canh điều này ⇒ FAIL khi sót · `router-plan/SKILL.md:22` đổi luật đánh số thành sinh timestamp UTC · luật `duplicate-workflow-id` mức **FAIL** trong `checker.js` + ca test (hai `workflow.yaml` cùng `id` ⇒ FAIL, không im lặng ghi đè như `indexer.js:218`) · lệnh migrate cây `brainstorm/` cũ vẫn chạy (test hiện có xanh) · `npm run link:check` — soát diff rồi mới `--update-baseline` |
| Phụ thuộc | — |
| Input tối thiểu | 70 vị trí đã khảo sát trong #37 |
| Output | `cli/minipower.mjs`, `lib/checker.js`, `TPL-workflow.yaml`, `convention.md`, 12 `AGENT.md` + `_common.md`, 4 `minipower-review-*`, `project-skeleton/`, `README.md`, test tương ứng |
| Gate | — |

### Task #17 — Dọn backlog GitHub

| Mục | Nội dung |
|---|---|
| Mô tả | Tách 2 issue mới, đóng #30, sửa mô tả 4 issue có chẩn đoán sai |
| Điều kiện cần | #3 xong (điều kiện đóng #30 là test "mọi đường dẫn có đúng một owner" xanh) · ✅ C2: check "file loại X mà 0 artifact loại X" **tách issue riêng mức WARN** · ✅ D1: phần "agent chính chặn-mặc-định theo `writes`" **tách issue riêng** |
| Tiêu chí hoàn thành | 2 issue mới tồn tại, mỗi issue nêu rõ cơ chế máy kiểm + lý do tách · #30 đóng kèm bằng chứng test xanh · mô tả #42/#45/#46/#49 được sửa (hoặc có comment đính chính ghim) để người đọc sau không thi hành theo chẩn đoán sai · bảng chỉ mục `issues/README.md` không lệch |
| Phụ thuộc | #3: bằng chứng để đóng #30 |
| Output | GitHub issues |
| Gate | **⏸ người** — ghi ra ngoài |

### Task #18 — Review toàn bộ + ký

| Mục | Nội dung |
|---|---|
| Mô tả | Soát chéo 16 task: luật mới có FAIL thật không, có luật nào vẫn chỉ là lời không, có chỗ nào nới gate mà không ai duyệt không |
| Điều kiện cần | #1–#17 xong |
| Tiêu chí hoàn thành | `npm test` · `npm run gen:check` · `npm run link:check` · `npm run docgraph:check` · `npm run version:check` — **tất cả xanh** · mỗi quyết định A1–F13 trong [issue.md](issue.md) đối chiếu được với **một** test hoặc một dòng code (bảng đối chiếu trong § Nhật ký review) · không điều kiện cứng nào bị hạ mức xuống "lời" so với kế hoạch · mọi lá đã chạm có `metadata.version` bump + dòng `CHANGELOG.md` · người ký kết luận đạt / chưa đạt |
| Phụ thuộc | Tất cả |
| Output | § Nhật ký review + § Ký của file này |
| Gate | **review** |

## Nhật ký đo #1

Đo 2026-12-23 trên `D:\Working\LLA\platform` (chỉ đọc).

| # | Câu hỏi | Kết quả | Bằng chứng |
|---|---|---|---|
| 1 | Bản cài có luật 10 không? | **Có, và không thể cũ** | `.minipower/core` là **Junction → `src/core` của repo minipower** ⇒ bản cài luôn bằng working tree hiện tại, không có khái niệm "bản cài cũ" sau khi repo đã merge. Luật 10 vào từ `c44f69c` **2026-12-01 11:35**, quy tắc `selfcheck`/`evident` từ `37055e8` **2026-12-05 14:54** |
| 2 | Hook `workflow-gate` có được cài không? | **Có** | `.claude/settings.json:39` — `PreToolUse` gọi `bin/workflow-gate.js` |
| 3 | Vi phạm xảy ra trước hay sau khi có luật? | **Sau** | `WF-010-num-debt-closure/workflow.yaml` mtime **2026-12-17 23:48** — sau luật 10 **16 ngày**, sau `37055e8` **12 ngày**. Thư mục chỉ có đúng `workflow.yaml`, **0 file bước**, trong khi `05-adr-accept` là `done`. `WF-001-org-app-crud` mtime 2026-12-01 14:57 (sau luật 10 3h22m), 6 bước `done` / 0 file |
| 4 | `workflow-check.js workflows/` trả gì hôm nay | **17 workflow · 31 lỗi · 1 cảnh báo**, exit 1 | Luật 10 bắt đúng cả hai ca ngay lần chạy đầu — tức luật **không hỏng**, chỉ là **chưa ai chạy đúng lúc** |
| 5 | **Kết luận** | **(b) — luật có, hook có, nhưng không điểm nào kích hoạt** | `.claude/settings.json:35` `matcher: "Agent\|Task"` ⇒ `workflow-gate` chỉ chạy khi phiên chính **gọi subagent**. `WF-010-num-debt-closure` có bước `owner: agent-chính` ⇒ agent chính tự làm, không gọi subagent, **không tool call nào kích hoạt gate**; và không ai gọi `workflow:check` bằng tay |

⇒ **Task #2 (`.minipower/VERSION`) vẫn làm nhưng không còn là lời giải cho #52** — vì junction đã loại trừ giả thuyết bản cũ. Giá trị còn lại của VERSION: dự án nào cài bằng **copy** (không junction) thì mới cần, và để `install --check` phát hiện lệch.

⇒ **Task #8 đi đúng hướng đã chốt**: điểm chặn phải nằm ở **lúc lập kế hoạch** (luật 3) và **lúc duyệt kế hoạch** (luật 4 — tạo sẵn file bằng chứng), vì thời điểm `status → done` của agent chính **không có tool call nào để hook bám vào**.

### Phát hiện phụ (ngoài phạm vi task #1, đã mở trong 31 lỗi)

| Phát hiện | Liên quan |
|---|---|
| 2 cặp `id` trùng còn nguyên: `WF-010` ×2, `WF-012` ×2 | #37 — xác nhận xung đột thật, luật 9 bắt được nhưng chưa ai sửa |
| 2 file YAML **không đọc được**: `WF-011` (*"khoá `closure` vừa có giá trị vừa có danh sách object"*), `WF-014` (*"chuỗi nhiều dòng `\|` `>` chưa hỗ trợ"*) | #48 mục 2+3 — đúng ca "workflow vô hình"; `closure` hỏng vì khuôn **chưa khai** cấu trúc nên người tự nghĩ ⇒ củng cố task #7 |
| 3 bước khai `owner: agent-chính` — không phải id vai | Chưa issue nào nêu. `agent-chính` không có trong `roles[].id` |
| 3 `type` ngoài enum: `design`, `maintenance`, `governance` | Chưa issue nào nêu — **cần quyết định**, xem câu hỏi dưới |

## Nhật ký tự kiểm

| Lần | Tiêu chí chưa đạt | Cách xử lý | Kết quả |
|---|---|---|---|
| 1 | Task #3 tiêu chí 1.6 — `docs/iam/xxx/sad.md` (thư mục feature giả) vẫn ghi được | Không phân biệt được bằng đường dẫn với tầng-3 hợp lệ `docs/{module}/{feature}/sad.md`. Ba task liên tiếp (#3 → #14 → #15) đều dừng đúng chỗ, không ai tự thêm luật thứ 9 | **Còn mở** — khuôn `module/README.md` nay có **sổ feature** làm nguồn đối chiếu; luật máy so thư mục con với sổ chưa có. Động cơ tạo thư mục giả đã mất (module-level ghi được) |
| 2 | Task #14 — *"dự án đích `docgraph:check` exit 0 sau khi cấp baseline"* | Không đạt được bằng việc của #14: 169 FAIL còn lại là **trace** (167 `duplicate-id` + 2 `index-error`), có sẵn từ trước, cố ý không đi qua baseline (F6 chỉ phủ C1–C8) | **Còn mở** — xem § Câu hỏi còn lại, mục 3 |
| 3 | Báo cáo lệch nhau về `link:check` (một nhánh báo 37 gãy mới ở `src/agents/*/AGENT.md:23`, nhánh khác báo 0) | Tự chạy lại thay vì tin một phía: `0 MỚI`. 37 link kia là ảnh chụp giữa lúc nhánh `rules.json` đang ghi — `AGENT.md` sinh trước khi heading `contracts/` tồn tại | **Đã đóng** |
| 4 | Nghi `duplicate-id` ×167 trên dự án đích là **hồi quy do C1** (ID in nghiêng / backtick nay thành khai báo) | Truy `declaration` của `BPF-AC-001`: `ac.md:17` (ô bảng, backtick — mới) + `ac.md:31` (h2) được `declarationsInFile` gộp làm một; chỗ trùng thật là `tc.md:176` = `\| BPF-AC-001 \| BPF-TC-001 \|`, ID **trần**, đã là khai báo từ trước | **Đã đóng — không phải hồi quy.** Nguyên nhân thật: bảng ánh xạ AC→TC đặt AC ở cột đầu; xem § Câu hỏi còn lại, mục 3 |
| 5 | `version:check` WARN 12 agent đổi mà chưa bump | Hai task cùng chạm vùng generated của `AGENT.md` (#12 thêm `must_read`, #16 đổi quy ước tên workflow); không nhánh nào tự bump để khỏi giẫm lên nhau | **Đã đóng** — agent chính bump minor 1.1.0 → 1.2.0 cho cả 12 + dòng CHANGELOG; `version:check` → `0 lá / agent đổi mà quên bump` |

## Nhật ký review

Đối chiếu **từng** quyết định A1–F13 với một test hoặc một dòng code (tiêu chí của task #18).

| QĐ | Bằng chứng máy kiểm được |
|---|---|
| A1 | Không đổi code. Grep `"agent vai không gọi agent khác"` trong Platform = 0 match; `AGENTS.md:136` của Platform nói trùng khớp ⇒ #51 đóng, ADR-047 QĐ-4 giữ nguyên |
| B1 · B4 | #38 đóng · #14 nhận comment đính chính |
| B2 | `_template/feature/fr.md` (hướng dẫn `id` + `traces.refines`) · `convention.md` ×2 · test tự đọc mọi `code:` trong `checker.js` rồi đòi có mặt trong `convention.md` |
| B3 · F1 · F2 | `rules.json → roles[].writes` +24 glob · `ownersOf()` trên 277 file: **40 → 0** không owner, 0 file >1 owner · test bất biến dựng corpus từ chính `docs-skeleton/` · #30 đóng |
| C1 | `parser.js` `isDeclaration` → `.replace(/[\`*_]/g, "")`; biên `\b` → lookaround (nếu không thì `_ID_` không bao giờ tới được `isDeclaration`) · 5 ca gồm ca ô đầu là link → `false` · ca end-to-end `parseMarkdown` |
| C2 | Tách issue **#55** |
| C3 | `parser.js:155-163` dời `stripYamlComment` sau khi tách key/value; `checkOpenQuote()` dùng chung hai chế độ · 6 ca 5.1–5.6 + ca `parseWorkflow` · một ca cũ (`doesNotThrow` cho nháy hở) **đổi thành ném lỗi** |
| C4 · C5 | `traverser.js` helper `listed()` → `{_index, items}` cho `orphans`/`workflowStatus`/`workflowsByModule`/`governanceList`; `stats()` giữ phẳng · `bin/query.js` thêm `printIndex()` (trước đó `_index` bị nén thành một dòng JSON) · `bin/index.js` **không đổi**, vẫn exit 0 |
| C6 · C7 · D5 · E4 · E5 | `TPL-workflow.yaml` khai `context` (danh sách dòng) · `closure` (một dạng) · `criteria[]` · `questions[]` + `recommendation` · `steps[].evidence`; không `\|` `>` `{` `}`; không thêm `00-draft` · `workflow-check.js` luật **11** (khoá lạ) · **12** (questions) · **15** (`evidence ≡ <id>.md`) |
| D1 · D2 | `rules.json → protected_paths: [".minipower/core/**"]`; `bin/role-write-guard.js` kiểm **trước** nhánh thoát sớm `:44` · 4 loại caller đều exit 2, `.minipower/clients.json` exit 0 · ca `:242` đã sửa lại · luật không nằm trong tài liệu nào, chỉ trong `protectedMessage()` |
| D3 | § Nhật ký đo #1 (kết luận **(b)**) · `cli/minipower.mjs` ghi `.minipower/VERSION`, `--check` FAIL khi lệch/thiếu · test install |
| D4 | `workflow-check.js` luật **13** (thiếu `NN-selfcheck`/`NN-evident`) · luật **14** (số file `NN-*.md` ≠ số bước) · e2e `workflow-gate`: kế hoạch thiếu hai bước ⇒ chặn **ngay lần gọi agent vai đầu tiên** |
| E1 · E3 | `contracts/shared-conventions.md` § **Viết tài liệu** + § **Thông tin có hạn sử dụng** (C1–C4, `shortcut:` là ngoại lệ duy nhất, thêm `security-debt:`), mỗi § tự khai cứng/mềm |
| E2 | `rules.json → roles[].must_read` 12/12 vai · test dựng slug kiểu GitHub từ heading thật rồi đối chiếu ⇒ đổi tên heading là đỏ · 12 `AGENT.md` có dòng generated, nhãn ghi thẳng "luật mềm, không hook nào kiểm" |
| F3 | `nfr.md` → business-analyst ở **cả ba** nguồn (`rules.json` · `AGENTS.md:31` · `docs-skeleton/README.md:32`) · test so ba nguồn |
| F4 · F5 · F6 | `rules.json → document_frames` (+217 dòng, không tạo file YAML thứ hai) · 8 luật C1–C8 trong `checker.js` chạy ở `docgraph:check` · mức FAIL + baseline theo dự án; đo: 188 mục → baseline → bỏ 1 dòng thì lộ **đúng 1** mục mới có tên |
| F7 · F11 | Mục `NN-slug.md` không khai `id`: ghi vào `DOC-03-brd.md`, `_shared/brd/_index.md`, `_template/project/section.md` · test khoá hành vi: cùng bảng BRQ, file **có** `id: DOC-03` ⇒ BRQ rơi xuống `references` |
| F8 | `BRQ`/`BPM` `\d{2,4}` đặt ở `STANDALONE_RE` (**không** `ID_RE` — `ID_RE` bắt buộc có mã module, thêm vào đó thì `BRQ-001` trần vẫn không match, trái quyết định "không prefix giả") · `guessTypeFromId` trả `brq`/`bpm`, không rơi về `doc` |
| F9 | `links.js` `STATIC_PROVIDERS` miễn tiêu chí 1 cho `file\|research\|survey` · 3 provider × 2 ca + ca canh phạm vi (`provider: notion` vẫn bị soi) |
| F10 | `_shared/brd/_index.md`: `05a` → BA, `06a` → SA. **Đính chính:** không cần sửa `rules.json` — nhánh `_index.md` của `role-write-guard` không tra `writes`; dòng ghi chú sai đã gỡ |
| F12 · F13 | `grep "WF-NNN\|WF-000" src/ cli/ README.md` ⇒ **0 hit** (trước: 70) + test canh · `id` ≡ tiền tố folder, giờ **UTC**, `BRAINSTORM_WF` đổi theo · luật `duplicate-workflow-id` FAIL đọc **đĩa** (DB chỉ còn một hàng vì `indexer.js:218` đã ghi đè) |

**Cổng kiểm cuối, agent chính tự chạy:** `npm test` **1.048 pass / 0 fail** (829 hooks + 219 docgraph; 1 skipped là guard môi trường `!BASH`) · `gen:check` đồng bộ · `link:check` 0 gãy mới (15 nợ baseline, không tăng) · `docgraph:check` OK · `version:check` 0 lá/agent quên bump.

## Câu hỏi còn lại — phát sinh khi thi hành, chưa quyết

| # | Câu hỏi | Nguồn |
|---|---|---|
| 1 | `type` của workflow: Platform dùng `design`, `maintenance`, `governance` ngoài enum `feature\|bugfix\|refactor\|research` | Đo task #1 |
| 2 | `owner: agent-chính` (3 bước trên Platform) hiện FAIL vì không phải id vai | Đo task #1 |
| 3 | 167 `duplicate-id` của Platform đến từ bảng ánh xạ **AC→TC** trong `tc.md` đặt AC ở cột đầu — mà quy ước docgraph coi ô đầu bảng là *khai báo*. Đổi khuôn `tc.md` (TC ở cột đầu) hay nới luật? | Truy vết mục 4 § Nhật ký tự kiểm |
| 4 | `done_when` (criteria **cấp workflow**, `WF-014` đang dùng) không có chỗ thay thế trong khuôn mới ⇒ sẽ FAIL theo luật 11 | Task #7, #8 |
| 5 | Luật 11 chỉ soi cấp workflow + cấp bước. Khoá lạ trong `runs[]` (`result` 70 lần, `note` 16) và trong item của `decisions[]` chưa bị soi — có mở rộng không? | Task #8 |
| 6 | `must_read` trỏ `contracts/`, mà `minipower install` **không** đưa `contracts/` sang dự án đích (`.minipower/core` chỉ có `src/core/`) ⇒ agent ở dự án đích không mở được link | Task #12 |
| 7 | `docgraph:links` tiêu chí 8 vẫn đòi `url`; `provider: file` theo #44 để `url` trống ⇒ sinh `link-missing-field` | Task #13 |
| 8 | `_template/module/sad.md` giữ `id: {MOD}-CMP-NNN` ⇒ `{MOD}-NFR-*` khai trực tiếp ở mục 9 **không vào graph** (đúng lớp vấn đề F7, nhưng F7 chỉ chốt cho `project/section.md`) | Task #15 |
| 9 | Baseline khung đặt **theo dự án** (`<gốc dự án>/docgraph-frame.baseline.txt`) thay vì cạnh script như `link-check.baseline.txt` — vì minipower không có `docs/` nên file ở `src/core/hooks/` sẽ không bao giờ được đọc | Task #14 |
| 10 | Luật máy so thư mục `docs/{module}/*/` với **sổ feature** ở `{module}/README.md` (chặn thư mục feature giả) — có làm không, làm ở đâu | Nợ #1 § Nhật ký tự kiểm |

## Ký

| Kết luận | Người ký | Ngày |
|---|---|---|
| | | |
