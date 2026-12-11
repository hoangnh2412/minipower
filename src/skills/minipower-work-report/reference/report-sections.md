# Section dùng chung — 6 báo cáo phân tích

Mô tả từng section mà `report-config.json` có thể bật/tắt cho 6 loại báo cáo (issue #15): `daily_meeting` · `weekly` · `monthly` · `project_progress` · `product_progress` · `customer_progress`. Mỗi workflow trong `../workflows/` chỉ nêu *thứ tự và cách gộp* của section mình dùng; định nghĩa gốc nằm ở đây — tránh chép lại nhiều nơi.

Ba workflow `daily` / `weekly` / `monthly` cũ (liệt kê ticket, không đếm, không nhận xét) **không** dùng section ở đây — khuôn riêng ở `../SKILL.md`.

## Quy tắc đọc bảng

- **Nguồn dữ liệu**: gọi qua lá kênh `minipower-tasks-{provider}` theo tên mặt khai ở `memory/profile.json` — không hardcode provider trong workflow.
- **Format output**: hình thức viết trong bản — bullet ngắn, bảng, hay đoạn. Không nêu ở đây ⇒ workflow riêng tự quyết nhưng phải giữ "không lặp" (dữ liệu đã đưa ở section trước không chép lại nguyên văn ở section sau, chỉ link).
- Section không có trong `report-config.json → {loại}.sections` ⇒ workflow bỏ hẳn, không ghi "không có". Section có trong cấu hình nhưng không có dữ liệu ⇒ ghi "không có" và giữ tiêu đề.

## Section cho báo cáo theo nhịp (daily / weekly / monthly)

| Section | Mục đích | Nguồn dữ liệu | Format output |
|---|---|---|---|
| `headline` | 2–3 dòng KPI đầu bản: tổng giờ công, số người log, so với kỳ trước (`compare_previous`) | worklog | Bullet ngắn, không bảng |
| `overview` | Điểm nhanh toàn cảnh, mỗi dòng 1–2 câu, trỏ link sang `detail_by_product` thay vì kể lại. Ghi rõ khách hàng bị ảnh hưởng nếu có. Lỗi cấu hình sprint (ví dụ sprint không có goal) gom vào một bảng riêng trong section này | worklog + sprint | Bullet + link `#{anchor}`; 1 bảng lỗi cấu hình (nếu có) |
| `detail_by_product` | Phần viết đầy đủ nhất — theo sản phẩm (`customers.json → products`): khách hàng đang dùng, sprint goal, bảng nhân sự (hôm qua / hôm nay / vướng mắc) | worklog + issue + sprint + comment | Mỗi sản phẩm một đoạn + 1 bảng nhân sự |
| `actions` | Việc cần làm, ưu tiên P1/P2/P3 theo luật ở `../workflows/daily-meeting.md` § Ưu tiên. Gom từ `detail_by_product`, không đọc lại board | tổng hợp từ `detail_by_product` | 3.1 theo sản phẩm (đoạn ngắn) · 3.2 theo nhân sự (bảng gọn, không chép mô tả) |
| `logwork` | Số giờ đã log, theo sản phẩm và theo người — có khách vs nội bộ | worklog | 4.1 theo sản phẩm (bảng số) · 4.2 theo nhân sự (bảng số) |
| `customer_summary` | Tổng hợp cross-product theo khách (`customers.json → customers`). Chi tiết đầy đủ chỉ cho khách có cờ P1/P2 ở `actions`; khách còn lại chỉ 1 dòng | `customers.json` + `detail_by_product` + `logwork` | Bảng tổng quan + đoạn chi tiết (khách P1/P2 only) |
| `sprint_progress` | % hoàn thành sprint hiện tại, goal nào xong / chưa, theo từng sản phẩm/dự án | sprint | Bảng: sản phẩm · goal · % · trạng thái |
| `trend` | So với kỳ trước: giờ tăng/giảm, ticket mở/đóng tăng/giảm, velocity. Chỉ bật khi `compare_previous: true` | worklog + issue + (bản kỳ trước nếu lưu) | Bảng số, không đoạn văn |
| `detail_by_person` | Theo người: tổng giờ kỳ, phân bổ theo sản phẩm, số issue xử lý, ngày không log | worklog + issue | Một bảng, mỗi dòng một người |
| `quality` | Bug rate, review turnaround, issue treo > 14 ngày, issue quá hạn due date | issue + comment (thời điểm chuyển trạng thái) | Bảng chỉ số |
| `velocity` | Story point hoàn thành kỳ này, so 3 kỳ gần nhất (nếu đội có khai story point) | sprint/issue (field story point) | Bảng số theo kỳ |

## Section cho báo cáo on-demand (project / product / customer progress)

| Section | Mục đích | Nguồn dữ liệu | Format output |
|---|---|---|---|
| `sprint_status` | Goal, % hoàn thành, số ngày còn lại của sprint hiện tại | sprint | Bullet ngắn |
| `burndown` | Tóm tắt burndown — còn bao nhiêu việc/điểm so với kế hoạch, không vẽ biểu đồ | sprint + issue | 1–2 dòng |
| `backlog_health` | Ticket theo trạng thái, bao nhiêu không có assignee, bao nhiêu treo | issue | Bảng ngắn |
| `risks` | Issue treo lâu nhất, goal gần deadline chưa xong, hàng chờ review, dependency ngoài team | issue + comment | Bullet, mỗi rủi ro 1 dòng + link |
| `staffing` | Ai đang trên dự án/sản phẩm/khách, giờ log gần nhất, phân mảnh (song song mấy dự án) | worklog + members.json | Bảng: người · giờ gần nhất · số dự án song song |
| `customer_impact` | Khách nào đang dùng, trạng thái, ảnh hưởng nếu dự án trễ | `customers.json` | Bullet, mỗi khách 1 dòng |
| `product_overview` | Tên, mô tả, danh sách khách đang dùng + trạng thái mỗi khách | `customers.json → products/customers` | Đoạn ngắn + bảng khách |
| `customers_using` | Danh sách khách dùng sản phẩm, trạng thái (UAT/production/chờ chốt deal) | `customers.json` | Bảng: khách · trạng thái · dự án |
| `roadmap` | Epic/story lớn đang mở gắn `roadmap_epic_label`, % hoàn thành, dự kiến xong | issue (lọc theo `products.json → roadmap_epic_label`) | Bảng: epic · % · dự kiến |
| `tech_debt` | Bug backlog: số bug mở, số treo > 14 ngày, trend | issue | Bảng số |
| `review_queue` | Issue ở trạng thái review bao lâu, ai review, bottleneck | issue + comment | Bảng: ticket · ngày trong review · người review |
| `history` | 3 sprint gần nhất: giờ, velocity, % complete | worklog + sprint (lịch sử) | Bảng 3 dòng |
| `products_overview` | Khách dùng mấy sản phẩm, tổng giờ gần nhất, tổng người phục vụ | `customers.json` + worklog | Bullet ngắn |
| `timeline` | Mốc sắp tới của khách: UAT date, go-live date, renewal (nếu khai) | `customers.json` (nếu khai mốc) hoặc issue due date | Bảng: mốc · ngày |

Section `detail_by_product` dùng lại được ở `customer_progress` (góc nhìn 1 khách, lọc theo sản phẩm khách đó đang dùng) — không định nghĩa lại, chỉ đổi phạm vi lọc.

## Không thuộc section nào ở đây

- **Sổ link** — luật riêng ở [links.md](links.md), không khai trong `report-config.json`.
- **Ba mục của `daily`/`weekly`/`monthly` cũ** (milestone/release sắp hạn, cập nhật trong kỳ, chậm deadline) — khuôn ở `../SKILL.md`, không dùng `report-config.json`.
