---
github: 25, 26, 27
---

# WRK-003 — Sửa 3 lỗ hổng workflow (#25 #26 #27)

## Bối cảnh

Ba issue từ bài học thực tế cùng một workflow 8 bước, tạo chuỗi lỗ hổng:

1. **#27** — `triage-gate` không chặn thực thi khi session chưa có workflow (luồng "hỏi → ok → làm thẳng")
2. **#25** — Tiêu chí bước develop/test chỉ đếm số, không trace AC→TC; review trỏ BR thay AC
3. **#26** — Review vòng 2+ không ghi nhật ký vòng vào file bước — mất audit trail

## Giải pháp

| Nhóm | Thay đổi | Loại |
|---|---|---|
| **G1** (#27) | `triage-gate` nhận diện prompt xác nhận thực thi ngắn → enrich nhắc workflow; `minipower-router` §Triage thêm luật mềm | Hook JS + skill text |
| **G2** (#25) | Tiêu chí bước plan buộc AC→TC; bảng finding review buộc cột AC | Skill text × 5 lá |
| **G3** (#26) | Ép ghi nhật ký mỗi vòng review; prompt fork vòng N buộc ghi file bước | Skill text × 1 lá (gộp G2) |

## Skills chạm

- `minipower-router` 1.5.1 → 1.6.0
- `minipower-router-plan` 2.4.0 → 2.5.0 (G2 + G3)
- `minipower-test-strategy` 3.0.1 → 3.0.2
- `minipower-backend-plan-dotnet` 0.1.3 → 0.2.0
- `minipower-review-backend-developer-dotnet` 3.0.1 → 3.1.0
- `minipower-review-frontend-developer-react` 3.0.1 → 3.1.0
- Hook: `src/core/hooks/lib/triage-gate.js` + test
