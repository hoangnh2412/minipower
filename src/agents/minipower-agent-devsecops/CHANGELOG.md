# Changelog — minipower-agent-devsecops

## 1.0.1 · 2026-11-30

- `sad-nfr` thêm `docs/*/*/sad.md` · `docs/_shared/api/**`, check thêm "bảo mật thiết kế": tiêu chí `bảo-mật-thiết-kế` của DevSecOps soát artifact SA viết — fan-out chọn vai chủ theo vùng ghi nên DevSecOps chỉ được giao ở vai tiêu thụ (ADR-047 đợt 5).

- Bảng Phần cứng sinh lại (ADR-047 đợt 5): `review_consumes` in dạng có cấu trúc — mỗi phần tử `` `id` — check · `glob` `` (nguồn `rules.json → roles[].review_consumes`); nghĩa không đổi.

## 1.0.0 · 2026-11-30

- Phiên bản đầu (ADR-047 đợt 4, task 4.1): `AGENT.md` — phần cứng sinh từ `rules.json → roles`, luật chung sinh từ `_common.md`, luật "platform trước" sinh từ `_engineer.md`, 12 mục chuẩn từ nháp 12 vai.
- `README.md` gộp hub `ops` cũ; mang sang phần còn đúng của `DevOps.md` (dry-run trước cutover, tiêu chí go / no-go, rollback mất bao lâu).
