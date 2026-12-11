# Daily meeting — phân tích toàn cảnh cho buổi họp daily

Bản dài cho buổi họp daily của PM/Lead: không chỉ liệt kê ticket (đó là [daily.md](daily.md)) mà **phân tích** — ai đã làm gì, sprint goal còn bao nhiêu, vướng mắc ở đâu, khách nào bị ảnh hưởng. Nguồn thiết kế: issue #15. Định nghĩa section: [reference/report-sections.md](../reference/report-sections.md). Cấu hình: `memory/tasks-config/report-config.json → daily_meeting`.

## 1. Tiền đề

- Thiếu `memory/tasks-config/` ⇒ dừng, sang [minipower-work-profile](../../minipower-work-profile/SKILL.md).
- Không có `report-config.json` ⇒ dùng default: `sections: ["headline","overview","detail_by_product","actions","logwork","customer_summary"]`, `worklog_max_words: 30`, `strip_commit_hash: true`, `target_chars: [28000, 38000]`, `output: "docs"`, `compare_previous: true`.
- Không có `customers.json` ⇒ bỏ section `customer_summary` và mọi nhắc khách hàng trong `overview`; các section khác vẫn chạy bình thường theo `projects.json`.
- Mỗi section bật/tắt theo `report-config.json → daily_meeting.sections`. Section không được khai ⇒ bỏ hẳn, không ghi "không có".

## 2. Nguồn dữ liệu — gọi qua lá kênh, không hardcode provider

Mặt `tasks` của `memory/profile.json` quyết định lá kênh gọi: `minipower-tasks-{provider}` (`jira` · `openproject` · `lark` · `gitlab`…). Workflow này **không nêu tên provider cụ thể** — chỉ nêu loại dữ liệu cần, lá kênh biết cách lấy:

| Cần | Hỏi lá kênh gì |
|---|---|
| Worklog hôm qua | Time log / worklog theo ngày, theo người |
| Sprint goal | Sprint / iteration hiện tại của từng dự án trong `products.projects` |
| Ticket + trạng thái | Issue list theo dự án, lọc `updated_at` |
| Vướng mắc | 10 comment mới nhất mỗi ticket đang mở, theo luật đọc comment ở `../SKILL.md` |

Thiếu tool cần (ví dụ lá kênh chưa có time log) ⇒ section liên quan ghi "không đọc được — lá kênh chưa hỗ trợ {việc}", không suy diễn số liệu.

## 3. Khuôn 5 phần + Headline

```markdown
# Daily meeting — {ngày đọc}

{headline}

## §1. Tổng quan
{overview}

## §2. Chi tiết theo sản phẩm
{detail_by_product — một ### mỗi sản phẩm}

## §3. Việc cần làm
### 3.1 Theo sản phẩm
{actions theo sản phẩm, có cờ P1/P2/P3}
### 3.2 Theo nhân sự
{bảng gọn}

## §4. Log work
### 4.1 Theo sản phẩm
{bảng số, tách khách vs nội bộ}
### 4.2 Theo nhân sự
{bảng số}

## §5. Tổng hợp theo khách hàng
{customer_summary}

## Sổ link
{khuôn ở ../reference/links.md}

---
Kỳ: {ngày} · đọc lúc {giờ} · so với {ngày hôm trước nếu compare_previous}
```

### Headline

2–3 dòng: tổng giờ công hôm qua, số người log, so với hôm trước đó (chỉ khi `compare_previous: true`). Không bảng, không đoạn văn dài.

### §1 Tổng quan

Mỗi dòng 1–2 câu, bullet, trỏ link `#{anchor-sản-phẩm}` sang §2 — **không kể lại** nội dung §2. Ghi rõ tên khách hàng bị ảnh hưởng ngay trong bullet nếu sản phẩm đó đang dừng hoặc chậm. Lỗi cấu hình sprint (sprint không có goal, sprint quá hạn chưa đóng…) gom thành **một bảng riêng** cuối §1, không lẫn vào bullet.

### §2 Chi tiết theo sản phẩm — phần duy nhất viết đầy đủ

Một `###` cho mỗi sản phẩm (`customers.json → products`, hoặc mỗi project trong `projects.json` khi không có `customers.json`). Mỗi sản phẩm:

1. Khách hàng đang dùng (tra `customers.json → customers[].subscriptions`), trạng thái mỗi khách.
2. Sprint goal hiện tại, % hoàn thành.
3. Bảng nhân sự: cột **Người · Hôm qua · Hôm nay · Vướng mắc**. "Hôm qua"/"Hôm nay" lấy từ worklog + comment cập nhật trạng thái, không suy diễn. "Vướng mắc" chỉ ghi khi đọc được từ comment, trống thì để trống (không viết "không có" trong từng dòng bảng — chỉ dòng tiêu đề mục mới ghi "không có").

Sản phẩm không có hoạt động nào trong ngày ⇒ một dòng "không có hoạt động", không tạo bảng rỗng.

### §3 Việc cần làm — ưu tiên P1/P2/P3

Gom **từ §2**, không đọc lại board. Ba mức ưu tiên, nêu rõ lý do xếp mức:

| Mức | Điều kiện |
|---|---|
| **P1** | Sản phẩm dừng hoạt động **và** có khách hàng bị ảnh hưởng; hoặc sprint goal #1 chưa xong gần hết sprint; hoặc chặn nhiều người cùng lúc |
| **P2** | Issue treo quá 14 ngày; sprint đã quá hạn chưa đóng; người ngừng log giờ nhiều ngày; hàng chờ review tồn đọng |
| **P3** | Lỗi cấu hình sprint; ticket trùng tên; task/activity cũ còn mở không ai động vào |

**3.1 Theo sản phẩm** — đoạn ngắn, mỗi sản phẩm liệt kê action kèm mức P1/P2/P3, không lặp mô tả đã có ở §2.

**3.2 Theo nhân sự** — **bảng gọn**: cột **Người · Action · Mức**. Không copy lại mô tả worklog hay vướng mắc — chỉ tên action.

### §4 Log work — bảng số, không lặp flag

**4.1 Theo sản phẩm** — bảng số: cột **Sản phẩm · Giờ (có khách) · Giờ (nội bộ) · Tổng**. "Có khách" = log work gắn với ticket thuộc `project_filter` của một `subscriptions[]`; còn lại là "nội bộ".

**4.2 Theo nhân sự** — bảng số: cột **Người · Giờ hôm qua · Số ticket log**. Mô tả worklog (nếu cần trích) **≤ 30 từ** (`worklog_max_words`), **bỏ hash commit** (`strip_commit_hash: true`) trước khi hiển thị — không copy nguyên văn log dài.

### §5 Tổng hợp theo khách hàng — cross-product

Chỉ chạy khi có `customers.json`. Bảng tổng quan tất cả khách: cột **Khách · Sản phẩm đang dùng · Trạng thái**. **Chi tiết đầy đủ** (đoạn văn, không chỉ bảng) chỉ viết cho khách có ít nhất một action P1/P2 ở §3 gắn tới khách đó — khách còn lại chỉ xuất hiện trong bảng tổng quan, không có đoạn riêng.

## 4. Nguyên tắc không lặp (bài học prototype 52K ký tự)

- §1 chỉ bullet + link — không kể chuyện đã có ở §2.
- §3.2 bảng gọn — không copy mô tả worklog hay vướng mắc từ §2.
- §4.2 bảng số — không lặp cờ P1/P2/P3 đã nêu ở §3.
- Worklog description ≤ 30 từ, bỏ hash commit.
- §5 chỉ khách P1/P2 mới có đoạn chi tiết; còn lại ở bảng tổng quan.

Vi phạm một trong năm điều trên ⇒ coi là lỗi khuôn, sửa lại trước khi đưa ra output.

## 5. Kích thước mục tiêu

`target_chars: [28000, 38000]` — không phải giới hạn cứng. Vượt nhiều hơn mức này: kiểm lại §2 có đang chép nguyên văn comment dài không, có vi phạm nguyên tắc không lặp ở mục 4 không. Ngắn hơn nhiều: kiểm lại có sản phẩm nào bị bỏ sót, có đang gộp nhiều sản phẩm vào một mục không đúng.

## 6. Output

Theo `report-config.json → daily_meeting.output` (`docs` mặc định): ghi tài liệu qua mặt `docs` sau khi người xem bản nháp trong phiên và đồng ý — lá này không tự ghi ra ngoài phiên. `chat` ⇒ gửi qua mặt `chat`, cùng điều kiện xác nhận. `session` ⇒ chỉ trả lời trong phiên.

Cuối bản luôn có mục **Sổ link** theo [reference/links.md](../reference/links.md) và dòng mốc thời gian: kỳ, đọc lúc nào, có so với hôm trước hay không.
