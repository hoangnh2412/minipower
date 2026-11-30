# Changelog — minipower-agent-business-analyst

## 1.0.1 · 2026-11-30

- README: tên workflow lá review theo khuôn mới (`own-discovery`, `own-requirements`).

- Bảng Phần cứng sinh lại (ADR-047 đợt 5): `review_consumes` in dạng có cấu trúc — mỗi phần tử `` `id` — check · `glob` `` (nguồn `rules.json → roles[].review_consumes`); nghĩa không đổi.

## 1.0.0 · 2026-11-30

- Phiên bản đầu (ADR-047 đợt 4, task 4.1): `AGENT.md` — phần cứng sinh từ `rules.json → roles`, luật chung sinh từ `_common.md`, 12 mục chuẩn từ nháp 12 vai.
- `README.md` gộp hub `analyst` + `discovery` cũ; mang sang phần còn đúng của file vai cũ `BA.md` (vấn đề gốc, AC có ca âm, giả định ghi rõ).
