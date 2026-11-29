# memory/agents — Memory riêng từng vai

Mỗi vai một folder `memory/agents/{vai}/` (id vai, vd `business-analyst`). **Có commit** — bài học dùng chung cả đội, ở lại với vai khi vai đổi người. File từng vai **tạo khi vai ghi lần đầu**, init không tạo sẵn.

| File | Nội dung | Khuôn |
|------|----------|-------|
| `lessons.md` | Bài học của vai ở dự án này — agent đọc mục `open` trước mỗi việc | `TPL-lesson` |
| `platform-gaps.md` | Năng lực platform chưa có, đã tự viết — retro gom để đề xuất | `TPL-platform-gap` |
| `preferences.md` | Sở thích làm việc của vai ở dự án này | — |
| `handover-YYYY-MM-DD.md` | Bản bàn giao khi vai đổi người | `TPL-handover` |

Chỉ vai đó ghi folder của mình. Memory chỉ giữ **cách làm** — không chép nội dung `docs/`, không lưu dữ liệu khách, không lưu secret.
