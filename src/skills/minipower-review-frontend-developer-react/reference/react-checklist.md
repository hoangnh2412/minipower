# Checklist React / TypeScript

Chi tiết của hai tiêu chí trong [workflows/own-frontend-code.md](../workflows/own-frontend-code.md): mục *Hooks & effect* và *Bất đồng bộ* thuộc `hooks-effect-async`; các mục còn lại thuộc `checklist-react`. Chỉ ghi góp ý khi diff chạm mục và có đường thực thi cụ thể.

## Hooks & effect

* effect thiếu cleanup (timer, subscription, listener, `AbortController`)
* dependency bị cố ý bỏ / `eslint-disable` exhaustive-deps ⇒ stale closure
* object / hàm inline trong dependency ⇒ chạy lặp (nạp lặp, reset form khi đang gõ)
* việc của event handler bị đặt trong effect (gửi request khi state đổi)
* state suy ra được lại lưu thêm một bản ⇒ lệch nhau

## Bất đồng bộ

* response về không theo thứ tự (gõ tìm, đổi trang nhanh) đè dữ liệu mới — thiếu bộ đếm / abort
* promise trôi (không `await`, không `void`, không `catch`) ⇒ lỗi im lặng
* bấm hai lần ⇒ gửi hai lần (nút không `disabled` khi `isSubmitting` / `loading`)
* `finally` không trả `loading` về false trên mọi nhánh
* fallback mới thêm không có DEC / người OK — default im lặng, `catch` nuốt lỗi, gọi endpoint phụ / cache cũ thay dữ liệu hỏng ([shared-conventions § Viết code](../../../../contracts/shared-conventions.md#viết-code--luật-ứng-xử-của-agent))

## Dữ liệu & hiển thị

* phân trang: `page` vượt `totalPages` sau khi xoá / lọc; đổi lọc không về trang 1
* `DataTable.Sort` / `Filter` trên dữ liệu phân trang server — chỉ xếp trang hiện tại
* unwrap lệch hình response (`items/total` vs `data/totalCount`, envelope `data`)
* enum số vs chuỗi lệch backend (`status: 1` vs `"Active"`) — badge / select hiện sai, không lỗi biên dịch
* ngày không giờ đi qua `Date` + `toISOString()` ⇒ lệch một ngày (+7); `toLocaleString()` không chỉ định locale
* số tiền / thập phân làm tròn ở FE khác BE
* `key` là index trong danh sách thêm / xoá / sắp xếp được
* toast / inline hiện `error.message` thô hoặc câu không có mã — người dùng không báo được lỗi gì, QA không trace về BR / API (`[code] message`)
* FE bọc lại lỗi backend — ghép tiền tố / hậu tố vào câu backend, đổi `status` / `code` / chuỗi lỗi sang câu FE, `isError ? 'Không tải được…'` bỏ qua `error`, hiện `systemMessage`, service / wrapper / `fetch` riêng `throw new Error(text)` làm mất `code` ([convention § 5.1](../../minipower-frontend-convention-react/reference/coding-convention.md#51-lỗi-từ-backend--không-bọc-lại))
* cột tiền / số lượng / % căn trái hoặc thiếu `tabular-nums` — số không thẳng hàng, đọc nhầm hàng nghìn

## Form

* schema lệch ràng buộc backend (`required`, độ dài) ⇒ form qua, API 400
* payload gửi thừa / thiếu trường so với DOC-12 (gửi nguyên form data)
* ô trống gửi `''` thay `null`
* form sửa không `reset` khi dữ liệu về / `defaultValues` không ổn định
* control uncontrolled ↔ controlled (value `undefined` rồi có giá trị)

## Bảo mật

* `dangerouslySetInnerHTML` / chèn HTML từ API, rich text (Quill) không làm sạch
* `href` / `src` từ dữ liệu không chặn `javascript:`
* chuyển hướng theo `returnUrl` trên URL không kiểm nội bộ ⇒ open redirect
* secret / API key thật trong `VITE_*` hoặc commit `.env`
* token lưu `localStorage` mà không có quyết định bảo mật kèm theo; token / PII ra `console.log`
* quyền chỉ chặn ở UI, API tương ứng không chặn (soát cùng backend)
* upload chỉ kiểm định dạng / dung lượng ở client

## Hiệu năng (cần bằng chứng)

* render lại toàn bảng lớn mỗi lần gõ — thiếu `memo` / tách state
* nạp lặp do dependency không ổn định
* import nặng vào route ít dùng — `lazy()` (lưu ý: phần kit là một bundle, `lazy()` không tách được)

## Accessibility

* nút chỉ có icon thiếu `aria-label`; `Label htmlFor` không khớp `id`
* màu là tín hiệu duy nhất (trạng thái chỉ bằng màu)

## Test

Chỉ đề xuất thêm test khi: logic mới · bug fix · edge case quan trọng · regression risk cao.
