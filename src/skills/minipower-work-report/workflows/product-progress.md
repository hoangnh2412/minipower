# Product progress — snapshot một sản phẩm xuyên khách (on-demand)

Chụp nhanh tình trạng **một sản phẩm**, xuyên tất cả khách đang dùng — góc nhìn sản phẩm, không phải góc sprint của một dự án. Nguồn thiết kế: issue #15. Định nghĩa section: [reference/report-sections.md](../reference/report-sections.md). Cấu hình: `report-config.json → product_progress`.

## 1. Tiền đề

Giống [daily-meeting.md](daily-meeting.md) § 1. Cần `customers.json → products` khai sản phẩm đó — không có ⇒ dừng, báo "chưa khai sản phẩm trong customers.json", không suy từ tên project.

## 2. Section

| Section | Nội dung |
|---|---|
| `product_overview` | Tên, mô tả, danh sách khách đang dùng + trạng thái mỗi khách (UAT / production / chờ chốt deal) |
| `customers_using` | Bảng khách · trạng thái · dự án phục vụ khách đó |
| `roadmap` | Epic/story lớn đang mở (lọc theo `products[].roadmap_epic_label`), % hoàn thành, dự kiến xong. Không khai `roadmap_epic_label` ⇒ "chưa khai roadmap_epic_label" |
| `sprint_status` | Goal sprint hiện tại của (các) dự án thuộc sản phẩm, % hoàn thành |
| `staffing` | Ai đang trên sản phẩm, giờ log gần nhất, bao nhiêu full-time vs part-time (phân mảnh) |
| `tech_debt` | Bug backlog: số bug mở, số treo > 14 ngày, trend |
| `review_queue` | Issue ở trạng thái review bao lâu, ai review, bottleneck |
| `risks` | Tính năng chặn nhiều khách, dependency ngoài team, giờ về 0 |
| `history` | 3 sprint gần nhất: giờ, velocity, % complete |

## 3. Nguồn dữ liệu

Qua lá kênh `minipower-tasks-{provider}` theo `memory/profile.json` — xem bảng ở [daily-meeting.md](daily-meeting.md) § 2. Danh sách khách + trạng thái lấy từ `customers.json`, không tự đoán từ tên ticket.

## 4. Output

Mặc định `session` (`report-config.json → product_progress.output`). Người muốn lưu lại thì chọn ghi tài liệu qua mặt `docs`.
