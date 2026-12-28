---
wrk: WRK-005
title: Khung tài liệu và cơ chế ép khuôn — quyết định cho epic 3 đợt
github: 53
created: 2026-12-23
---

# Khung tài liệu và cơ chế ép khuôn — quyết định cho epic 3 đợt

GitHub: #53

## Bối cảnh

Epic #53 gom 12 issue phát sinh từ một phiên rà soát khung tài liệu trên dự án thật (Platform — 8 module, 413 file trong phạm vi index), cộng 5 issue liên quan. Trước khi thi hành, toàn bộ 16 issue được soát lại trên code thật của cả hai repo. Kết quả: **4 chẩn đoán trong issue sai hướng** và **2 lỗ hổng chưa issue nào gọi tên**. Hồ sơ này ghi bộ quyết định đã chốt cho từng issue, để lần thi hành không phải phán đoán lại.

Ranh giới hai repo: Platform cài minipower qua junction (`.minipower/core` → `src/core`, `.agents/minipower-agent-*` → `src/agents`), nên Platform đọc thẳng file của minipower, không có bản sao riêng.

## Mục tiêu

Mọi issue trong epic #53 có đủ tiền đề để thi hành mà không cần hỏi lại, và mỗi fix kèm **cơ chế máy kiểm** — đúng tiêu chí chung của epic: *luật đúng nhưng là lời thì không giữ được*.

## Đính chính chẩn đoán (phải sửa mô tả issue trước khi thi hành)

| # | Issue nói | Đo lại trên code |
|---|---|---|
| 1 | **#42** — indexer bỏ qua `br.md` (allowlist tên file) | Không có allowlist nào; indexer quét mọi `.md` (`indexer.js:71,81-85`). Gốc thật: `parser.js:676` `isDeclaration` bỏ `**` nhưng **không bỏ backtick** ⇒ `` `BPF-BR-007` `` thành *nhắc*, không thành *khai*. **Chạm mọi loại ID**, không riêng BR. Đo thật: 173 ID BR duy nhất trong các `br.md` của Platform, index có 3 |
| 2 | **#49** — ngoài `writes` thì guard cho qua | `bin/role-write-guard.js:44` — **agent chính thoát sớm, không đọc đường dẫn nào**. Với agent vai thì `lib/role-write-guard.js:210` đã chặn-mặc-định sẵn. Hành vi này đang bị test `role-write-guard.test.js:242` khoá ⇒ sửa là phải sửa test cũ |
| 3 | **#45 / #53** — *"không ai sở hữu ⇒ ai cũng ghi được"* | **Ngược**: `decideWrite` (`lib/role-write-guard.js:228`) mặc định **từ chối** ⇒ đang chặn cả 12 vai. Triệu chứng thật là *"không ai ghi được"*; đề xuất "đổi sang chặn mặc định" là thừa |
| 4 | **#45** — 12 đường dẫn `docs/` không owner · **#46** — `_template/feature/fr.md` trùng pattern tình cờ | Chạy `ownersOf()` trên 277 file `docs/` thật: **40 file / 8 nhóm** không owner, gồm **toàn bộ 11 file `_template/**`** (`lib/role-write-guard.js:75-81` `reservedDocsSegmentOk` chặn mọi glob có ký tự đại diện ở đoạn `_*`). Patch đề xuất phủ 28/40 — thiếu `docs/README.md`, `_shared/changes/README.md`, `_shared/guide/**` lồng sâu, file module-level ngoài 5 tên chuẩn (`iam/permission-catalog.md`, `iam/policy-catalog.md`) |
| 5 | **Tự đính chính** — tôi từng báo `duplicate-workflow-id` là thất bại im lặng hoàn toàn | Sai. `workflow-check.js:301-317` **đã có Luật 9** (hai `workflow.yaml` cùng `id` → FAIL), và `bin/workflow-check.js:38-39` luôn so với mọi workflow dưới `workflows/`. Chỉ **docgraph** là im: `indexer.js:218` `deleteWorkflow(id)` rồi `upsert` ⇒ file sau ghi đè file trước |

## Hai lỗ hổng chưa issue nào gọi tên

1. **Hook đang thưởng cho hành vi sai.** SA bị chặn ở `docs/iam/sad.md` (module-level, không owner) nhưng **được phép** ở `docs/iam/xxx/sad.md` ⇒ đúng triệu chứng gốc #30: agent tạo subfolder giả. Patch `rules.json` thuần, không phụ thuộc #44/#45.
2. **Lỗ thật của #52.** `minipower-router-plan/SKILL.md:41` bắt kế hoạch phải có `NN-selfcheck` + `NN-evident`, *"thiếu hai bước này → kế hoạch chưa hợp lệ"* — grep hai từ này trong `src/core/hooks/lib/*.js` = **0 hit**. Luật 10 (`workflow-check.js:261-276`) kiểm *bước done có file chưa*, nhưng **không ai kiểm kế hoạch có yêu cầu bằng chứng hay không**. Đây là "lần thứ 6".

## Quyết định

Người chốt: chủ repo · 2026-12-23 · qua lượt hỏi trọn gói (2 vòng, vòng 2 bổ sung dẫn chứng code cho 15 mục).

### A. Chính sách

| # | Quyết định | Lý do |
|---|---|---|
| A1 | **Đóng #51** — không đổi nguyên tắc điều phối | Tiền đề của issue sai ở **cả hai** repo: câu luật nằm ở minipower (`minipower-router/SKILL.md:3`, `minipower-router-plan/SKILL.md:3`), Platform không có bản sao (grep 0 match) và `AGENTS.md:136` của Platform nói **trùng khớp** (*"Không xây chuỗi agent tự bàn giao"*). ADR-047 QĐ-4 giữ nguyên |

### B. Sổ sách

| # | Quyết định |
|---|---|
| B1 | Đóng **#38** — code (`2c9e7a0`) + hồ sơ `WRK-004` đã xong |
| B2 | **#31**: làm nốt 3 dòng văn bản (template `fr.md` hướng dẫn điền `id` + gom `traces.refines`; `convention.md` ghi tên check vào bảng chiều trace; bỏ câu *"regex fallback"* gây hiểu nhầm) rồi mới đóng. Code + test đã xong ở `302a45b` |
| B3 | **#30**: tách phần `rules.json` (glob module-level) thành bug riêng **làm ngay** — đang chặn thật; #30 đóng theo bug đó |
| B4 | **#14**: không mở lại, comment đính chính (deliverable `contracts/doc-writing.md` không tồn tại), việc thật giao cho #50 |

### C. Đợt 1 — docgraph

| # | Quyết định | Ghi chú thi hành |
|---|---|---|
| C1 | #42 — `isDeclaration` bỏ thêm **backtick + nghiêng `_ID_`**; **không** bỏ link `[ID](...)` | Bỏ link sẽ biến ô bảng *tham chiếu* thành *khai báo* ⇒ `duplicate-id` giả |
| C2 | #42 ý 3 — **tách issue riêng**, check *"có file loại X mà 0 artifact loại X"* ở mức **WARN** | #42 giữ đúng bản chất hotfix; WARN vì dự án vừa `init` có `br.md` rỗng |
| C3 | #47 — sửa mục mảng **và** chặn **cắt cụt im lặng** ở chế độ thường | Giá trị nháy-hở thành lỗi có số dòng. Lần chạy đầu số file index sẽ **giảm** (file hỏng lộ ra `skipped`) — đúng "no silent fallback" |
| C4 | #48 — mọi hàm trả mảng trong `traverser.js` bọc **`{ _index, items }`** | Một khuôn duy nhất, theo đúng `coverage()` (`traverser.js:211-214`). `stats()` giữ phẳng vì lý do đã ghi ở `:258` |
| C5 | #48 — `docgraph:index` **giữ exit 0**; cổng là `docgraph:check` (đã FAIL `index-error`, `checker.js:33-35`) | Một cổng, không hai |
| C6 | #48 — `context` là **danh sách dòng**, **không** thêm hỗ trợ `\|`/`>` vào parser | Không mở rộng bề mặt parser tự viết |
| C7 | #48 — luật "khoá lạ" của `workflow:check` **FAIL ngay** | **Ràng buộc thứ tự bắt buộc:** sửa `TPL-workflow.yaml` khai đủ `context`/`closure`/`criteria` **trước**, rồi mới bật FAIL — làm ngược thì mọi `workflow.yaml` của Platform đỏ cùng lúc |

### D. Đợt 1 — hook và bằng chứng

| # | Quyết định | Ghi chú thi hành |
|---|---|---|
| D1 | #49 — `protected_paths` khai tên trong `rules.json` (`.minipower/core/**`), kiểm **trước** nhánh thoát sớm, áp **mọi caller** | Không chặn `.minipower/clients.json`, `snap-*.json`, `minipower.sqlite` (dự án ghi hợp lệ). Phần "agent chính chặn-mặc-định theo `writes`" **tách issue riêng** — gần chắc chặn oan `memory/`, `workflow.yaml` |
| D2 | #49 — luật *"hai repo không sửa trực tiếp nhau"* **không ghi vào tài liệu nào** | Tránh Platform phụ thuộc văn bản minipower. Luật sống bằng **thông điệp của hook** khi chặn, không bằng lời |
| D3 | #52 — **đo trước**: hai workflow đỏ là do bản cài cũ hơn `37055e8` hay luật 10 có mà không ai kích hoạt. Thêm `.minipower/VERSION` | Chưa phân biệt được thì mọi mã mới là phán đoán — đúng lý do issue lặp 6 lần |
| D4 | #52 — hai điểm chặn: **(1)** `workflow:check` FAIL khi kế hoạch thiếu `NN-selfcheck`/`NN-evident`; **(4)** tạo sẵn file bằng chứng rỗng (chỉ `## Bằng chứng`) ngay khi duyệt kế hoạch, FAIL khi số file ≠ số bước | Không mở slot hook mới (`install-fragments.js:22,26` chỉ hiểu `prompt` và `pre_tool`). (4) đảo "nhớ tạo file" thành "nhớ xoá file" |
| D5 | #52 — **thêm trường `evidence:`**, luật: phải **bằng** `<id>.md`, file đó tồn tại và có `## Bằng chứng`; lệch ⇒ **FAIL** | Giữ luật 10 nguyên vẹn; `evidence` là ô bắt buộc điền để agent không quên, không phải nguồn chân lý thứ hai |

### E. Đợt 2 — luật

| # | Quyết định |
|---|---|
| E1 | #50 — nối **"§ Viết tài liệu"** vào `contracts/shared-conventions.md`, song song "§ Viết code" (`:42-69`). **Không** tạo `contracts/doc-writing.md` |
| E2 | #50 — **cả hai**: `must_read` trong `rules.json → roles[]` (sinh vào `AGENT.md` qua `npm run gen`) để agent học giọng văn + quy ước; **và** hậu kiểm khung của #45 để máy bắt khi làm sai. Loại phương án hook giữ state trong phiên |
| E3 | #41 — **nâng lên minipower**: bảng C1–C4 vào `shared-conventions.md` § Viết code; `shortcut:` là **ngoại lệ duy nhất** của C1; thêm `security-debt:` cho comment cảnh báo lỗ hổng đang tồn tại. Platform đã tự làm (`AGENTS.md:192` + ADR `2026-12-17_platform_code-doc-trace.md`), minipower chưa (grep 0 match) |
| E4 | #43 — sổ câu hỏi là **`questions[]` trong `workflow.yaml`** |
| E5 | #43 — **không** thêm bước giả `00-draft`, **không** thêm trạng thái mới; dùng `status: draft` + `approvals: []` đã có (`TPL-workflow.yaml:15,20`) |

### F. Đợt 3 — khung tài liệu

| # | Quyết định |
|---|---|
| F1 | Tách **#46-A** (patch `rules.json`: owner `_template/**` + module-level) làm **trước cả #44** — bug chặn 40 file, độc lập nội dung khuôn |
| F2 | #45 — khai owner cho **cả 40 file / 8 nhóm**, không tách nhóm 5–8 |
| F3 | #46 — owner `nfr.md` (cả khuôn lẫn nội dung) là **BA**; `AGENTS.md` § fan-out phải sửa theo cho khớp `docs-skeleton/README.md:32` |
| F4 | #45 — schema khung tài liệu vào **`rules.json`** (SSOT rules-as-data), không tạo file YAML thứ hai |
| F5 | #45 — hook chạy ở **`docgraph:check`** (CI) trước; chưa làm `PostToolUse` |
| F6 | #45 — 8 luật C1–C8 **FAIL + baseline**, dùng lại khuôn `link-check.baseline.txt` (1.186 byte): lệch đang có vào baseline, mọi lệch **mới** đỏ. Không chọn WARN vì đó đúng là dạng "luật là lời" đã thất bại 4 lần |
| F7 | #44 — mục `NN-slug.md` **không khai `id`** ở frontmatter ⇒ bảng `BRQ` khai được, **0 dòng code sửa**. Chứng minh bằng parser thật: file có `id: ORD-FR-001` thì `ORD-AC-001` trong ô đầu bảng chỉ là *reference*; bỏ dòng `id` đi thì thành *declaration* (cửa `parser.js:444` + `:460`) |
| F8 | #44 — dãy số BRQ/BPM dùng **`\d{2,4}`**, đồng nhất `ID_RE` |
| F9 | #44 — **miễn** tiêu chí rà link cho `provider: file\|research\|survey` (sửa `links.js`) |
| F10 | #44 — sơ đồ **AS-IS → BA**, **TO-BE → SA** |
| F11 | #46 — **một** khuôn `_template/project/section.md` chốt phần khung chung (frontmatter tối thiểu, `# NN — {Tiêu đề}`, `writer` lấy từ `_index.md` không khai lại, **không khai `id`** theo F7). Không làm 19 khuôn theo DOC |
| F12 | #37 — đổi sang **`WF-yyyyMMddHHmm-slug`**, bỏ 3 chữ số; **`id` đổi theo tên thư mục** (giữ `WF-NNN` cho `id` thì vô nghĩa vì `indexer.js:218` khoá theo `id`); múi giờ **UTC**; **`WF-000-brainstorm` đổi sang timestamp**, không giữ ngoại lệ (sửa hằng `BRAINSTORM_WF` trong `cli/minipower.mjs` theo). Phạm vi: 70 lần xuất hiện trong 40+ file |
| F13 | #37 — thêm luật **`duplicate-workflow-id`** cho **docgraph** (`checker.js`); phía hook đã có Luật 9 |

## Phạm vi

- **Làm:** thi hành 16 issue theo thứ tự `#46-A → #44 → #45 → #46-B`, đợt 1 và đợt 2 theo bảng trên; mỗi hạng mục kèm test máy kiểm.
- **Không làm:** đổi ADR-047 QĐ-4 (A1) · tạo `contracts/doc-writing.md` (E1) · mở slot hook mới cho `Stop`/`SessionEnd` (D4) · hỗ trợ `|`/`>` trong parser YAML (C6) · ghi luật ranh giới hai repo vào tài liệu (D2) · sửa trực tiếp bất cứ gì trong repo Platform từ phiên này.

## Thứ tự thi hành

```
Đợt 1 — nền (đo lường tin được)
  #46-A patch rules.json (bug chặn 40 file, gồm phần rules.json của #30)
  #42 (C1) · #47 (C3) · #48 (C4 C5 C6 → rồi C7) · #49 (D1) · #52 (D3 đo trước → D4 D5)
Đợt 2 — cơ chế
  #31 nốt 3 dòng (B2) · #50 (E1 E2) · #41 (E3) · #43 (E4 E5)
Đợt 3 — khung
  #44 (F7 F8 F9 F10) → #45 (F2 F4 F5 F6) → #46-B (F3 F11)
Độc lập
  #37 (F12) · #42-ý-3 tách (C2) · #37-F13 · issue tách từ D1
```

Ràng buộc thứ tự trong đợt: `TPL-workflow.yaml` khai đủ trường **trước** C7 · patch `rules.json` của #45 **trước** luật C5 (luật đọc `roles[].writes`).

## Tham chiếu

- GitHub: [#53](https://github.com/hoangnh2412/minipower/issues/53) (epic) · 16 issue thành phần: #14 #30 #31 #37 #38 #39 #41 #42 #43 #44 #45 #46 #47 #48 #49 #50 #51 #52
- Hồ sơ liên quan: `WRK-004` (#38 — số liệu index tự khai độ tin cậy)
- Code chạm nhiều nhất: `src/core/docgraph/lib/{parser,indexer,checker,traverser}.js` · `src/core/hooks/lib/{role-write-guard,workflow-check,rules.json}` · `src/core/docs-skeleton/_template/` · `src/core/templates/`
