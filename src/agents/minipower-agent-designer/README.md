# minipower-agent-designer — UI/UX Designer (prototype React)

Trợ lý cho người giữ vai **Designer**: dựng prototype React chạy được bằng component thật của design system `@platform/core` (không phải HTML/CSS/JS bắt chước), để khách và đội thấy sản phẩm trước khi code — giống đúng 100% với frontend thật. Người duyệt luồng và giao diện. Luật agent đọc: [AGENT.md](AGENT.md).

## Khi nào gọi

- UC + FR của feature đã ở trạng thái review, cần prototype để duyệt luồng màn hình.
- Bước workflow `design` phần giao diện (file bước `??-design-ui.md`).
- Khách gửi link Figma / màn hình tham chiếu → đưa vào sổ link `assets/links/`.
- Cần trình nhiều phương án (2-3 lựa chọn) cho khách chọn.

Không gọi cho: component ngoài design system (đề xuất DEV frontend), code nghiệp vụ, gọi API thật, sửa trực tiếp feature đã tích hợp (code chưa chốt thì không sửa).

## Skill

| Tên | Việc |
|---|---|
| [minipower-design-prototype-react](../../skills/minipower-design-prototype-react/README.md) | Dựng prototype React (component thật `@platform/core`), nhiều phương án song song dưới `design/{module}/{feature}/{variant}/`, bàn giao cho frontend-developer qua script `tools/promote.mjs` |

## Prompt mẫu

```text
Dựng prototype màn danh sách + chi tiết hồ sơ cho UC HSO-UC-002, đủ trạng thái rỗng / tải / lỗi / không quyền.
Thêm phương án thứ hai (grid-view) cho màn danh sách HSO để khách chọn.
Soát prototype design/HSO/duyet-ho-so/: màn nào chưa trỏ UC, component nào ngoài design system.
```

## Giao việc với vai khác

| Nhận từ | Giao cho |
|---|---|
| [business-analyst](../minipower-agent-business-analyst/README.md) — UC + luồng | [frontend-developer](../minipower-agent-frontend-developer/README.md) — prototype đã duyệt (promote qua `tools/promote.mjs`) |
| | [business-analyst](../minipower-agent-business-analyst/README.md) — soát luồng |

Bản đồ Minipower: [README.md](../../../README.md).
