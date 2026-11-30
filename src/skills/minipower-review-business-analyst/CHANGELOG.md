# Changelog — minipower-review-business-analyst

## 2.0.1 · 2026-11-30

- README: câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).

## 2.0.0 · 2026-11-30

- Gộp hai lá `minipower-analyst-review` + `minipower-discovery-review` thành một lá (ADR-047 QĐ-1 — lá review mang tên vai đầy đủ; chỉ khác góc nhìn ⇒ một skill). Hai workflow: `workflows/discovery.md` (DOC-01/02/03) · `workflows/requirements.md` (SRS / FR / AC); tiêu chí của hai lá cũ giữ nguyên chữ, chỉ dời chỗ. Ai gọi theo tên cũ phải đổi sang tên mới. <!-- nhắc có chủ đích: tên cũ, bản ghi gộp lá -->
- Lịch sử bên dưới chép nguyên từ hai lá cũ.

## 1.0.0 · 2026-11-07 — `minipower-analyst-review` <!-- nhắc có chủ đích: tên cũ, bản ghi gộp lá -->

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).

## 1.0.0 · 2026-11-07 — `minipower-discovery-review` <!-- nhắc có chủ đích: tên cũ, bản ghi gộp lá -->

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
