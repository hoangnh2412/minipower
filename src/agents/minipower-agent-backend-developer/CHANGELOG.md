# Changelog — minipower-agent-backend-developer

## 1.0.1 · 2026-11-30

- Bảng Phần cứng sinh lại (ADR-047 đợt 5): `review_consumes` in dạng có cấu trúc — mỗi phần tử `` `id` — check · `glob` `` (nguồn `rules.json → roles[].review_consumes`); nghĩa không đổi.

## 1.0.0 · 2026-11-30

- Phiên bản đầu (ADR-047 đợt 4, task 4.1): `AGENT.md` — phần cứng sinh từ `rules.json → roles`, luật chung sinh từ `_common.md`, luật "platform trước" sinh từ `_engineer.md`, 12 mục chuẩn từ nháp 12 vai.
- `README.md` gộp hub `backend` cũ (bảng skill, cài vào Cursor, publish sang repo consumer, prompt mẫu); mang sang phần còn đúng của `DEV.md` (không thêm nghiệp vụ ngoài FR, lệch tài liệu thì nêu lại).
