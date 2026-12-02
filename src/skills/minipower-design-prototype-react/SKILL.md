---
name: minipower-design-prototype-react
description: Dựng prototype React chạy được cho vai Designer — dùng component thật của @platform/core (PrimeReact), đủ trạng thái màn hình (rỗng/tải/lỗi/không quyền), nhiều phương án song song dưới design/{module}/{feature}/{variant}/, mock data cục bộ, không gọi API thật. Dùng khi vẽ prototype/wireframe, demo luồng UC trước khi code, soát prototype đã có khớp UC chưa, hoặc bàn giao prototype cho frontend-developer.
metadata:
  workflow: github
  version: 0.2.0
---

# Prototype React @platform/core — Orchestrator

Dựng màn hình **giống 100%** frontend thật (cùng component `@platform/core`, không phải CSS bắt chước) để khách/đội duyệt luồng UI **trước khi** FR/API đông cứng — không bao giờ ghi vào code thật đã tích hợp.

Hướng dẫn người: [README.md](README.md).

## Khi nào dùng workflow nào

| Tình huống | Workflow |
|---|---|
| Dự án chưa có host React trong `design/` | [workflows/scaffold-host.md](workflows/scaffold-host.md) — chạy một lần |
| Dựng 1 màn hình / feature / phương án mới | [workflows/new-screen.md](workflows/new-screen.md) |
| Khách đã chốt 1 phương án, bàn giao cho frontend-developer | [workflows/promote.md](workflows/promote.md) |

## Quy tắc cốt lõi

1. **Chỉ ghi trong `design/**`.** Không `Write`/`Edit` bất kỳ file nào ngoài `design/` — không sửa `frontend/**`, `modules/*/frontend/**`, `Sample/**` hay code sản phẩm đã tích hợp. `role-write-guard` canh cứng bằng máy.
2. **Đọc tham khảo bất kỳ folder nào, nhưng chỉ đọc.** Được phép `Read` code frontend thật (`frontend/**`, `modules/*/frontend/**`, `Sample/**`, `frameworks/frontend/**`) để hiểu cấu trúc, component đang dùng, pattern hiện tại — rồi dựng prototype tương ứng **trong** `design/`. Trường hợp hay dùng: tạo prototype ban đầu từ source code đã có, hoặc sửa prototype khi feature đã tích hợp.
3. **Chỉ ReactJS theo kit `@platform/core`. CẤM HTML thuần.** Mọi màn hình phải là component React (`.tsx`), import component thật từ `@platform/core` / `primereact` — giống cách frontend thật làm. Không viết HTML thuần (`.html`), không viết CSS thuần rồi đặt tên `.tsx`, không tự bắt chước class PrimeReact bằng Tailwind/CSS tay. Nếu `@platform/core` chưa có component cần → dừng, đề xuất `frontend-developer`, không tự viết bản thay thế.
4. **Dữ liệu 100% mock, lưu tại localStorage.** Mọi dữ liệu trong prototype là giả, nằm trong `mock.ts` (fixture TS cạnh màn hình) và/hoặc `localStorage` của trình duyệt. Chuyển trạng thái (rỗng/tải/lỗi/không quyền) qua state React + localStorage — không cần server, không cần MSW.
5. **Cấm mọi kết nối ra ngoài.** Không gọi API (`axios`, `fetch`, `call*`, `XMLHttpRequest`), không kết nối database, không dùng WebSocket/SignalR, không gọi MCP, không import module backend, không đọc file từ server — **không có ngoại lệ**. Prototype phải chạy hoàn toàn offline sau khi `npm run dev` khởi động xong.
6. **Mỗi phương án một `{variant}/`** — nhiều phương án sống song song dưới `design/{module}/{feature}/`, không ghi đè lẫn nhau. Variant không tự xoá, kể cả sau khi khách đã chốt một phương án khác.
7. **Mỗi màn hình trỏ đúng UC/FR** nó phục vụ (đọc `docs/{module}/{feature}/{uc,fr,ac}.md`), đủ trạng thái rỗng/tải/lỗi/không quyền — thiếu UC/FR thì dừng, hỏi `business-analyst`, không tự suy.

## Cấu trúc

```text
design/
├── package.json · vite.config.ts · index.html      # host — scaffold-host.md, một lần / dự án
└── src/
    ├── main.tsx · App.tsx                            # PrimeReactProvider + route /{module}/{feature}/{variant}
    └── {module}/
        └── {feature}/
            └── {variant}/
                ├── Screen.tsx                         # component dùng @platform/core thật
                └── mock.ts                            # dữ liệu giả cục bộ, đủ trạng thái
```

## Templates

| Template | Đích |
|---|---|
| [templates/screen/Screen.tsx](templates/screen/Screen.tsx) | `design/src/{module}/{feature}/{variant}/Screen.tsx` |
| [templates/screen/mock.ts](templates/screen/mock.ts) | `design/src/{module}/{feature}/{variant}/mock.ts` |

Host (`package.json`/`vite.config.ts`/`index.html`/`src/main.tsx`/`src/App.tsx`/`src/index.css`) **mượn nguyên bản** từ [minipower-frontend-scaffold-react/templates](../minipower-frontend-scaffold-react/templates/) — xem [workflows/scaffold-host.md](workflows/scaffold-host.md), không chép lại ở đây để tránh hai nguồn trôi lệch nhau.

## Tools

| Script | Việc |
|---|---|
| [tools/promote.mjs](tools/promote.mjs) | Copy một variant đã chốt sang vị trí feature thật — không xoá nguồn. Xem [workflows/promote.md](workflows/promote.md) |

## Output bắt buộc

- `npm run dev` trong `design/` mở `/{module}/{feature}/{variant}`: màn hình render bằng component React `@platform/core` thật (không có file `.html` nào trong `design/src/`), chuyển được qua đủ trạng thái đã viết, không lỗi console
- Prototype chạy **hoàn toàn offline** — tắt mạng sau khi `npm run dev` khởi động xong, mọi màn hình vẫn hoạt động
- Mỗi `{variant}/Screen.tsx` có comment đầu file trỏ đúng UC/FR nó phục vụ
- Không file nào trong `design/` chứa `import axios` / `import fetch` / `call*` / `new WebSocket` / `new XMLHttpRequest` / bất kỳ lời gọi nào ra ngoài
- Không `Write`/`Edit` nào của skill này chạm tới path ngoài `design/**`

## Liên quan

- Host dùng lại: [minipower-frontend-scaffold-react](../minipower-frontend-scaffold-react/README.md)
- Khuôn feature đích khi promote: [minipower-frontend-architecture-react](../minipower-frontend-architecture-react/README.md)
- Component/pattern tham khảo khi dựng màn hình: [minipower-frontend-crud-react](../minipower-frontend-crud-react/README.md) · [minipower-frontend-form-react](../minipower-frontend-form-react/README.md) · [minipower-frontend-navigation-react](../minipower-frontend-navigation-react/README.md)
- Nối API thật lúc promote: [minipower-frontend-api-react](../minipower-frontend-api-react/README.md)
- Quyết định mở loại việc `design`: [ADR-048](../../../issues/archive/ADR-048-2026-12-01-loai-viec-moi-design-prototype-react.md)
