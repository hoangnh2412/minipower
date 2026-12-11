# Weekly analysis — tổng hợp tuần cho lead review

Bản tuần phân tích, khác với [weekly.md](weekly.md) (liệt kê ticket, không đếm, không nhận xét). Nguồn thiết kế: issue #15. Định nghĩa section: [reference/report-sections.md](../reference/report-sections.md). Cấu hình: `report-config.json → weekly`.

## 1. Tiền đề

Giống [daily-meeting.md](daily-meeting.md) § 1 — thiếu `memory/tasks-config/` ⇒ dừng; không có `report-config.json` ⇒ default `sections: ["headline","sprint_progress","detail_by_product","logwork","customer_summary","trend"]`, `output: "docs"`, `compare_previous: true`; không có `customers.json` ⇒ bỏ `customer_summary`.

## 2. Kỳ

7 ngày tính tới lúc đọc, trừ khi người nêu khác.

## 3. Section

| Section | Nội dung |
|---|---|
| `headline` | Tổng giờ công cả tuần, số người log, so với tuần trước (`compare_previous`) |
| `sprint_progress` | % hoàn thành sprint hiện tại của từng sản phẩm/dự án, goal nào xong, goal nào chưa |
| `detail_by_product` | Mỗi sản phẩm: giờ tuần, ticket mở/đóng/treo, vướng mắc chính |
| `logwork` | Log work tuần theo sản phẩm và theo nhân sự — tổng tuần, trung bình ngày |
| `customer_summary` | Gom cross-product theo khách trong tuần |
| `trend` | So với tuần trước: giờ tăng/giảm, ticket mở tăng/giảm, velocity. Chỉ bật khi `compare_previous: true` |

Mỗi section theo đúng định nghĩa ở `report-sections.md`. Khác daily-meeting ở chỗ không cần bảng nhân sự "hôm qua/hôm nay/vướng mắc" chi tiết từng người — gộp theo sản phẩm là đủ.

## 4. Nguồn dữ liệu

Qua lá kênh `minipower-tasks-{provider}` theo `memory/profile.json` — xem bảng ở [daily-meeting.md](daily-meeting.md) § 2.

## 5. Output

Cuối bản: mục **Sổ link** ([reference/links.md](../reference/links.md)) và mốc thời gian (kỳ, đọc lúc nào). Ghi theo `report-config.json → weekly.output`.
