# Project progress — snapshot một dự án (on-demand)

Chụp nhanh tình trạng **một dự án** tại thời điểm hỏi — không theo nhịp cố định, gọi khi PM/Lead cần. Nguồn thiết kế: issue #15. Định nghĩa section: [reference/report-sections.md](../reference/report-sections.md). Cấu hình: `report-config.json → project_progress`.

## 1. Tiền đề

Giống [daily-meeting.md](daily-meeting.md) § 1. Người hỏi phải nêu rõ dự án (key theo `projects.json`), hoặc `scope.json → projects` có đúng một dự án — nhiều hơn một thì hỏi lại, không đoán.

## 2. Section

| Section | Nội dung |
|---|---|
| `sprint_status` | Goal, % hoàn thành, ngày còn lại của sprint hiện tại |
| `burndown` | Tóm tắt còn bao nhiêu việc/điểm so với kế hoạch |
| `backlog_health` | Ticket theo trạng thái, bao nhiêu không có assignee, bao nhiêu treo |
| `risks` | Issue treo lâu nhất, goal gần deadline chưa xong, hàng chờ review |
| `staffing` | Ai đang trên dự án, giờ log gần nhất, phân mảnh (mấy dự án song song) |
| `customer_impact` | Khách nào đang dùng sản phẩm của dự án này, trạng thái, ảnh hưởng nếu trễ — cần `customers.json`, thiếu thì bỏ section |
| `history` | 3 sprint gần nhất: giờ, velocity, % complete |

## 3. Nguồn dữ liệu

Qua lá kênh `minipower-tasks-{provider}` theo `memory/profile.json` — xem bảng ở [daily-meeting.md](daily-meeting.md) § 2.

## 4. Output

Mặc định `session` (`report-config.json → project_progress.output`) — chỉ trả lời trong phiên, không tự ghi/gửi. Người muốn lưu lại thì chọn ghi tài liệu qua mặt `docs`.
