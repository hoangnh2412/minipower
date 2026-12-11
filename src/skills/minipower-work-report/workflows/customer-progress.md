# Customer progress — snapshot một khách hàng xuyên sản phẩm (on-demand)

Chụp nhanh tình trạng **một khách hàng**, gom tất cả sản phẩm và dự án mà khách đang dùng. Nguồn thiết kế: issue #15. Định nghĩa section: [reference/report-sections.md](../reference/report-sections.md). Cấu hình: `report-config.json → customer_progress`.

## 1. Tiền đề

Giống [daily-meeting.md](daily-meeting.md) § 1. Cần `customers.json → customers` khai khách đó — không có ⇒ dừng, báo "chưa khai khách hàng trong customers.json".

## 2. Section

| Section | Nội dung |
|---|---|
| `products_overview` | Khách dùng mấy sản phẩm, tổng giờ gần nhất, tổng người phục vụ |
| `detail_by_product` | Mỗi sản phẩm khách đang dùng: sprint goal, % hoàn thành, giờ gần nhất, vướng mắc chính — dùng lại định nghĩa `detail_by_product` ở `report-sections.md`, chỉ lọc theo `subscriptions[].project_filter` của khách này |
| `staffing` | Ai phục vụ khách này (gom từ tất cả sản phẩm), phân bổ giờ |
| `risks` | Sản phẩm nào dừng/trễ ảnh hưởng khách, dependency giữa các sản phẩm khách đang dùng |
| `timeline` | Mốc sắp tới của khách: UAT date, go-live date, renewal — nếu `customers.json` hoặc issue due date có khai; không có ⇒ "chưa khai mốc" |

## 3. Nguồn dữ liệu

Qua lá kênh `minipower-tasks-{provider}` theo `memory/profile.json` — xem bảng ở [daily-meeting.md](daily-meeting.md) § 2. Danh sách sản phẩm + trạng thái lấy từ `customers.json → customers[].subscriptions`.

## 4. Output

Mặc định `session` (`report-config.json → customer_progress.output`). Người muốn lưu lại thì chọn ghi tài liệu qua mặt `docs`.
