# Workflow: Dựng 1 màn hình / phương án mới

Áp dụng khi đã có host (`scaffold-host.md` xong) và cần thêm một màn hình, hoặc một phương án mới cho màn hình đã có.

## Checklist

```text
- [ ] 1. Đọc docs/{module}/{feature}/{uc,fr,ac}.md — chưa đủ UC/FR thì dừng, hỏi BA
- [ ] 2. Đặt {variant} — "default" nếu chỉ 1 phương án, slug mô tả (option-a, grid-view…) nếu nhiều
- [ ] 3. Copy templates/screen/ vào design/src/{module}/{feature}/{variant}/
- [ ] 4. Viết Screen.tsx dùng component @platform/core thật + mock.ts đủ trạng thái
- [ ] 5. Validate
```

## Bước 1 — Input tối thiểu

| Thiếu | Dừng, hỏi |
|---|---|
| Không có `uc.md` | `business-analyst` |
| FR chưa ở trạng thái review | `business-analyst` |

Không tự suy UC/FR từ mô tả miệng — thiếu thì dừng (premise gate, [AGENTS.md](../../../../AGENTS.md)).

## Bước 2 — Đặt `{variant}`

- Chỉ một cách làm hợp lý → `default`.
- BA cần trình nhiều phương án cho khách chọn → mỗi phương án một slug riêng (`option-a`, `option-b`, `grid-view`, `list-view`…), cùng sống dưới `design/{module}/{feature}/`. Không ghi đè variant đã có khi ý là thêm phương án mới để so sánh.

## Bước 4 — Đủ trạng thái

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
| Tự viết lại markup PrimeReact thay vì import component thật | Lệch bản chất "giống 100%" — xem ADR-048 §2 P1 |
| Gọi `axios`/`fetch` thật trong `mock.ts` | Phá luật "không gọi API thật" |
| Ghi đè `{variant}` đã có thay vì tạo variant mới khi khách muốn xem song song | Mất phương án cũ, không so sánh được |
