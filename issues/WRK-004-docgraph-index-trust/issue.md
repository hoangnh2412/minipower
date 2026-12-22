---
wrk: WRK-004
title: Docgraph — số liệu index phải tự khai độ tin cậy
github: 38
created: 2026-12-23
---

# Docgraph — số liệu index phải tự khai độ tin cậy

GitHub: #38

## Bối cảnh

Trên dự án đích, agent báo cáo tiến độ sai 2 lần liên tiếp vì tin số liệu docgraph trong khi DB giữ snapshot cũ 12 ngày. Issue #38 mở ra với chẩn đoán *"index bị cắt ngang để lại DB dở dang"*.

Soát code và truy ngược lịch sử git dự án đích cho kết quả khác: **không hề có index nào bị cắt ngang**. Con số `291/291` là một lần index **chạy đúng và đủ** ngày 2026-12-05 — thời điểm cây file thật sự có khoảng chừng đó file và WF-008 thật sự có 11 bước, status `running`. Sau đó 12 ngày không ai index lại, trong khi repo đi từ 291 → 413 file và WF-008 hoàn tất 14 bước.

Bằng chứng đầy đủ nằm ở hai bình luận trên #38 (đối chiếu số file trong phạm vi index với trạng thái WF-008 tại từng commit ngày 05/12).

Vấn đề thật: **không tầng nào trong docgraph khai được dữ liệu cũ bao lâu**. `stats()` trả `nodes / edges / files / workflows` không kèm mốc thời gian; `withDb()` đọc thẳng không kiểm gì. Gate (`workflow-gate`, `prereq-gate`) và báo cáo tiến độ đều đọc DB này.

Đo thêm trong lúc soát, phát hiện hai khiếm khuyết tiềm ẩn **chưa từng gây ra ca trên** nhưng có thật:

- Rebuild dự án đích mất **223–319 s** trong khi parse toàn bộ chỉ 237 ms — do `clearAll()` chạy ngoài transaction và pass 2 ghi ~6.000 cạnh bằng autocommit từng cạnh.
- Hai `workflow.yaml` trượt index (`411/413`); lỗi chỉ hiện trên stderr lúc index, sau đó `stats` trả `workflows: 13` không một dấu hiệu nào.

## Mục tiêu

Người hoặc agent đọc bất kỳ số liệu nào của docgraph đều thấy được **dữ liệu cũ bao lâu** và **có file nào trượt index không** — không phải tự nghi ngờ rồi đi kiểm đĩa.

Đo bằng: `stats` và `coverage` trả mốc index gần nhất; rebuild có file lỗi thì `stats` liệt kê được file đó; rebuild bị giết giữa chừng thì DB cũ còn nguyên.

## Quyết định

| # | Quyết định | Lý do |
|---|---|---|
| 1 | Gốc là **DB cũ không khai tuổi**, không phải index cắt ngang | Truy ngược git dự án đích: `291/291` khớp cây file ngày 05/12, WF-008 11 bước `running` tồn tại thật khi đó |
| 2 | Làm trong #38, **không mở issue mới** | Chủ repo quyết |
| 3 | **Bỏ** cờ `index_in_progress` (đề xuất 1 của #38) | Vá một triệu chứng chưa từng xảy ra; QĐ-5 thay thế trọn |
| 4 | **Bỏ** tmp-swap `docgraph.db.tmp` + `rename` | Đo trên Windows: `renameSync` đè DB đang được tiến trình khác mở ⇒ `EPERM` |
| 5 | Dùng **một transaction + `SAVEPOINT` mỗi file** cho cả `indexAll` | Thay cả cờ lẫn swap: bị giết ⇒ SQLite tự rollback, DB cũ nguyên vẹn; đồng thời gom 6.413 commit về 1 |
| 6 | **Không** chuyển sang index tăng dần | `link.from_id`/`to_id` → `artifact(id) ON DELETE CASCADE` với `foreign_keys=1`: index lại file đích xoá luôn cạnh của file khác, im lặng. Và parse toàn cây chỉ 237 ms — tối ưu nhầm chỗ |
| 7 | **Bỏ** đề xuất 3 của #38 (`total` = tổng file quét) | `total` đã là `allFiles.length`, đúng sẵn |
| 8 | `walk()` nuốt lỗi `readdir` và `root` rơi về `cwd` hạ xuống **dọn dẹp** | Khiếm khuyết thật nhưng không bằng chứng từng kích hoạt trong ca này |
| 9 | **Không** đặt `synchronous=NORMAL` | Đã đo (task #5): gộp một transaction đưa rebuild dự án đích từ 302 s còn 1,19 s. Còn đúng một COMMIT thì `FULL` chỉ tốn một fsync — đổi `synchronous` là đánh đổi độ bền lấy thứ không đo được nữa |
| 10 | Cảnh báo khi dữ liệu index **quá 3 ngày** | Chủ repo chốt 2026-12-23. Hằng số có tên trong code, không đưa vào cấu hình — chưa ai yêu cầu |
| 11 | File trượt index phải được nêu tên kèm lời nhắc **chạy lại `docgraph:index`**, và danh sách tự rụng khi file đã sửa | Chủ repo chốt 2026-12-23. Lưu ở `meta` dạng JSON, ghi đè mỗi lần rebuild ⇒ không cần dọn thủ công, không migration |

## Phạm vi

- **Làm:** mốc index trong `stats`/`coverage`/MCP · file trượt index lộ ra ở `stats` · `indexAll` một transaction + `SAVEPOINT` · `walk()` khai lỗi `readdir` · `bin/index.js` in gốc dự án đã dùng.
- **Không làm:** cờ `index_in_progress` · tmp-swap + `rename` · index tăng dần · cho `parseSimpleYaml` đỡ scalar nhiều dòng (`|` `>`) hay khoá vừa-giá-trị-vừa-con — đó là giới hạn cố ý, muốn đổi thì mở thẻ riêng · sửa hai `workflow.yaml` của dự án đích (việc của repo đó).

## Tham chiếu

- GitHub #38 — hai bình luận chứa toàn bộ số đo và bằng chứng git
- Liên quan: #31 (khác gốc — file thiếu `traces` trong frontmatter)
- Bài học dự án đích: LSN-012
