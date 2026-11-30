# Changelog — minipower-presales-quotation

## 1.0.3 · 2026-11-30

- `reference/excel-workbook.md`: bỏ câu "`.gitignore` của pack chặn…" (lá không có file đó) → luật lời: không commit `*.xlsx` / `out/` sinh ra.

## 1.0.2 · 2026-11-30

- Ví dụ đo PII (`references/vi-du-vna-lakehouse.md`) bỏ đường dẫn theo cây tài liệu cũ, chỉ giữ tên thư mục tầng bronze (ADR-047 đợt 3); số liệu không đổi.
- Ví dụ `examples/estimate-vna-lakehouse.json`: chứng cứ khảo sát nguồn dời từ cây cũ sang `assets/survey/lakehouse/` (cây dự án mới); số liệu không đổi.

## 1.0.1 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.
- `scripts/params.py`: chú thích khung giai đoạn trỏ `rules.json → phase_by_doc` thay cho `contracts/pack-manifest.md` (manifest pack đã bỏ, ADR-047).

## 1.0.0 · 2026-11-07

- Phiên bản ban đầu, đóng dấu theo ADR-044 bước 2 (lá đã có mặt trong repo trước thời điểm này).
