# Changelog — minipower-router-selfcheck

## 0.2.1

- Đối chiếu từng dòng `criteria` (tên trường mới của khuôn `TPL-workflow.yaml`, WRK-005 #7) thay cho `acceptance` — luật không đổi.

## 0.2.0

- Thêm quy tắc đối chiếu từng dòng acceptance, không nhận "gần đúng" (#28, #29)

## 0.1.2 · 2026-11-30

- README: link hub router (đã gộp) → [src/agents/README.md § Skill dùng chung](../../agents/README.md#skill-dùng-chung-agent-chính). "lá `*-review` của pack" → lá `minipower-review-{vai}` của vai chủ artifact.
- SKILL: dòng `**Pack:**` → `**Loại việc:**`. `description` + thân: "review cuối của pack" → "review cuối theo vai"; câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).

## 0.1.1 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 0.1.0 · 2026-11-07

- Phiên bản ban đầu.
