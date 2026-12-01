# Workflow: Dựng host (một lần / dự án)

Áp dụng khi dự án **chưa có** `design/package.json` — chạy đúng một lần cho cả dự án, không lặp lại cho mỗi feature.

## Checklist

```text
- [ ] 1. Xác nhận chưa có host (design/package.json không tồn tại)
- [ ] 2. Copy template host từ minipower-frontend-scaffold-react
- [ ] 3. Link @platform/core qua file: (giống cách app frontend thật của dự án làm)
- [ ] 4. Đổi route: /{module}/{feature}/{variant} thay route nghiệp vụ thật
- [ ] 5. Validate: npm run dev mở trang chủ, không lỗi console
```

## Bước 2 — Copy template host

Dùng nguyên [minipower-frontend-scaffold-react/templates](../../minipower-frontend-scaffold-react/templates/) (`package.json` · `vite.config.ts` · `index.html` · `src/main.tsx` · `src/App.tsx` · `src/index.css`) — thay các chỗ sau, **không chép khung Vite/React/kit lại từ đầu**:

| Chỗ đổi | Giá trị |
|---|---|
| `{app}` | `design` |
| `{kitSpec}` | đường dẫn `file:` tới kit UI của dự án (giống cách app frontend thật link) |
| `App.tsx` | Bỏ layout + route nghiệp vụ mặc định của template gốc; route duy nhất `/:module/:feature/:variant` lazy-load `src/{module}/{feature}/{variant}/Screen.tsx` |

## Bước 5 — Validate

- `npm run dev` trong `design/` mở `/` không lỗi console (trang chủ liệt kê module/feature/variant có sẵn, hoặc trang trống "chưa có màn hình nào")
- `@platform/core` import được (`PrimeReactProvider` bọc App, theme/style CSS nạp đúng thứ tự) — xem [minipower-frontend-scaffold-react § Quy tắc cốt lõi](../../minipower-frontend-scaffold-react/SKILL.md#quy-tắc-cốt-lõi)

## Anti-patterns

| ❌ | Vì sao |
|---|---|
| Chép lại toàn bộ Vite/React boilerplate thay vì dùng template `minipower-frontend-scaffold-react` | Hai nguồn host trôi lệch nhau theo thời gian |
| Dựng host bên trong code frontend thật (`Sample/`, `modules/*/frontend/`…) | Đụng code đã tích hợp — vi phạm QĐ-4 (ADR-048) |
