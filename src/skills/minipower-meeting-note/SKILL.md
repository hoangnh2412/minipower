---
name: minipower-meeting-note
description: Ghi biên bản họp theo TPL-meeting-note, tách quyết định → decision-log, câu hỏi → open-questions, link khách → assets/links/, việc → giao PM. Dùng khi ghi biên bản, meeting note, họp khách, kickoff, sprint review, chốt nội dung họp — không tạo task, không bịa ngoài nguồn.
metadata:
  workflow: github
  version: 1.0.0
---

# Biên bản họp — dùng chung mọi vai

Lá dùng chung: cài kèm mọi agent (`rules.json → agent_shared_prefixes`). Ghi một cuộc họp thành biên bản theo [TPL-meeting-note](../../core/templates/TPL-meeting-note.md), rồi tách từng loại nội dung về đúng sổ của dự án. Hướng dẫn người: [README.md](README.md).

## Đầu vào

- **Nguồn:** bản chép lời ghi âm, ghi chép người đưa, log chat của cuộc họp. Biên bản chỉ chứa điều có trong nguồn.
- **Loại họp** (`type` của template) — quyết định vai chủ trì, cũng là vai ghi biên bản.
- Thiếu điều cần ghi (ai quyết, hạn, ai có mặt, họp có khách không) → gom **mọi** chỗ thiếu thành **một lượt hỏi**; người không biết → ghi `chưa rõ`, không đoán.

## Vai chủ trì = vai ghi

| Loại họp | `type` | `chair` |
|---|---|---|
| Trước ký: gặp khách, demo giải pháp, đàm phán | `presales` | `presales` |
| Khảo sát, làm rõ yêu cầu, chấp nhận AC | `requirement` | `business-analyst` |
| Thiết kế, kỹ thuật, tích hợp | `design` | `solution-architect` |
| Kickoff, sprint, tiến độ, steering, nghiệm thu, bàn giao | `kickoff` · `sprint-planning` · `sprint-review` · `retro` · `progress` · `steering` · `acceptance` · `handover` | `project-manager` |
| Sự cố, postmortem | `incident` | `devsecops` |
| Họp với khách sau go-live | `support` | `support` |

Vùng ghi theo bảng phần cứng trong `AGENT.md` của vai (hook `role-write-guard` chặn ghi ngoài vùng). Vai không có `assets/meeting-note/**` → không tạo file: soạn nội dung, giao vai chủ trì ghi. Cùng luật cho `memory/decision-log.md` và `assets/links/**` ở bước tách — sổ nào ngoài vùng ghi thì liệt kê để vai có quyền ghi. Agent chính (không mang vai) chạy lá này → ghi theo vùng ghi của vai chủ trì; người ngồi máy không giữ vai đó (`memory/profile.user.json → roles`) thì hỏi trước khi ghi.

## Các bước

1. **Khung.** File `assets/meeting-note/YYYY-MM-DD-{type}-{slug}.md`; `id: MTG-{YYYY-MM-DD}-{NN}` — `NN` = số biên bản cùng ngày đã có + 1. Frontmatter đủ trường của template; `status: draft`.
2. **`visibility`.** Có khách dự, hoặc biên bản sẽ gửi khách → `client`; chỉ nội bộ → `internal`. Biên bản `client` **không** chứa ghi chú nội bộ (nhận định về khách, giá, rủi ro nội bộ, việc chỉ đội biết): phần đó ghi biên bản `internal` riêng cùng cuộc họp, trỏ `id` biên bản `client`.
3. **Nội dung.** Đủ 8 mục của template; mục không có nội dung ghi `không có`. Mục 3 theo agenda, mỗi ý kèm dẫn chứng (tài liệu · `LNK-…` · `{MOD}-FR-…`) nếu nguồn có.
4. **Tách** — mỗi loại về một nơi, mỗi dòng trỏ ngược `id` biên bản:

| Loại | Trong biên bản | Về đâu |
|---|---|---|
| Quyết định | Mục 4, cột ID `DEC-{PHASE}-NNN` | `memory/decision-log.md` — một entry theo [schema](../../core/docs/decision-log.md), `Trace:` có `MTG-…` |
| Câu hỏi còn mở | Mục 6 | `memory/open-questions.md` — một dòng, cột Ghi chú `MTG-…` |
| Link khách nhắc tới | Mục 7 | `assets/links/LNK-NNN-slug.md` theo [TPL-link](../../core/templates/TPL-link.md) |
| Việc cần làm | Mục 5, cột Ticket để trống | giao `project-manager` — PM đưa vào kế hoạch / board |
| Tài liệu bị ảnh hưởng | Mục 8 (ID artifact) | báo vai sở hữu artifact — không sửa hộ |

5. **Bàn giao.** Cuối lượt in cho người: đường dẫn biên bản · DEC đã ghi (hoặc danh sách chờ vai có quyền ghi) · câu hỏi đã thêm · LNK mới / đã có · việc giao PM · tài liệu cần báo vai sở hữu.

### Quyết định

- Chỉ điều bên dự **đã chốt** trong họp. Ý kiến, đề xuất, "để xem lại" là câu hỏi mở hoặc việc cần làm — không phải quyết định.
- `{PHASE}` theo bảng ID của [decision-log](../../core/docs/decision-log.md#schema-một-entry) (`DIS` · `REQ` · `ARC` · `PLN` · `DLV` · `CHG`); `NNN` = số lớn nhất đang có trong `memory/decision-log.md` của phase đó + 1.
- `Status: accepted` khi người quyết đã chốt ngay trong họp; `proposed` khi còn chờ người quyết xác nhận.
- Phương án bị loại chỉ ghi khi nguồn có nhắc; không có → `Options:` ghi `nguồn không nêu`.
- Quyết định đổi một DEC cũ → entry mới `superseded-by`, không sửa DEC cũ.

### Câu hỏi còn mở

- Một câu hỏi một dòng, có `Owner` (vai / chức danh bên khách) và hạn nếu nguồn có.
- Câu hỏi đã có trong `memory/open-questions.md` → không thêm dòng trùng; ghi thêm `MTG-…` vào Ghi chú của dòng cũ.

### Link khách

- Trước khi thêm, tìm trong `assets/links/` theo `url`: đã có → dùng `LNK-…` cũ, mục 7 ghi "đã có trong sổ"; chưa có → file mới, `NNN` = số lớn nhất + 1.
- `added_by` = id vai ghi; trường nguồn không nói (`access`, `owner_external`, `provider` …) → vào lượt hỏi chung, không đoán.
- Không mở URL nếu người chưa yêu cầu — link khách thường cần đăng nhập.

### Việc cần làm

- Mỗi việc: nội dung · vai nhận (id vai) · hạn nếu nguồn có. Cột Ticket để trống — PM điền.
- Lá này **không** tạo ticket, không gọi MCP `tasks`, không sửa kế hoạch: PM nhận danh sách và quyết đưa vào kế hoạch hay board.

## Vòng đời

`status: draft → sent → confirmed`. `sent` khi người đã gửi biên bản cho bên dự; `confirmed` khi bên dự xác nhận nội dung. Agent không tự chuyển trạng thái — chỉ chuyển khi người báo đã gửi / đã được xác nhận, kèm ngày. Sửa nội dung sau `sent` → quay về `draft`, nêu rõ chỗ sửa để gửi lại.

## Ranh giới

- **Không ghi tên người thật.** Người của đội dự án: id vai hoặc `open_id` trong `memory/tasks-config/members.json`; người bên khách: chức danh / phòng ban. Nguồn có tên → đổi sang id / chức danh; chưa có id → ghi id vai.
- **Không bịa.** Không thêm ý, số liệu, hạn, người quyết không có trong nguồn; không "làm đẹp" kết luận cuộc họp.
- **Không gửi.** Gửi biên bản cho khách / nhóm chat là việc của người.
- **Không sửa artifact của vai khác** — chỉ liệt kê ở mục 8 và báo vai sở hữu.

## Tự kiểm trước khi báo xong

- Mọi `DEC-…` ở mục 4 có entry trong `memory/decision-log.md` hoặc nằm trong danh sách chờ vai có quyền ghi.
- Mọi câu hỏi ở mục 6 có dòng trong `memory/open-questions.md`; mọi `LNK-…` ở mục 7 có file trong `assets/links/`.
- Biên bản `client` không còn ghi chú nội bộ; không có tên người ngoài id / chức danh.
- Mỗi ý trong biên bản chỉ ra được chỗ tương ứng trong nguồn.

## Liên quan

- Khuôn: [TPL-meeting-note](../../core/templates/TPL-meeting-note.md) · [TPL-link](../../core/templates/TPL-link.md) · schema [decision-log](../../core/docs/decision-log.md)
- PM nhận việc → [minipower-plan-project](../minipower-plan-project/SKILL.md) (kế hoạch) · lá kênh `minipower-tasks-*` (board)
