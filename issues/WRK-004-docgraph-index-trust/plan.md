# Kế hoạch — docgraph phải tự khai độ tin cậy của số liệu index

| Tầng | Ngày | Trạng thái |
|------|------|------------|
| full | 2026-12-23 | đã OK |

Hồ sơ: [issue.md](issue.md) · GitHub #38. Khuôn: [TPL-plan.md](../../src/core/templates/TPL-plan.md) — tiêu chí cơ bản **B1–B7** kế thừa từ đó, không chép lại vào khối chi tiết. Ở repo này B6 nghĩa là `npm test` · `npm run gen:check` · `npm run link:check` xanh.

**Tầng full** vì đổi output của `stats`/`coverage` — thứ gate và MCP đang đọc — và đổi cấu trúc transaction của toàn bộ indexer. Task #1, #2 bản thân nhỏ.

## Tổng quan

| # | Việc | Lá | Module | Phụ thuộc | ∥ | Gate |
|---|---|---|---|---|---|---|
| 1 | `stats` / `coverage` / MCP trả mốc index gần nhất | *(chưa có — self-check)* | docgraph | — | ∥ | — |
| 2 | `indexAll` một transaction + `SAVEPOINT` mỗi file | *(chưa có — self-check)* | docgraph | — | ∥ | — |
| 3 | File trượt index lộ ra ở `stats`, không chỉ stderr | *(chưa có — self-check)* | docgraph | #1, #2 | | — |
| 4 | `walk()` khai lỗi `readdir`; `bin/index.js` in gốc đã dùng | *(chưa có — self-check)* | docgraph | #2 | | — |
| 5 | Đo lại rebuild trên dự án đích | — | docgraph | #2 | | ⏸ người |
| 6 | Review toàn bộ thay đổi | *(chưa có — self-check)* | docgraph | #1–#5 | | review |

Không lá `minipower-review-*` nào phủ hạ tầng Node ESM của repo này (`-dotnet` và `-react` đều lệch stack) ⇒ review là self-check, người ký kết luận.

## Chi tiết task

### Task #1 — `stats` / `coverage` / MCP trả mốc index gần nhất

| Mục | Nội dung |
|---|---|
| Mô tả | Thêm mốc thời gian index vào mọi đường đọc số liệu, để người/agent thấy dữ liệu cũ bao lâu mà không phải đi kiểm đĩa |
| Điều kiện cần | ✅ Chốt 2026-12-23: **cảnh báo khi dữ liệu quá 3 ngày**. Ngưỡng là hằng số có tên trong code, không đưa vào cấu hình — chưa ai yêu cầu cấu hình được |
| Tiêu chí hoàn thành | `stats(root)` trả thêm `indexed_at` (= `MAX(file.indexed_at)`), `age_days`, và `warning` (chuỗi hoặc `null`) · `warning` khác `null` khi `age_days > 3`, nội dung bảo chạy lại `docgraph:index` · `coverage(root, module)` trả ba trường tương đương · tool MCP `docgraph_stats` và `docgraph_coverage` trả kèm · **test mới:** `indexed_at` 4 ngày trước ⇒ có `warning` · 2 ngày trước ⇒ `warning: null` · DB rỗng ⇒ `indexed_at: null` và `warning` báo chưa index lần nào, không ném lỗi |
| Phụ thuộc | — |
| Input tối thiểu | `schema.sql:64` đã có `file.indexed_at` — không cần migration |
| Output | `lib/traverser.js`, `mcp/server.js`, `test/traverser.test.js`, `test/server.test.js` |
| Gate | — |

### Task #2 — `indexAll` một transaction + `SAVEPOINT` mỗi file

| Mục | Nội dung |
|---|---|
| Mô tả | Gộp `clearAll` + pass 1 + pass 2 vào **một** transaction; mỗi file một `SAVEPOINT` để giữ nguyên cô lập lỗi theo file |
| Điều kiện cần | Không. Cơ chế đã thử: `BEGIN IMMEDIATE` → `clearAll` → `SAVEPOINT`/`ROLLBACK TO` mỗi file → `ROLLBACK` giữa chừng ⇒ dữ liệu cũ còn nguyên |
| Tiêu chí hoàn thành | `store.js` có helper savepoint (vào/nhả/rollback-về), `transaction()` cũ giữ nguyên chữ ký · `indexAll` gọi đúng một `BEGIN`/`COMMIT` · pass 2 nằm trong cùng transaction đó · **test mới:** rebuild ném lỗi giữa pass 1 ⇒ `artifact` giữ nguyên nội dung trước đó, đếm không đổi · **test mới:** 1 file parse lỗi ⇒ `errors` có đúng 1 phần tử và các file còn lại vẫn vào DB (hành vi cũ không đổi) · `test/indexer.test.js` hiện có xanh không sửa kỳ vọng |
| Phụ thuộc | — |
| Input tối thiểu | `lib/indexer.js:125-172`, `lib/store.js:61-70, 271-281` |
| Output | `lib/indexer.js`, `lib/store.js`, `test/indexer.test.js`, `test/store.test.js` |
| Gate | — |

### Task #3 — File trượt index lộ ra ở `stats`

| Mục | Nội dung |
|---|---|
| Mô tả | File không index được hiện chỉ in stderr lúc chạy rồi biến mất; `stats` sau đó trả số liệu thiếu mà không dấu hiệu. Lưu lại danh sách lỗi của lần rebuild gần nhất và trả ra khi đọc |
| Điều kiện cần | ✅ Chốt 2026-12-23: lưu vào bảng `meta` dạng JSON, **không** migration schema. Danh sách thuộc về **lần rebuild gần nhất** — rebuild sau ghi đè, nên file đã sửa tự rụng khỏi danh sách |
| Tiêu chí hoàn thành | Sau rebuild, danh sách `errors` ghi vào DB trong **cùng transaction** của task #2 · `stats()` trả `skipped` gồm đường dẫn + thông báo lỗi, kèm số lượng · có file trượt ⇒ `warning` của task #1 nêu số file trượt và **bảo chạy lại `docgraph:index` sau khi sửa** · **test mới:** fixture một `workflow.yaml` sai cú pháp ⇒ rebuild trả `indexed = total - 1`, `stats().skipped` có đúng file đó, `warning` khác `null` · **test mới:** sửa fixture rồi rebuild lại ⇒ `skipped` rỗng và `warning` về `null` (đây là điều kiện "file hỏng thì phải cho index lại") |
| Phụ thuộc | #1: chỗ trả thêm trường trong `stats()`/MCP đã mở · #2: có transaction bao trọn để ghi kèm |
| Input tối thiểu | `bin/index.js:19-21` (chỗ errors đang chỉ ra stderr), kết quả `indexAll().errors` |
| Output | `lib/indexer.js`, `lib/traverser.js`, `lib/store.js`, test tương ứng |
| Gate | — |

### Task #4 — `walk()` khai lỗi `readdir`; in gốc dự án đã dùng

| Mục | Nội dung |
|---|---|
| Mô tả | Dọn dẹp hai chỗ im lặng chưa có bằng chứng từng kích hoạt nhưng đủ sức gây lại đúng loại lỗi này |
| Điều kiện cần | Làm sau #2 vì cùng chạm `lib/indexer.js` |
| Tiêu chí hoàn thành | `walk()` không còn `catch { return out }` trống — lỗi `readdir` đi vào danh sách lỗi và tới được `stats().skipped` của task #3 · `ENOENT` của thư mục không tồn tại **không** bị coi là lỗi (`collectDirs` đã lọc) · `bin/index.js` in gốc dự án đã dùng cùng dòng kết quả · **test mới:** thư mục không đọc được ⇒ lỗi xuất hiện, không bị nuốt |
| Phụ thuộc | #2: cùng file `lib/indexer.js`, tránh sửa chồng |
| Input tối thiểu | `lib/indexer.js:45-61`, `bin/index.js:16-18` |
| Output | `lib/indexer.js`, `bin/index.js`, `test/indexer.test.js` |
| Gate | — |

### Task #5 — Đo lại rebuild trên dự án đích

| Mục | Nội dung |
|---|---|
| Mô tả | Xác nhận bằng số thật rằng task #2 giải quyết được 223–319 s, và quyết `synchronous` theo QĐ-9 |
| Điều kiện cần | **Người cho phép chạy** — ghi vào `memory/docgraph.db` của một repo khác, nằm ngoài repo này. Không tự chạy |
| Tiêu chí hoàn thành | Có số đo trước/sau trên cùng máy, cùng dự án · rebuild sau khi vá **< 5 s** · `artifact`/`link`/`file`/`workflow` đếm **khớp hệt** số trước khi vá · kết luận có cần `synchronous=NORMAL` hay không, kèm số |
| Phụ thuộc | #2 xong và `npm test` xanh |
| Input tối thiểu | Một dự án đích có `docs/` + `workflows/` thật |
| Output | Bảng số đo ghi vào bình luận #38 |
| Gate | ⏸ người |

### Task #6 — Review toàn bộ thay đổi

| Mục | Nội dung |
|---|---|
| Mô tả | Soát lại diff theo tiêu chí từng task, rồi người ký kết luận |
| Điều kiện cần | #1–#5 có verdict |
| Tiêu chí hoàn thành | Mỗi dòng tiêu chí của mỗi task có verdict đạt/chưa + bằng chứng · `npm test`, `npm run gen:check`, `npm run link:check` xanh · `npm run version:check` không cảnh báo mới · không file nào ngoài `src/core/docgraph/` và `issues/WRK-004-*/` bị chạm |
| Phụ thuộc | tất cả |
| Input tối thiểu | diff đầy đủ |
| Output | Bảng verdict + chữ ký ở mục Ký dưới đây |
| Gate | review |

## Nhật ký tự kiểm

Mỗi task tối đa 3 lần thử. Dừng sớm khi hết 3 lần · không xử lý được · hai lần liên tiếp cùng một cách · sửa đòi ghi ra ngoài hoặc đụng task khác.

| Lần | Tiêu chí chưa đạt | Cách xử lý | Kết quả |
|---|---|---|---|
| 1 (#1, #2) | 2/9 test mới đỏ — **lỗi ở test, không ở code**: (a) `node:sqlite` trả row `[Object: null prototype]` nên `deepStrictEqual` vấp prototype chứ không vấp dữ liệu; (b) tôi giả định `artifact.type` viết hoa (`FR`), thực tế lưu chữ thường (`fr`) | (a) `.map(r => ({ ...r }))` trước khi so; (b) sửa khẳng định sang `c.fr` | đã đóng — 179/179 test docgraph xanh |
| 1 (#3, #4) | 1/2 test mới đỏ — lại **lỗi ở test**: khẳng định `s.workflows === 1` trong khi `buildFixture` vốn đã có sẵn một workflow | Đếm tương đối (`wfBroken + 1`) thay vì tuyệt đối, để test không phụ thuộc nội dung fixture | đã đóng — 181/181 test docgraph xanh |

**Chỗ chưa phủ được bằng test, nói rõ để không tự lừa:** ca "giết tiến trình **đang** rebuild" không kiểm được trong cùng tiến trình (không hook được vào vòng lặp của `indexAll` mà không đẻ ra mock giả tạo, và test giết tiến trình thật sẽ phập phù theo thời gian chạy). Thứ đã kiểm được là **cơ chế** ở tầng `store`: `clearAll` + ghi mới nằm trong một transaction, lỗi giữa chừng ⇒ dữ liệu cũ nguyên vẹn. Phần còn lại trông cậy vào bảo đảm của chính SQLite, và task #5 sẽ xác nhận trên dự án thật.

## Nhật ký review

Một bộ đếm chung cả kế hoạch, trần 3 vòng.

| Vòng | Góp ý | Task # | Lá | Cách xử lý | Kết quả |
|---|---|---|---|---|---|
| | | | | | |

## Kết quả đo — task #5

Đo trên dự án đích thật (`D:`), cùng máy, cùng cây file, code cũ lấy từ `git archive HEAD`:

| Code | Thời gian | indexed/total | artifact · link · file · workflow |
|---|---|---|---|
| Trước (HEAD) | **302.379 ms** | 411/413 | 1.076 · 5.190 · 411 · 13 |
| Sau (WRK-004) | **1.188 ms** | 411/413 | 1.076 · 5.190 · 411 · 13 |

**254× nhanh hơn, số liệu khớp từng con một.** `docgraph:check` trọn vẹn còn 1.307 ms. DB 1,7 MB, không sót sidecar `-wal`/`-shm` sau khi đóng.

Đo thêm trên bản sao cây file đặt ở ổ `C:`: cũ 13.345 ms, mới 826 ms (16×). Chênh 302 s ↔ 13 s giữa hai ổ cho thấy giá của bão fsync phụ thuộc nặng vào đĩa — và giải thích vì sao con số 223–319 s trong #38 tái hiện được ở `D:` mà không tái hiện ở `C:`.

⇒ QĐ-9 chốt: **không** đặt `synchronous=NORMAL`.

## Ghi nhận review — task #6

Ba điểm phát hiện khi soát diff, không chặn:

1. **`docgraph:check` giờ FAIL được vì thư mục không đọc được.** Lỗi `readdir` vào `errors`, `checker.js:33` biến mọi phần tử `errors` thành finding `fail` / `index-error`. Đúng ý WRK-004 nhưng **là đổi hành vi của một cổng CI** — trước đây ca này lọt im lặng.
2. **`docgraph:links` và `registry.js` vẫn nuốt lỗi `readdir`.** `links.js:228` gọi `listIndexedFiles(root)` và `registry.js:26` gọi `walk()` không truyền `skipped` ⇒ lỗi rơi vào mảng mặc định rồi mất. Không phải hồi quy (y như trước), nhưng cùng loại bệnh — ngoài phạm vi WRK-004, đáng mở thẻ riêng.
3. **`coverage(root, module)` của module rỗng giờ trả `{_index}` thay vì `{}`.** Consumer nào đoán "không có artifact" bằng `Object.keys().length === 0` sẽ sai. Hai consumer hiện có (`printHuman`, MCP) không làm vậy.

## Ký

| Kết luận | Người ký | Ngày |
|---|---|---|
| **đạt** — task #1–#6 hoàn tất, mọi tiêu chí có verdict kèm bằng chứng ở trên | Hoang Nguyen | 2026-12-23 |

Ba điểm ở § Ghi nhận review không chặn kết luận này; điểm 2 (`docgraph:links` và `registry.js` còn nuốt lỗi `readdir`) để mở thẻ riêng.
