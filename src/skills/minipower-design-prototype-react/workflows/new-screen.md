# Workflow: Dựng 1 màn hình / phương án mới

Áp dụng khi đã có host (`scaffold-host.md` xong) và cần thêm một màn hình, hoặc một phương án mới cho màn hình đã có.

## Checklist

```text
- [ ] 1. Đọc docs/{module}/{feature}/{uc,fr,ac}.md — chưa đủ UC/FR thì dừng, hỏi BA
- [ ] 1b. (Tuỳ chọn) Đọc tham khảo source code frontend thật — chỉ Read, không sửa
- [ ] 2. Đặt {variant} — "default" nếu chỉ 1 phương án, slug mô tả (option-a, grid-view…) nếu nhiều
- [ ] 3. Copy templates/screen/ vào design/src/{module}/{feature}/{variant}/
- [ ] 4. Viết Screen.tsx (React .tsx, CẤM HTML thuần) dùng component @platform/core thật + mock.ts đủ trạng thái + localStorage
- [ ] 5. Validate
```

## Bước 1 — Input tối thiểu

| Thiếu | Dừng, hỏi |
|---|---|
| Không có `uc.md` | `business-analyst` |
| FR chưa ở trạng thái review | `business-analyst` |

Không tự suy UC/FR từ mô tả miệng — thiếu thì dừng (premise gate, [AGENTS.md](../../../../AGENTS.md)).

## Bước 1b — Đọc tham khảo source code (tuỳ chọn)

Khi tạo prototype cho feature **đã có code frontend thật** (sửa tính năng, thiết kế lại): `Read` code trong `frontend/**`, `modules/*/frontend/**`, `Sample/**`, `frameworks/frontend/**` để hiểu cấu trúc, component đang dùng, pattern hiện tại. Rồi dựng prototype tương ứng **trong** `design/` — không sửa gì ở nguồn.

## Bước 2 — Đặt `{variant}`

- Chỉ một cách làm hợp lý → `default`.
- BA cần trình nhiều phương án cho khách chọn → mỗi phương án một slug riêng (`option-a`, `option-b`, `grid-view`, `list-view`…), cùng sống dưới `design/{module}/{feature}/`. Không ghi đè variant đã có khi ý là thêm phương án mới để so sánh.

## Bước 4 — React component + mock data + localStorage

**Chỉ `.tsx` (React).** Không tạo file `.html` trong `design/src/`. Import component từ `@platform/core` / `primereact` — không tự viết HTML thuần, không bắt chước class PrimeReact.

**Dữ liệu:** `mock.ts` export fixture tĩnh cho từng trạng thái. Screen dùng `localStorage` để lưu trạng thái hiện tại (tab đang chọn, form đang điền, danh sách đã thêm/sửa/xoá) — khi reload trang, prototype giữ nguyên nơi người dùng đang ở. Không gọi API, không kết nối DB, không WebSocket — xem §Quy tắc cốt lõi #5.

Mỗi `Screen.tsx` nhận prop/param trạng thái. Danh sách đầy đủ, nhưng thiếu trường hợp nào thì bỏ qua có chủ đích (không bắt buộc màn hình nào cũng cần cả 4 — ví dụ màn hình không có khái niệm "không quyền" thì bỏ `forbidden`):

| Trạng thái | `mock.ts` export |
|---|---|
| Có dữ liệu | `DEFAULT` |
| Rỗng | `EMPTY` |
| Đang tải | `LOADING` |
| Lỗi | `ERROR` |
| Không có quyền | `FORBIDDEN` |

## Bước 5 — Validate

- `npm run dev` mở `/{module}/{feature}/{variant}` — chuyển được qua các trạng thái đã viết, không lỗi console
- Comment đầu `Screen.tsx` ghi đúng ID UC/FR

## Anti-patterns

| ❌ | Vì sao |
|---|---|
| Viết file `.html` thay vì `.tsx` | Prototype phải là React component — HTML thuần không dùng được component `@platform/core` thật |
| Tự viết lại markup PrimeReact bằng HTML/CSS/Tailwind thay vì import component thật | Lệch bản chất "giống 100%" — xem ADR-048 §2 P1 |
| Gọi `axios`/`fetch`/`WebSocket`/bất kỳ kết nối ngoài nào trong code prototype | Phá luật "cấm mọi kết nối ra ngoài" — prototype phải chạy offline |
| Ghi đè `{variant}` đã có thay vì tạo variant mới khi khách muốn xem song song | Mất phương án cũ, không so sánh được |
| `Write`/`Edit` file ngoài `design/` | `role-write-guard` chặn cứng, nhưng ghi lại vì agent cần biết lý do (đọc tham khảo OK, ghi thì không) |
