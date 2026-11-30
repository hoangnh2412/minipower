# minipower-meeting-note

Ghi một cuộc họp thành biên bản theo khuôn `TPL-meeting-note`, rồi tách quyết định, câu hỏi, link khách, việc cần làm về đúng sổ của dự án. Loại việc `meeting`, dùng chung mọi vai — `install` cài kèm mọi agent (`rules.json → agent_shared_prefixes`). Agent đọc [SKILL.md](./SKILL.md).

## Khi nào dùng

| Tình huống | Làm gì |
|---|---|
| Vừa họp xong, có ghi âm đã chép lời / ghi chép tay / log chat | Ghi biên bản `assets/meeting-note/YYYY-MM-DD-{loại}-{slug}.md`, tách nội dung về sổ |
| Họp có khách | Biên bản `visibility: client` — ghi chú nội bộ để biên bản `internal` riêng |
| Đã gửi biên bản / khách đã xác nhận | Báo agent để chuyển `status` sang `sent` / `confirmed` |

Vai chủ trì ghi biên bản (presales · business-analyst · solution-architect · project-manager · devsecops · support — bảng theo loại họp ở [SKILL.md](./SKILL.md#vai-chủ-trì--vai-ghi)). Dù ai chủ trì, **PM** chịu trách nhiệm đưa việc cần làm thành việc trên kế hoạch / board.

**Không dùng cho:**

- Tạo / sửa ticket từ việc cần làm → PM dùng lá kênh `minipower-tasks-*` của dự án
- Lập kế hoạch từ kết quả họp → [minipower-plan-project](../minipower-plan-project/README.md)
- Bài học "làm chưa tốt" sau buổi retro → [minipower-router-retro](../minipower-router-retro/README.md)
- Báo cáo sự cố / postmortem → [minipower-ops-incident](../minipower-ops-incident/README.md) (biên bản họp sự cố vẫn ghi ở đây)

## Prompt mẫu

```text
Ghi biên bản buổi làm rõ yêu cầu module HSO chiều nay, có khách phòng nghiệp vụ dự.
Ghi chép của tôi ở dưới — tách quyết định, câu hỏi còn mở, link khách gửi.
<dán ghi chép>
```

```text
Biên bản MTG-2026-11-29-01 đã gửi khách sáng nay — chuyển sent.
```

```text
Sprint review hôm nay, đây là transcript. Ghi biên bản nội bộ, việc cần làm giao PM.
```

## Ví dụ tách

Ghi chép người đưa:

> Khách chốt: hồ sơ quá 3 ngày chưa duyệt thì tự chuyển cấp 2. Khách gửi link quy trình duyệt (Google Docs). Chưa rõ cấp 2 có được trả hồ sơ về cấp 1 không — khách trả lời trước thứ Tư. BA cập nhật FR duyệt hồ sơ.

| Nội dung | Mục trong biên bản | Về đâu |
|---|---|---|
| "Quá 3 ngày tự chuyển cấp 2" — khách **đã chốt** | 4. Quyết định — `DEC-REQ-013`, ảnh hưởng `HSO-FR-003` | entry `### DEC-REQ-013` trong `memory/decision-log.md`, `Trace:` có `MTG-…` |
| "Cấp 2 có được trả về cấp 1?" — chưa có câu trả lời | 6. Câu hỏi còn mở — Ai trả lời: Khách, hạn thứ Tư | một dòng trong `memory/open-questions.md`, Ghi chú `MTG-…` |
| Link quy trình duyệt | 7. Link — `LNK-…` (mới hoặc đã có trong sổ) | `assets/links/LNK-NNN-quy-trinh-duyet.md` theo `TPL-link`; `access` nguồn không nói → hỏi |
| "BA cập nhật FR" | 5. Việc cần làm — vai nhận `business-analyst`, Ticket trống | danh sách giao PM — lá không tạo ticket |
| `HSO-FR-003` bị kéo theo | 8. Tài liệu bị ảnh hưởng | báo vai sở hữu (`business-analyst`) |

"Để xem lại", "nên cân nhắc" không phải quyết định — vào câu hỏi mở hoặc việc cần làm.

## Quy tắc (tóm tắt)

- Chỉ ghi điều có trong nguồn; thiếu thì hỏi **một lượt**, không đoán.
- Không ghi tên người thật — id vai / `open_id` trong `memory/tasks-config/members.json`; bên khách ghi chức danh.
- Sổ nào ngoài vùng ghi của vai (vd. `memory/decision-log.md`) → liệt kê cho vai có quyền ghi, không ghi hộ.
- `status` chỉ đổi khi người báo đã gửi / đã được xác nhận.

## Liên quan

- Khuôn: [TPL-meeting-note](../../core/templates/TPL-meeting-note.md) · [TPL-link](../../core/templates/TPL-link.md) · [decision-log](../../core/docs/decision-log.md)
- Thư mục dự án: [assets/meeting-note](../../core/project-skeleton/assets/meeting-note/README.md) · [assets/links](../../core/project-skeleton/assets/links/README.md)
- Bảng skill dùng chung: [chỉ mục agent](../../agents/README.md#skill-dùng-chung-agent-chính)
