# Luật kit `@platform/core` (khi PR chạm feature / host)

Chi tiết của tiêu chí `luật-kit-platform-core` ([workflows/own-frontend-code.md](../workflows/own-frontend-code.md)) — dùng kit **đúng cách**. Tự viết thứ kit đã có, hoặc sửa source kit thay vì mở rộng, thuộc tiêu chí `dùng-platform-trước` ở cùng workflow.

HTTP & lỗi:

* `axios.create` / `fetch` trong feature thay vì `platformHttp` (lint R2 bắt `import axios` — soát `fetch`)
* `configurePlatformHttp` gọi nhiều chỗ hoặc sau render
* catch đọc `error.response.status` — interceptor của kit đã thay bằng body ⇒ luôn `undefined`
* Bearer gắn `platformHttp` mà quên `accountHttp` (account dùng instance riêng)

Mock (nhánh tạm):

* mock dựng khi DOC-12 chưa có contract — UI viết trên đoán; không có dòng nợ đi kèm
* mock trả hình khác DOC-12 (mảng trần thay `{ items, total }`) ⇒ đổi sang API là vỡ
* `mock*` / `FAKE_*` export qua barrel feature; `eslint-disable` / tắt M1 để CI xanh
* mock được dùng làm prototype cho khách duyệt — prototype là DOC-19 của analyst

Thao tác ghi:

* gọi `call*` trực tiếp thay vì qua `handleAction` ⇒ host không thay được API, mất vòng `before/success/error/complete`
* toast thành công khi `outcome.status === 'cancelled'`
* `catch` nuốt lỗi (không `notify.error(getErrorMessage(…))`)

Page & hợp đồng:

* đổi tên / bỏ prop, đổi hình `ctx` của `content`, đổi payload `callback` của page đã export ⇒ breaking cho host
* `withShell={false}` trên form mà host không tự bọc `<form onSubmit={ctx.submit}>`
* `onQueryChange` / `defaultValues` truyền hàm / object inline

Điều hướng & quyền:

* feature dùng `useNavigate` / `useParams` (lint R1) hoặc gõ path tay thay `*_ROUTES`
* thêm feature có `configure*Navigate` mà thiếu dòng trong `NavigateBridge`
* mục menu không có `<Route>` tương ứng; còn để `DEFAULT_ADMIN_MAIN_NAV` của kit
* khoá quyền FE tự đặt, không khớp backend

UI:

* API PrimeReact v10 (`<Column>`, `visible`/`onHide`, `value=` cho DataTable) — v11 là compound, không chạy
* thêm `@import "tailwindcss"` đầy đủ / sai thứ tự layer ⇒ Aura bị đè hoặc đè ngược
* text hard-code trong JSX thay vì `get{Feature}Messages`

Dependency:

* nâng TypeScript 7 (gãy `typescript-eslint`); thêm bản React / PrimeReact thứ hai; bật preset `recommended-latest` của react-hooks (đánh đỏ mẫu nạp dữ liệu của kit)
