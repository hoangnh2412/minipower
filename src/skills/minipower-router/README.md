# minipower-router

Intent → triage đơn hay phức → một lá cho mỗi task, kèm agent của lá (bảng *Lá → agent* trong [SKILL.md](SKILL.md), sinh từ `rules.json`). Việc PHỨC → [minipower-router-plan](../minipower-router-plan/README.md).

Lá dùng chung của agent chính (`minipower-router*`). Agent vai không gọi agent khác; chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 · ADR-043).

Gọi Agent hoặc `/minipower-router` + mô tả việc. Trước khi chạy: thông báo `Sẽ chạy {skill} để xử lý {việc}` rồi đọc SOP lá đó. Chi tiết: [README gốc § Gọi chung](../../../README.md#gọi-chung--tự-chọn-skill).
