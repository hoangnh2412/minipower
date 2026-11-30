# minipower-agent-designer — UI/UX Designer (prototype HTML/CSS/JS)

Trợ lý cho người giữ vai **Designer**: dựng prototype chạy được bằng HTML / CSS / JS theo design system `@platform/core` có sẵn, để khách và đội thấy sản phẩm trước khi code. Người duyệt luồng và giao diện. Luật agent đọc: [AGENT.md](AGENT.md).

**Agent khung** — chưa có skill chuyên môn; agent vẫn dùng được theo phần lời của `AGENT.md` + skill dùng chung `minipower-router*`.

## Khi nào gọi

- UC + FR của feature đã ở trạng thái review, cần prototype để duyệt luồng màn hình.
- Bước workflow `design` phần giao diện (file bước `??-design-ui.md`).
- Khách gửi link Figma / màn hình tham chiếu → đưa vào sổ link `assets/links/`.

Không gọi cho: component ngoài design system (đề xuất DEV frontend), code nghiệp vụ, gọi API thật.

## Skill

Chưa có skill chuyên môn — chủ repo bổ sung.

## Skill dự kiến — chưa có

| Tên | Việc |
|---|---|
| `minipower-design-prototype` | Prototype HTML / CSS / JS theo design system, đủ trạng thái màn hình |

## Prompt mẫu

```text
Dựng prototype màn danh sách + chi tiết hồ sơ cho UC HSO-UC-002, đủ trạng thái rỗng / tải / lỗi / không quyền.
Soát prototype design/HSO/duyet-ho-so/: màn nào chưa trỏ UC, component nào ngoài design system.
```

## Giao việc với vai khác

| Nhận từ | Giao cho |
|---|---|
| [business-analyst](../minipower-agent-business-analyst/README.md) — UC + luồng | [frontend-developer](../minipower-agent-frontend-developer/README.md) — prototype đã duyệt |
| | [business-analyst](../minipower-agent-business-analyst/README.md) — soát luồng |

Bản đồ Minipower: [README.md](../../../README.md).
