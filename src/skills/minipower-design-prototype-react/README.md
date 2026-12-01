# minipower-design-prototype-react

Dựng prototype React **chạy được**, dùng component thật của `@platform/core` (không phải HTML/CSS/JS bắt chước) — để khách/đội duyệt luồng UI trước khi FR/API đông cứng. Agent đọc [SKILL.md](./SKILL.md).

## Khi nào dùng

| Tình huống | Workflow |
|---|---|
| Dự án chưa có host React trong `design/` | [workflows/scaffold-host.md](./workflows/scaffold-host.md) |
| Dựng 1 màn hình / phương án mới từ UC+FR+AC | [workflows/new-screen.md](./workflows/new-screen.md) |
| Khách đã chốt 1 phương án, bàn giao code | [workflows/promote.md](./workflows/promote.md) |

**Không dùng cho:** sửa trực tiếp feature đã tích hợp thật — code chưa chốt mà sửa thẳng vào `frontend/**`/`modules/*/frontend/**` là vi phạm luật dự án → đó là việc của [minipower-frontend-architecture-react](../minipower-frontend-architecture-react/README.md); dữ liệu giả cho code thật khi backend chưa sẵn sàng (không phải prototype, DOC-12 đã chốt rồi) → [minipower-frontend-api-react](../minipower-frontend-api-react/README.md).

## Cách gọi

```text
@src/skills/minipower-design-prototype-react/workflows/new-screen.md

Dựng màn danh sách + chi tiết hồ sơ cho UC HSO-UC-002, đủ trạng thái rỗng/tải/lỗi/không quyền.
```

Hoặc mô tả việc bằng lời — skill tự kích hoạt qua `description`.

## Quy tắc (tóm tắt)

- Component thật `@platform/core`, không chép CSS — giống 100% frontend thật, không phải "gần giống".
- Không bao giờ ghi ngoài `design/**` — code thật đã tích hợp chỉ đọc tham khảo, không sửa.
- Mỗi phương án một `{variant}/`, nhiều phương án sống song song, không variant nào bị xoá khi bàn giao.
- Không gọi API thật — mock cục bộ, không MSW.

## Liên quan

- Host dùng lại: [minipower-frontend-scaffold-react](../minipower-frontend-scaffold-react/README.md)
- Khuôn feature đích khi bàn giao: [minipower-frontend-architecture-react](../minipower-frontend-architecture-react/README.md)
- Bảng skill: [README agent designer](../../agents/minipower-agent-designer/README.md)
- Quyết định mở loại việc `design`: [ADR-048](../../../issues/archive/ADR-048-2026-12-01-loai-viec-moi-design-prototype-react.md)
