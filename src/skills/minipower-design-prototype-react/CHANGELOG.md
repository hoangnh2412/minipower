# Changelog — minipower-design-prototype-react

Mới nhất lên trên. Chỉ ghi khi `metadata.version` đổi (ADR-044 §8.1) — không ghi từng sửa câu chữ nhỏ không đổi version.

## 0.1.0 · 2026-12-01

- Phiên bản đầu (ADR-048 — mở loại việc `design`): prototype React dùng component thật `@platform/core`, nhiều phương án song song dưới `design/{module}/{feature}/{variant}/`, không bao giờ ghi ngoài `design/**`, bàn giao qua script `tools/promote.mjs` (copy, giữ nguyên variant gốc làm hồ sơ).
