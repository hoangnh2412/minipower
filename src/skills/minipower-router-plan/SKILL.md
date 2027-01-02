---
name: minipower-router-plan
description: Kế hoạch việc PHỨC — workflow.yaml mỗi bước một vai, tiêu chí đo được; người duyệt một lần, điều phối, review cuối. Dùng khi lập kế hoạch nhiều skill, nhiều bước, plan trước khi làm, chia task, phân chia công việc — không phải WBS (minipower-plan-project), không làm hộ; agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt.
metadata:
  workflow: github
  version: 2.8.0
---

# minipower-router-plan

Gate mềm — kế hoạch là **tờ giấy người duyệt**. Verdict cuối của **người**.

**Loại việc:** router (cross-phase) · **Không** sinh DOC — sinh *kế hoạch + nhật ký* ghi ra file, nơi ghi theo § Kế hoạch ghi ở đâu. Hướng dẫn người: [README.md](README.md).

## Khi nào được gọi

Từ [minipower-router § Triage](../minipower-router/SKILL.md) khi yêu cầu là **PHỨC** (một lá không phủ trọn). Việc ĐƠN không qua đây. Người nói *"không cần plan"* → trả về router, đi thẳng lá đầu, nhắc một dòng phần việc còn lại.

## Kế hoạch ghi ở đâu

| Dấu hiệu ở gốc repo | Ghi vào | Khuôn |
|---|---|---|
| Có `memory/profile.json` — dự án khách | `workflows/WF-yyyyMMddHHmm-slug/workflow.yaml`; `yyyyMMddHHmm` = giờ **UTC** lúc tạo — `node -e "console.log(new Date().toISOString().replace(/[-:T]/g,'').slice(0,12))"`, **không** đánh số tuần tự (hai người cùng nhánh nhận cùng số); hoặc folder deliberation đã mở cho việc này. `id` trong file ≡ tiền tố folder | [TPL-workflow.yaml](../../core/templates/TPL-workflow.yaml) |
| Không có `memory/profile.json`, có `src/skills/minipower-router-plan/` — repo minipower | `issues/WRK-NNN-slug/plan.md` (tạo thư mục WRK trước, xem [issues/README.md](../../../issues/README.md)) | [TPL-plan.md](../../core/templates/TPL-plan.md) |

Không khớp dòng nào → **hỏi người**, không đoán. Kế hoạch nằm trong file đó — không chép sang `memory/memory.md`.

## Lập kế hoạch

**Đọc:** `name:` + `description` của catalog lá đã cài · đầu vào / đầu ra của lá liên quan đọc từ `description` + README của lá · `rules.json → roles[].id` (dự án khách: `.minipower/core/hooks/lib/rules.json`) · tầng micro/light/full.

**Không mở SOP** của lá nghề nào trong lúc lập kế hoạch. **Không sinh DOC**; chỉ ghi file kế hoạch.

1. Một task một dòng / một bước; **Lá** (`skill:`) là đúng `name:` catalog, không bịa.
2. Mỗi task đủ bảy mục: Mô tả · Điều kiện cần · Tiêu chí hoàn thành · Phụ thuộc (cần *cái gì* từ task trước) · Input tối thiểu · Output · Gate.
3. Đánh `∥` chỉ khi task không chờ task khác, không ghi cùng file, khác module hoặc khác artifact.
4. Cuối kế hoạch là **review theo vai** (ADR-047 QĐ-6): mỗi vai trong danh sách của § Review cuối một task, lá `minipower-review-{vai}` (hoặc `-{stack}`); dự án khách → bước `NN-review-{vai}`, `owner` = vai, đánh `∥`. Vai chưa có lá review → ghi `Lá: (chưa có — self-check)` — nợ ghi rõ, không phải review thật.
5. **Đề xuất tiêu chí riêng** cho từng task, mỗi dòng đo được: có số, lệnh, đường dẫn, `≥` / `=` / `0`. Tiêu chí "đầy đủ / rõ ràng" không hợp lệ. Dự án khách — mỗi dòng là một phần tử `criteria`: `text` (cho người đọc) + `verify` (lệnh chạy được) + `expect` (ngưỡng); không viết được `verify` thì khai `owner: human` — agent không tự chấm dòng đó. Ví dụ: *mỗi FR có ≥ 1 AC Given/When/Then* · *`docgraph:check` 0 WARN cho module TEN* · *mỗi AC trong scope có ≥ 1 TC ghi layer (unit/integration/E2E)* · *mỗi AC có ≥ 1 assertion kiểm hành vi — không chỉ build xanh*.
6. Bước **code** (backend / frontend / mobile) phải có bước **unit test** ngay sau (cùng `owner`). Workflow `feature` / `bugfix` / `refactor` phải có ≥ 1 bước **autotest** (e2e / integration) sau khi mọi bước code + unit test xong, trước review. Tiêu chí bước unit test phải gồm: *mỗi AC trong scope có ≥ 1 test ở layer phù hợp*; bảng bằng chứng liệt kê AC ref → test file#test name. Tiêu chí bước autotest: bảng bằng chứng § Tự kiểm. Thiếu bước test → kế hoạch chưa hợp lệ.
7. **Chấm phiếu độ phức tạp (#70)** thay cho câu "kèm một dòng tầng" đoán bằng mắt. Điền khối `complexity:` cấp workflow bằng **tín hiệu thô**, không phải điểm đã chấm: `decisions` (số vùng = số vai + số module) · `blast` (số nơi dựa vào — `docgraph:links` inbound + vai tiêu thụ của `review:plan`) · `novelty` (`text-edit` / `fill-template` / `add-section` / `new-kind`) · `clarity` (số điểm còn phải chốt: `prereq-gate` thiếu + số `TBD` + `memory/open-questions.md`) · `sources` (số nguồn phải đối chiếu; phải dựng giả thuyết rồi tự kiểm chứng → `hypothesis-then-verify`). Rồi chạy `node .minipower/core/hooks/bin/complexity.js workflows/WF-yyyyMMddHHmm-slug/workflow.yaml` — in vector + điểm + tầng + hạng model cho **từng bước** và cho **tổng workflow**, kèm `thresholds unit=` và một dòng cảnh báo lệch đơn vị khi chấm cấp bước bằng bộ mốc hiệu chỉnh ở cấp issue. Tầng của **tổng** là con số trình người; tầng từng bước là ước lượng. Mốc: [minipower-router § Phiếu chấm](../minipower-router/SKILL.md#phiếu-chấm--thay-phép-thử-bằng-lời-70) · hạng model: [minipower-router-model](../minipower-router-model/SKILL.md). Bước muốn khai hạng thì ghi `model_tier: cheap | mid | top` — **hạng, không ghi tên model**; lệch ≥ 2 bậc so với phiếu chấm thì `workflow:check` cảnh báo. Trần `deterministic-blast` áp ⇒ kế hoạch phải có một bước kiểm máy. Không tự chấm lại cho khớp tầng mình muốn: lệch thì nói lệch, trình người.
8. **Rà doc-debt khi lập workflow từ nợ:** rà hết mục liên quan trong `memory/doc-debt.md`, tạo bảng mapping doc-debt item → step. Mục không map → thêm step hoặc ghi lý do exclude tường minh trong kế hoạch.
9. **Hai bước kiểm cuối mỗi workflow** (SAU mọi bước nghiệp vụ, TRƯỚC review): **`NN-selfcheck`** (`owner: project-manager`, `gate: none`) đối chiếu từng dòng `criteria` của MỌI bước → đạt/chưa cho TỪNG dòng, có dòng chưa đạt → dừng; **`NN-evident`** (`owner: project-manager`, `gate: none`) kiểm file bước + `## Bằng chứng` đúng loại (bảng § Bằng chứng theo loại bước), thiếu → liệt kê. Thiếu hai bước này → kế hoạch chưa hợp lệ. `owner` phải là **id vai** (`rules.json → roles[].id`) — luật 7 FAIL nếu ghi `agent chính`; hai bước này thuộc `project-manager`, và vùng ghi `workflows/*/??-selfcheck.md` · `??-evident.md` đã khai cho vai đó.

**Dự án khách — task → bước của `workflow.yaml`** (`status: draft`, kèm khối `complexity:` của mục 7). Khuôn [TPL-workflow.yaml](../../core/templates/TPL-workflow.yaml) là **danh sách khoá được phép** — khoá tự nghĩ thêm làm YAML hỏng ⇒ workflow không vào index, `workflow-gate` không gác gì. Khoá cấp workflow ngoài bảng dưới: `context` (**danh sách dòng**, mỗi phần tử một chuỗi một dòng — không `|`, không `>`) · `closure` (map giá trị đơn `closed_by` · `closed_at` · `verdict` · `evidence` · `note` · `carries_to`, điền khi đóng, **không** lồng danh sách bên dưới; verdict từng dòng `criteria` nằm ở file bước `NN-selfcheck.md`) · `questions[]` (sổ hỏi → đáp: `text` · `layer` `business`/`technical` · `scope` `workflow`/`step` · `answer` · `answered_by` · `recommendation` — **tra sổ trước khi hỏi người**, trùng ý thì dùng `answer` đã có, hỏi lại chỉ khi `scope: step` hoặc tiền đề đã đổi và nói rõ tiền đề nào; câu hỏi mặc định `layer: business`, `layer: technical` phải kèm `recommendation` để người chỉ cần "ừ"):

| Task | Bước |
|---|---|
| việc · vai làm | `id: NN-name` (≡ file bước `NN-name.md`; `name` theo mẫu `workflows/*/??-…` trong `writes` của vai, nếu vai có) · `owner:` một id vai |
| Premise check (`minipower-router-deliberation`) | không thành bước — agent chính cùng người ghi `00-deliberation.md` |
| Điều kiện cần · Phụ thuộc · Input tối thiểu | `inputs:` — đủ thì bước bắt đầu, không chờ cả bước trước |
| Tiêu chí hoàn thành | `criteria[]` — mỗi dòng một object `text` · `verify` · `expect`, không viết được lệnh thì `owner: human` |
| Gate `—` · `readiness` | `gate: none` (readiness soát ở đầu bước, như cũ) |
| Gate `review` | `gate: review` |
| Gate `⏸ người` | bàn giao → `gate: deliver` · triển khai production → `gate: production` · Git / MCP ghi ra ngoài khác → `gate: none`, vẫn dừng hỏi người lúc tới chỗ đó |
| Bằng chứng của bước | `evidence: <id>.md` — đúng bằng `id` của bước, lệch một ký tự là lỗi |

## Trình người duyệt một lần

Trình kế hoạch **và** tiêu chí một lần, OK một lần cho cả kế hoạch. Người sửa, bớt, thêm, rồi OK. Người nói *"từng bước"* → chuyển sang OK từng task.

Dự án khách — người nói duyệt → agent chính thêm một phần tử `approvals` của workflow: `approved_by` = id người trong `memory/tasks-config/members.json` (không ghi tên; không tìm thấy id → hỏi), `approved_at` = thời điểm ISO 8601 có múi giờ, `content` = tóm nội dung duyệt (số bước, phạm vi), `source` / `evidence` nếu có → `status: approved`. **Chưa có `approvals` thì không chạy bước nào.**
Sau OK, tiêu chí là **hợp đồng** của task: tự kiểm đối chiếu theo đó, review đối chiếu theo đó. Giữa chừng thấy tiêu chí sai hoặc thiếu → **không tự sửa, không tự thêm**; ghi nhật ký, báo về, trình người. Người đồng ý thêm / đổi bước → sửa `workflow.yaml` + thêm phần tử `approvals` mới (duyệt lại). Giới hạn: bước thêm vào mà không duyệt lại thì máy không tự biết — luật này là lời.

## Thực thi

Mỗi task là một lượt dispatch như router: `Sẽ chạy minipower-… để xử lý {việc} (task n/N).` → đọc SOP lá đó → làm → tự kiểm → báo kết quả. Mỗi lúc một lá.

| Task | Ai chạy | Cách |
|---|---|---|
| Có **Phụ thuộc** | Agent chính | Tuần tự, đúng thứ tự |
| Đánh **`∥`** | Agent con, qua harness (Agent tool / subagent của client), context sạch | Giao bằng **gói giao việc** của TPL; nhận lại bằng **gói báo về** |
| Gate `readiness` | Agent đang chạy task | Gọi [minipower-router-readiness](../minipower-router-readiness/SKILL.md), hỏi thiếu sót một lượt |
| Gate `⏸ người` | Agent chính | Dừng, hỏi người. Agent con gặp `⏸ người` → làm tới điểm dừng, báo về, agent chính hỏi |

Agent con **không** gọi agent khác, **không** mở task kế, **không** ghi ra ngoài, **không** hỏi người trực tiếp. Fan-out task `∥` theo kế hoạch người đã OK, đích về agent chính; Minipower không viết runtime.

**Brief agent cấm thu hẹp scope:** Brief giao agent vai phải bao đủ mọi dòng `criteria` đã duyệt của bước. Muốn bỏ bớt → sửa `workflow.yaml` (đổi `criteria` hoặc dời sang bước mới), trình người duyệt lại (`approvals` mới), rồi mới brief. Đánh done step với scope khác `criteria` đã duyệt = vi phạm.

Agent chính **tổng hợp** sau mỗi đợt: kiểm cột Bằng chứng của gói báo về (thiếu → chưa đánh `done`, chưa sang bước kế), gộp góp ý trùng theo `{DOC}#{section/ID}`, ghép trace, rồi mới sang task phụ thuộc kế hoặc review.

**Dự án khách — `workflow.yaml`:**

- Chỉ **agent chính** ghi `workflow.yaml` (cả `approvals`, `runs`, `status`). Agent vai `owner` của bước ghi file bước `NN-name.md` của bước mình.
- **Mỗi** lần gọi agent vai, đúng thứ tự:
  1. Ghi `runs`: thêm một dòng (`step` = id bước, `role` = `owner`, `at` = giờ hiện tại lấy bằng `node -e "console.log(new Date().toISOString())"` — UTC đuôi `Z`; không dùng `date` của shell: Git Bash trên Windows có thể sai múi giờ) — chỉ thêm, không sửa dòng cũ. Giao nhiều bước `∥` một lượt → mỗi bước một dòng, cùng `at`.
  2. `node .minipower/core/hooks/bin/workflow-check.js workflows/WF-yyyyMMddHHmm-slug/workflow.yaml` — FAIL → **dừng**, báo người nguyên dòng lỗi; không sửa `runs` cho qua.
  3. Snapshot: `node .minipower/core/hooks/bin/role-write-check.js --snapshot > .minipower/snap-<WF>-<bước>.json` — trong dự án (ghi ra ngoài thì client đòi duyệt; ghi vào `.git/` thì Claude Code chặn); lệnh kiểm tự bỏ file này.
  4. Gọi agent vai. Hook `workflow-gate` (Claude Code, OpenCode) chặn lần gọi khi workflow không ở `approved` / `running` hoặc thiếu `approvals`, `workflow:check` có lỗi, hoặc dòng `runs` mới nhất không phải vai này → dừng, đọc thông điệp, sửa đúng chỗ thiếu.
  5. Agent vai trả về → trước khi ghi gì khác: `node .minipower/core/hooks/bin/role-write-check.js --role {owner} --since .minipower/snap-<WF>-<bước>.json`. Giao `∥` → một snapshot chung, mỗi `owner` một `--role` (hợp vùng ghi). Exit ≠ 0 ⇒ bước **chưa đạt**: không sang bước kế, báo người nguyên danh sách file.
- Bước chạy đầu → `status: running`. `done` nghĩa là đã có bằng chứng. Bước `gate: none` đạt tự kiểm và có bằng chứng → agent chính đánh `done`. Bước `review` / `deliver` → người duyệt, agent chính ghi `approvals` của bước rồi mới `done`. Bước `production` → `approvals` của bước có trước dòng `runs` đầu tiên của nó.
- Xong mọi bước → `status: done`. Dừng giữa chừng → `status: stopped` + `stop_reason`.
- `workflow:check` FAIL khi: chạy bước ngoài `steps` · `role` khác `owner` · chạy / `status` approved khi workflow chưa có `approved_by` + `approved_at` · chạy trước `approved_at` sớm nhất · bước review / deliver / production `done` hoặc production đã chạy mà chưa có `approved_by` + `approved_at` · bước `done` mà file bước thiếu mục `## Bằng chứng` có nội dung · sai khuôn · YAML hỏng. Thiếu `content` chỉ cảnh báo.

## Tự kiểm — tối đa 3 lần thử

Cho mọi task, tuần tự hay song song. Làm xong → đối chiếu từng tiêu chí (B1–B7 + riêng) → ghi đạt / chưa kèm bằng chứng (bảng cuối mục). Có tiêu chí chưa đạt → sửa → kiểm lại. **Tối đa 3 lần thử** = lần làm đầu + 2 lần sửa. Cơ chế này dùng gọi độc lập được qua [minipower-router-selfcheck](../minipower-router-selfcheck/SKILL.md) (khuôn nhật ký ở [minipower-router-mistake](../minipower-router-mistake/SKILL.md)) khi cần ngoài luồng plan — ví dụ trong [minipower-router-implement](../minipower-router-implement/SKILL.md).

**Bốn điều kiện dừng** — gặp một là dừng, báo cáo, không thử tiếp:

| | Điều kiện | Ghi chú |
|---|---|---|
| a | Hết 3 lần vẫn có tiêu chí chưa đạt | Trần |
| b | Agent thấy **không xử lý được**: thiếu điều kiện cần, ngoài phạm vi lá, cần quyết định nghiệp vụ, tiêu chí sai | **Không gọi lại readiness** trong vòng sửa — trình người |
| c | Hai lần liên tiếp **cùng một cách** xử lý cho cùng tiêu chí | So cột *Cách xử lý* trong nhật ký. Phán đoán LLM |
| d | Sửa đòi **ghi ra ngoài** (`⏸ người`) hoặc đụng task khác | Dừng ngay, không tính lần |

Báo cáo khi dừng — nhật ký + output hiện tại + tiêu chí đã đạt / còn lại + đề xuất:
| Lần | Tiêu chí chưa đạt | Cách xử lý | Kết quả |
|---|---|---|---|

**Bằng chứng theo loại bước** — bước xong ghi bằng chứng cụ thể vào **gói báo về** (cột Bằng chứng) và, ở dự án khách, mục `## Bằng chứng` của file bước `NN-name.md`. Thiếu bằng chứng → **chưa đạt**, dù tiêu chí khác đã OK; bước thuộc nhiều loại → đủ bằng chứng của mỗi loại. `workflow:check` FAIL khi: bước `done` thiếu mục này · kế hoạch thiếu bước `NN-selfcheck` / `NN-evident` · số file `NN-*.md` ≠ số bước (duyệt kế hoạch ⇒ tạo sẵn file rỗng cho MỌI bước; `00-*` không tính) · `evidence` ≠ `<id>.md` hoặc file khai chưa có mục `## Bằng chứng` · khoá ngoài khuôn · `questions[]` thiếu trường hoặc hai `text` trùng tuyệt đối.

| Loại bước | Bằng chứng cần có |
|---|---|
| **Code** (backend / frontend / mobile) | Danh sách file đã thay đổi + tóm tắt thay đổi từng file. Output lệnh build + lint (xanh / đỏ + dòng lỗi nếu đỏ) |
| **Unit test** | Danh sách test đã chạy + kết quả: pass / fail / skip từng test + tổng. **Phải paste output thật của test runner** (không tóm tắt bằng lời). Coverage nếu repo có |
| **Autotest** (e2e / integration) | Danh sách scenario / test suite đã chạy + kết quả từng scenario. **Phải paste output thật của test runner.** Log hoặc screenshot khi fail |
| **Prototype** | **Phải chụp screenshot kết quả** (file ảnh đính kèm file bước hoặc link). Mô tả UI/flow đã verify. Không có screenshot → chưa đạt |
| **Review** | Danh sách artifact đã review + góp ý theo format. Bài học rút ra |
| **Tài liệu** (DOC) | Danh sách section đã viết / sửa + ID mới + trace links |
| **Deploy / Ops** | Lệnh đã chạy + output tóm tắt + trạng thái sau deploy |
| **Discovery / Phân tích** | Nguồn đã đọc + phát hiện chính + câu hỏi mở |

## Review cuối — trần 3 vòng

Review theo vai, soi **tổng thể** sau khi các task sinh artifact xong. Mức theo tầng của router: **light** → vai chủ · **full** → vai chủ + vai tiêu thụ · micro không review.

1. **Danh sách vai** — dự án khách, mỗi artifact trong Output của workflow: `node .minipower/core/hooks/bin/review-plan.js <artifact> --level light|full` → JSON mỗi mục `role` · `kind` (owner / consumer) · `consumeId` · `leaves`; hợp các artifact theo `role`. Lập kế hoạch → mỗi `role` một bước review. Tới bước review → chạy lại trên artifact thật; có vai chưa có bước → không tự thêm bước, trình người. Lệnh exit 2 → dừng, báo người nguyên dòng lỗi. Repo minipower (không cây dự án) → chọn vai theo bước 4 § Lập kế hoạch.
2. **Mỗi vai một subagent** `minipower-agent-{vai}`, giao `∥` theo § Thực thi: vai chủ soát theo `workflows/own-*.md`, vai tiêu thụ theo `workflows/consume-<consumeId>.md` của lá trong `leaves`; `leaves` rỗng → agent vai tự kiểm theo `review_owns` / `check` của vai trong `rules.json`, ghi rõ "chưa có lá review", dùng đúng bảng ở bước 3 (`Tiêu chí` = slug hoặc `consume-<consumeId>`). Gọi **chờ kết quả** (không chạy nền): đủ mọi agent vai trả về mới sang bước 3–4.
3. Agent vai trả bảng `| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |` — `Mức`: phải sửa · nên sửa · ghi chú; `Vị trí` viết chuẩn: `{đường dẫn}#{ID}`, không có ID → `{đường dẫn}#§{số mục}` (code: `{đường dẫn}#{hàm}`); góp ý nêu **tiêu chí nào của task nào** bị vi phạm — kèm đề xuất kết luận đạt / chưa đạt.
4. Agent chính **gộp góp ý trùng** theo `Vị trí`: giữ mức cao hơn, ghi đủ các vai nêu.
- Còn góp ý *phải sửa* → chuyển về **đúng task, đúng lá**, sửa, gọi lại review của các vai nêu.
- Review đầu = vòng 0; mỗi lượt sửa + review lại = một vòng. **Trần 3 vòng**, một bộ đếm **chung cả kế hoạch**.
- Dừng theo bốn điều kiện ở mục Tự kiểm, thêm: góp ý **ngoài kế hoạch** (scope mới) → dừng ngay, không tự thêm task.
- **Ghi nhật ký mỗi vòng (#26):** sau mỗi vòng sửa + review lại, append nhật ký vòng vào file bước review **trước khi** báo kết quả — file bước là audit trail duy nhất, chat không lưu. Prompt gọi fork review vòng N ≥ 1 **luôn** chứa: *"Ghi kết quả vào cuối file bước `NN-review-*.md`."* Khuôn (dự án khách: file bước):

| Vòng | Góp ý | Task # | Lá | Cách xử lý | Kết quả |
|---|---|---|---|---|---|

## Người ký kết luận

0 góp ý *phải sửa*, hoặc vòng lặp dừng → trình người: nhật ký + góp ý còn lại + đề xuất. Người chọn một: **đạt** · cho thêm vòng · tự sửa · nhận nợ ghi `memory/doc-debt.md` hoặc `memory/open-questions.md`. Kết luận đạt / chưa đạt do **người duyệt** — dự án khách: ghi thành `approvals` của bước review, `content` nói góp ý phải sửa đã xử lý thế nào.

## Ranh giới

- Gate **mềm**: không hook nào chặn verdict đơn/phức, tiêu chí đạt/chưa, kết luận review đạt / chưa đạt. `review:plan` (lệnh) chỉ lập danh sách vai, không chấm. Máy chỉ canh định dạng khuôn (test) và, ở dự án khách, `workflow:check` (lệnh): chạy ngoài kế hoạch, sai `owner`, thiếu `approved_by` / `approved_at`; hook `workflow-gate`: gọi agent vai ngoài workflow đã duyệt; `role-write-check` (lệnh): file agent vai đổi ngoài vùng ghi của vai.
- Không thực thi hộ lá nghề. Không L3 hộ nghề.
- **Agent vai không gọi agent khác; chuyển bước qua agent chính theo workflow đã duyệt**: agent con chỉ báo về.
- Trần 3 và điều kiện dừng là lời; nhật ký là thứ người soi.
