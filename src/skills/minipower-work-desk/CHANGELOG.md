# Changelog — minipower-work-desk

## 1.2.4 · 2026-11-30

- `workflows/move.md`: bước do lead giữ = `stages[].holder` = `lead` (lead không phải vai — `members.json` dùng 12 id vai, ADR-047 QĐ-3).

## 1.2.3 · 2026-11-30

- Tham chiếu tới các lá vừa đổi tên / gộp / tách (ADR-047 QĐ-1, đợt 2) đổi sang tên mới; nội dung không đổi.

## 1.2.2 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 1.2.1 · 2026-11-23

- Sửa link tới `tasks-lark › l3-write` thiếu một cấp `../` — link:check báo gãy mới.

## 1.2.0 · 2026-11-21

- Tạo ticket không trình L2 khi thiếu dự án, loại việc, Assign, PIC, Start Date, Due Date. PIC không còn mặc định thành người đang gõ. Ước lượng vẫn được để trống.
- Start Date và Due Date là timeline thực hiện. Chưa có deadline thực hiện thì gán đúng ngày người đưa vào cả hai trường; comment Lark là `Ngày … là mốc phản hồi deadline thực hiện`; L2 thêm subtask `Due thực tế`.

## 1.1.0 · 2026-11-15

- Khuôn comment bắt buộc (yêu cầu chủ repo sau smoke T2): ngắn gọn, mỗi ý một dòng, đánh số phân cấp `1` · `1.1` · `1.1.1`. Áp cho `workflows/comment.md` và cho lý do lùi bước trong `workflows/move.md` §6. Không viết đoạn văn; người nói dài thì tách dòng, giữ nguyên chữ.

## 1.0.0 · 2026-11-15

- Lá mới theo [ADR-046](../../../issues/archive/ADR-046-2026-11-15-tang-nghiep-vu-work-tren-la-kenh-tasks.md) QĐ-2. Làm trọn vòng đời một ticket mà không mở app.
- Năm workflow: `create` (hai lệnh, nói rõ ở L2) · `update` (hỏi lại khi đổi người phụ trách chính hoặc loại việc) · `move` (chặn nhảy cóc, bắt lý do khi lùi, đổi người được giao theo bước) · `comment` (giữ nguyên lời người, diễn biến không nhét vào mô tả) · `close` (chỉ ở trạng thái kết thúc, đóng hàng loạt phải trình bảng).
- Mọi tên trường và tên trạng thái đọc từ `memory/tasks-config/`; không hardcode. Ghi đi qua cổng L2 → người OK → L3 của lá kênh.
- Không hỗ trợ xoá ticket — xoá không khôi phục được qua API.
