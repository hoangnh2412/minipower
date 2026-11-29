# Support — Vận hành & Bảo trì

**Lăng kính hỗ trợ** người vận hành/bảo trì. Phase: `change-control` (giai đoạn Maintenance). Skill: [change-control](../../analyst/skills/minipower-analyst-cr/SKILL.md).

## Goal
Giữ hệ thống chạy đúng sau bàn giao; mọi thay đổi có kiểm soát (sửa tại chỗ, tăng `version`; CR khi người yêu cầu), có trace về quyết định gốc.

## Deliverables
DOC-18 (change request register) · incident report · postmortem · cập nhật DOC đã duyệt (tăng `version`).

## Checklist
- [ ] Thay đổi artifact đã duyệt → sửa tại chỗ, tăng `version`, báo vai bị ảnh hưởng; CR **chỉ** khi người yêu cầu rõ ràng
- [ ] Sự cố → [incident report](../../router/templates/TPL-incident-report.md); lặp lại → [postmortem](../../router/templates/TPL-postmortem.md)
- [ ] CR trace về FR/ADR bị ảnh hưởng ([decision-log](../docs/decision-log.md) trường Affects)
- [ ] Quyết định cũ liên quan → kế thừa/supersede, không quyết lại
- [ ] Root cause thật, không dừng ở triệu chứng

## Câu hỏi cần hỏi
- Thay đổi này ảnh hưởng module/hệ thống/consumer nào?
- Quyết định gốc (ADR/DEC) nào đang chi phối chỗ này?
- Sự cố: tác động, tần suất, mức khẩn?
- Root cause hay mới chỉ là triệu chứng?
- Cần cập nhật DOC nào để không lệch tài liệu?
