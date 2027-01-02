# Changelog — minipower-router-plan

## 2.8.0 · 2026-12-31

- **§ Lập kế hoạch thêm mục 7 — chấm phiếu độ phức tạp (#70)**, thay cho câu "kèm một dòng tầng" đoán bằng mắt: điền khối `complexity:` cấp workflow bằng **tín hiệu thô** (`decisions` · `blast` · `novelty` · `clarity` · `sources`), rồi chạy `bin/complexity.js <workflow.yaml>` để ra vector + điểm + tầng + hạng model cho từng bước và cho tổng. Hai bước kiểm cuối dời từ mục 8 sang **mục 9** (tham chiếu trong `workflow-check.js` sửa theo).
- Nói rõ: tầng của **tổng** là con số trình người, tầng **từng bước** chỉ là ước lượng (lệnh tự in cảnh báo lệch đơn vị); bước khai `model_tier` là **hạng** `cheap | mid | top`, không ghi tên model; trần `deterministic-blast` áp ⇒ kế hoạch bắt buộc có một bước kiểm máy; không tự chấm lại cho khớp tầng mình muốn.

## 2.7.3 · 2026-12-31

- **Sửa chủ sở hữu hai bước kiểm** (#52): mục 8 ghi `owner: agent chính` cho `NN-selfcheck` / `NN-evident` — sai, vì luật 7 của `workflow:check` FAIL khi `owner` không phải id vai trong `rules.json → roles[].id`, và `agent chính` không phải id vai. Khuôn `TPL-workflow.yaml` vốn đã khai `project-manager`; nay văn bản khớp khuôn. Nói thêm điều kiện `owner` phải là id vai, để lần sau không ai ghi lại tên không có thật.
- `TPL-workflow.yaml`: **mọi bước test đổi owner sang `quality-control`** (trước là `backend-developer`) — chủ dự án chốt 2026-12-31.
- `TPL-workflow.yaml`: **tách bước thiết kế làm hai bước độc lập** — `02-design` (giải pháp, `solution-architect`) và `03-design-ui` (UI/UX, `designer`, lá `minipower-design-prototype-react`). Hai bước **cùng chờ `01-requirements`, không chờ nhau**: thiết kế giải pháp và dựng prototype UI chạy song song được. Đánh lại số thứ tự `04`–`11`; `closure.evidence` theo sang `07-selfcheck.md`. Tiêu chí bước `03-design-ui` khoá luật cứng của lá: **không file HTML thuần trong `design/src/`** (màn hình phải dựng bằng component `@platform/core` thật, không CSS bắt chước).

## 2.7.2 · 2026-12-23

- **Luật đặt tên workflow đổi** (#37): folder `WF-yyyyMMddHHmm-slug`, `yyyyMMddHHmm` = giờ **UTC** lúc tạo (`node -e "new Date().toISOString()"`), `id` trong file ≡ tiền tố folder. Bỏ luật cũ "số kế tiếp số lớn nhất trong `workflows/`" — hai người trên hai nhánh cùng nhận một số, và index docgraph khoá theo `id` nên file sau ghi đè im lặng file trước.

## 2.7.1

- **5 luật mới của `workflow:check` thành FAIL máy kiểm được** (WRK-005 #8, luật 11–15): khoá ngoài khuôn `TPL-workflow.yaml` · `questions[]` thiếu trường bắt buộc / `layer: technical` thiếu `recommendation` / hai `text` trùng tuyệt đối · kế hoạch thiếu bước `NN-selfcheck` hoặc `NN-evident` (trước đây chỉ là lời trong SKILL, grep trong `lib/*.js` = 0 hit) · số file bước `NN-*.md` ≠ số bước · `evidence` khác `<id>.md` hoặc file khai chưa có mục `## Bằng chứng`. § Tự kiểm + README liệt kê đúng danh sách FAIL; điểm chặn nằm ở **lúc lập / duyệt kế hoạch**, không chờ `status → done`.

- **`TPL-workflow.yaml` khai đủ trường** (WRK-005 #7 · #39 · #43 · #48). Khuôn giờ là **danh sách khoá được phép** — trước đây agent tự nghĩ cấu trúc nên 2 `workflow.yaml` của dự án đích hỏng YAML và vô hình với index:
  - `context` — **danh sách dòng**, không `|` / `>` (C6: không mở rộng parser YAML tự viết).
  - `closure` — chốt **một** dạng: map giá trị đơn (`closed_by` · `closed_at` · `verdict` · `evidence` · `note` · `carries_to`), không lồng danh sách object bên dưới.
  - `questions[]` — sổ hỏi → đáp cấp workflow: `text` · `layer` · `scope` · `answer` · `answered_by` · `recommendation` (trường thứ sáu để câu `layer: technical` có chỗ ghi khuyến nghị mặc định — #43 tiêu chí 5).
  - `steps[].criteria[]` — **thay `acceptance` dạng chuỗi**: `text` · `verify` · `expect` · `owner`; dòng không viết được `verify` bắt buộc `owner: human` (#39).
  - `steps[].evidence` — tên file bằng chứng, phải **bằng** `<id>.md` (D5).
  - **Không** thêm bước `00-draft`, **không** thêm trạng thái mới (E5): `status: draft` + `approvals: []` đã biểu diễn "đang nháp, chưa duyệt".
- SKILL.md khớp khuôn mới: § Lập kế hoạch mục 5 + bảng task → bước nói `criteria` / `verify` / `expect` / `owner: human`, thêm dòng `evidence`, thêm khối "Khoá cấp workflow" (`context` · `questions[]` · `closure` + luật tra sổ trước khi hỏi người).
- Test canh: `hooks/test/templates.test.js` parse khuôn rồi assert danh sách trường + kiểu (không đếm chuỗi bằng `grep -c` — đếm chuỗi pass giả).

## 2.6.0

- Thêm 2 bước bắt buộc cuối workflow: selfcheck + evident (#29)
- Thêm quy tắc brief cấm thu hẹp scope (#28)
- Thêm bước rà doc-debt khi lập workflow từ nợ (#28)
- Mở rộng bảng bằng chứng: thêm Prototype (screenshot bắt buộc), làm rõ unit test + autotest phải paste output thật (#29)

## 2.5.0 · 2026-12-03

- **Tiêu chí bước buộc trace AC→TC (#25):** §Lập kế hoạch mục 5 thêm ví dụ tiêu chí AC→TC; mục 6 — tiêu chí bước unit test phải gồm *mỗi AC trong scope có ≥ 1 test ở layer phù hợp*, bảng bằng chứng liệt kê AC ref → test file#test name.
- **Audit trail review nhiều vòng (#26):** §Review cuối — ép ghi nhật ký vòng vào file bước review **trước khi** báo kết quả; prompt gọi fork review vòng N ≥ 1 luôn chứa yêu cầu ghi file bước.

## 2.4.0 · 2026-12-02

- **Bước test bắt buộc trong kế hoạch:** thêm quy tắc 6 — bước code (backend / frontend / mobile) phải có bước **unit test** ngay sau (cùng `owner`); workflow `feature` / `bugfix` / `refactor` phải có ≥ 1 bước **autotest** (e2e / integration) trước review. Thiếu bước test → kế hoạch chưa hợp lệ.
- `TPL-workflow.yaml`: thêm bước mẫu `04-test-backend` (unit test) và `05-autotest` (e2e); đánh lại số thứ tự 06–08; bước `03-develop-backend` acceptance đổi `build + test` → `build + lint` (test tách riêng bước).
- `convention.md` § Workflow types: bỏ "Bảng là gợi ý; bước thật do kế hoạch quyết" → agent lập kế hoạch theo chuỗi bước tiêu chuẩn, người duyệt workflow.

## 2.3.0 · 2026-12-01

- **Bằng chứng thành cổng máy:** `workflow:check` (và hook `workflow-gate`) FAIL khi bước `status: done` mà file bước `NN-name.md` không có mục `## Bằng chứng` có nội dung. Tiêu đề cột "Bằng chứng bắt buộc" → "Bằng chứng cần có".
- Rút gọn SKILL về dưới 150 dòng, không đổi luật: bỏ mục Anti-patterns (lặp các luật đã nêu ở mục trên) và câu lặp "agent con báo về agent chính"; bảng bằng chứng gom vào § Tự kiểm, bước kiểm bằng chứng gom vào phần tổng hợp của § Thực thi.
- Bảng bằng chứng, dòng Review: "finding" → "góp ý" (từ ngữ review theo ADR-047 đợt 5).

## 2.2.0 · 2026-11-30

- **Bằng chứng theo loại bước (#23):** mỗi bước workflow xong phải có evidence cụ thể theo loại việc (code → file + build output; unit test → danh sách test + pass/fail; autotest → scenario + kết quả; review → finding + bài học; DOC → section + ID + trace; deploy → lệnh + trạng thái; discovery → nguồn + phát hiện). Thiếu bằng chứng → chưa đạt. Bảng evidence nằm trong SKILL.md § "Bằng chứng theo loại bước"; gói báo về trong TPL-plan.md cập nhật tương ứng.

## 2.1.2 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 2.1.1 · 2026-11-30

- Giờ của dòng `runs` lấy bằng `new Date().toISOString()` (UTC, `Z`): lượt chạy thật 6.R — `date` của Git Bash trên Windows trả sai múi giờ, `workflow:check` chặn vì chạy "trước lúc duyệt".

## 2.1.0 · 2026-11-30

- Review theo vai: gọi agent vai **chờ kết quả** (lượt chạy thật: gọi chạy nền thì agent chính kết thúc trước khi gộp); `Vị trí` viết chuẩn để gộp góp ý trùng được; vai chưa có lá dùng đúng bảng góp ý.
- Review theo vai (ADR-047 QĐ-6, đợt 5 task 5.2): danh sách vai review lập bằng lệnh mới `review:plan` (`node .minipower/core/hooks/bin/review-plan.js <artifact> --level light|full`, in JSON) cho từng artifact của workflow — tầng light → vai chủ, full → vai chủ + vai tiêu thụ (`rules.json → roles[].review_consumes`). Mỗi vai một bước review `NN-review-{vai}` (`owner` = vai, `∥`), mỗi vai một subagent `minipower-agent-{vai}` dùng lá review của vai; vai chưa có lá → agent vai tự kiểm theo `review_owns` / `check`, ghi rõ "chưa có lá review". Tới bước review chạy lại lệnh trên artifact thật — vai mới → không tự thêm bước, trình người.
- Từ ngữ review mới: finding → góp ý (bảng `| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |`, mức phải sửa / nên sửa / ghi chú); dedup finding → gộp góp ý trùng theo `Vị trí` (giữ mức cao hơn, ghi đủ vai nêu); PASS / BLOCK → kết luận đạt / chưa đạt do người duyệt, ghi `approvals` của bước review. Nhật ký review: cột `Finding` → `Góp ý`; mục "Người ký PASS" → "Người ký kết luận".
- README: thêm § Ví dụ — review theo vai (output `review:plan`, bảng gộp góp ý); ví dụ nhật ký review dùng từ mới.

## 2.0.0 · 2026-11-30

- **Đổi output** (ADR-047 đợt 4, task 4.4): kế hoạch không còn chỉ nằm trong hội thoại mà ghi ra file. Dự án khách (có `memory/profile.json`) → `workflows/WF-yyyyMMddHHmm-slug/workflow.yaml` theo khuôn mới `TPL-workflow.yaml`: mỗi task một bước (`id` ≡ file bước, `owner` = id vai, `inputs`, `acceptance`, `gate` none / review / deliver / production), `approvals` dạng danh sách (`approved_by` · `approved_at` · `content`), nhật ký `runs`. Repo minipower → `staging/plan-{slug}.md` theo `TPL-plan.md`. Không rõ trường hợp nào → hỏi người.
- Chỉ agent chính ghi `workflow.yaml`; agent vai ghi file bước của mình. Chưa có `approvals` thì không chạy bước nào; trước mỗi lần gọi agent vai: thêm dòng `runs`, chạy `workflow:check`, FAIL → dừng báo người.
- Ghi rõ giới hạn: bước thêm sau khi duyệt mà không duyệt lại — máy không tự biết; luật lời: thêm / đổi bước ⇒ thêm phần tử `approvals` mới.
- Kiểm vùng ghi quanh mỗi lần gọi agent vai (task 4.3): trước khi gọi → `role-write-check --snapshot` ra file tạm; agent vai trả về → `role-write-check --role {owner} --since <file>`; exit ≠ 0 ⇒ bước chưa đạt, không sang bước kế, báo người.
- `description` đổi phần mô tả output; câu triết lý giữ nguyên. Các luật cũ giữ nguyên: tự kiểm ≤ 3 lần, bốn điều kiện dừng, review cuối trần 3 vòng, `⏸ người`, dedup finding.
- Snapshot `role-write-check` ghi vào `.minipower/snap-<WF>-<bước>.json` (chạy thật: Claude Code đòi duyệt khi agent ghi ra ngoài thư mục dự án, và chặn ghi vào `.git/`; lệnh kiểm tự bỏ file snapshot khỏi danh sách đổi). Giao `∥` → một snapshot chung, mỗi `owner` một `--role`. README ghi rõ hai lớp vùng ghi: `Bash` không qua lớp chặn trước; lớp sau không thấy `.gitignore` / `skip-worktree`; `SendMessage` không qua `workflow-gate`.
- Task 4.5: thứ tự mỗi lần gọi agent vai ghi rõ — ghi `runs` → `workflow:check` → snapshot `role-write-check` → gọi agent (hook `workflow-gate` chặn nếu workflow chưa duyệt / có lỗi / dòng `runs` mới nhất khác vai) → `role-write-check --since`; giao `∥` nhiều bước một lượt thì các dòng `runs` cùng `at`. Lời "không agent bàn giao agent" (description, Ranh giới, README) → "agent vai không gọi agent khác; chuyển bước qua agent chính theo workflow đã duyệt"; README bỏ chữ "pack".

## 1.1.1 · 2026-11-30

- Ví dụ kế hoạch trong README trỏ theo cây dự án docgraph (`docs/{module}/{feature}/`) — ADR-047 đợt 3; luật không đổi.

## 1.1.0 · 2026-11-30

- Bỏ manifest pack (ADR-047 QĐ-1, đợt 2): đầu vào / đầu ra của lá đọc từ `description` + README của lá; TPL-plan mục *Input tối thiểu* trỏ thêm boundary ở `contracts/handoff.md`.
- Task review cuối theo vai (ADR-047 QĐ-6): lá `minipower-review-{vai}` của vai chủ artifact, nhiều vai → mỗi vai một task review; vai chưa có lá review ghi `(chưa có — self-check)`.

## 1.0.5 · 2026-11-30

- Tham chiếu tới các lá vừa đổi tên / gộp / tách (ADR-047 QĐ-1, đợt 2) đổi sang tên mới; nội dung không đổi. `description` trỏ lá WBS theo tên mới (`minipower-plan-project`).

## 1.0.4 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.0.3 · 2026-11-30

- Gỡ baseline theo ADR-047 QĐ-11: bỏ ranh giới «không ghi `docs/02-baseline/`» và dấu hiệu Full «đụng baseline» trong README.

## 1.0.2 · 2026-11-29

- `trace:check` → `docgraph:check` (alias cũ đã gỡ, docgraph thay thế).

## 1.0.1 · 2026-11-24

- README: ví dụ kế hoạch bỏ «Mode standard».

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
