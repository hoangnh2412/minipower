# Monthly analysis — báo cáo tháng cho ban lãnh đạo

Bản tháng phân tích, khác với [monthly.md](monthly.md) (liệt kê ticket của một người, không đếm, không nhận xét). Nguồn thiết kế: issue #15. Định nghĩa section: [reference/report-sections.md](../reference/report-sections.md). Cấu hình: `report-config.json → monthly`.

## 1. Tiền đề

Giống [daily-meeting.md](daily-meeting.md) § 1 — thiếu `memory/tasks-config/` ⇒ dừng; không có `report-config.json` ⇒ default `sections: ["headline","detail_by_person","detail_by_product","customer_summary","quality","velocity"]`, `output: "docs"`, `compare_previous: true`; không có `customers.json` ⇒ bỏ `customer_summary`.

## 2. Kỳ

Tháng dương lịch, mặc định tháng vừa kết thúc — khác `monthly.md` cũ (một người); bản này mặc định toàn đội, lọc một người chỉ khi người hỏi nêu rõ.

## 3. Section

| Section | Nội dung |
|---|---|
| `headline` | Tổng giờ tháng, số người, so với tháng trước |
| `detail_by_person` | Mỗi người: tổng giờ tháng, phân bổ theo sản phẩm, số issue xử lý, ngày không log |
| `detail_by_product` | Mỗi sản phẩm: giờ tháng, milestone đạt/trễ, ticket mở đầu → cuối tháng |
| `customer_summary` | Gom cross-product theo khách trong tháng |
| `quality` | Bug rate, review turnaround, issue treo > 14 ngày, issue quá hạn due date |
| `velocity` | Story point hoàn thành (nếu đội có khai), so 3 tháng gần nhất |

## 4. Nguồn dữ liệu

Qua lá kênh `minipower-tasks-{provider}` theo `memory/profile.json` — xem bảng ở [daily-meeting.md](daily-meeting.md) § 2. `quality`/`velocity` cần field story point hoặc lịch sử chuyển trạng thái — thiếu field ⇒ ghi "đội không khai {field}", không suy diễn.

## 5. Output

Cuối bản: mục **Sổ link** ([reference/links.md](../reference/links.md)) và mốc thời gian. Ghi theo `report-config.json → monthly.output`.
