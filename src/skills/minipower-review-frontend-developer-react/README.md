# minipower-review-frontend-developer-react

Review theo vai **Frontend Developer (React / `@platform/core`)** — ở bước `review` của workflow, hoặc soát diff trước khi mở PR / MR. Soát và góp ý, không sửa code; người duyệt ký kết luận. Ưu tiên rủi ro production, không nitpick style.

## Workflow

| Workflow | Vai | Soát | Tiêu chí |
|---|---|---|---|
| [own-frontend-code](workflows/own-frontend-code.md) | chủ | diff `frontend/` | `hooks-effect-async` · `checklist-react` · `luật-kit-platform-core` · `dùng-platform-trước` |
| [consume-design](workflows/consume-design.md) | tiêu thụ | prototype `design/` của Designer | hiện thực được bằng kit |
| [consume-api](workflows/consume-api.md) | tiêu thụ | API contract của SA | đủ cho UI (H4) |

Checklist dài nằm ở [reference/react-checklist.md](reference/react-checklist.md) (hooks, bất đồng bộ, dữ liệu, form, bảo mật, hiệu năng, accessibility) và [reference/kit-checklist.md](reference/kit-checklist.md) (luật kit `@platform/core`).

## Khi nào vai chủ, khi nào vai tiêu thụ

- **Vai chủ** — code frontend DEV viết: chất lượng nội tại. Chạy ở cả Light và Full; cũng là cách dùng trước PR / MR.
- **Vai tiêu thụ** — prototype và API vai khác viết mà frontend cần để hiện thực: chỉ hỏi "đủ để làm tiếp chưa". Chỉ chạy ở Full.
- Agent chính chọn mức theo kế hoạch đã duyệt và giao workflow; agent vai không gọi agent khác (ADR-047 QĐ-4 · ADR-043).

**Không dùng cho:** format, đặt tên, import sai chiều — `tsc` + ESLint gác ([convention](../minipower-frontend-convention-react/README.md) · [architecture](../minipower-frontend-architecture-react/README.md)) · review code C# (→ [backend review](../minipower-review-backend-developer-dotnet/README.md)) · soạn commit / MR message (→ [minipower-vcs-gitlab](../minipower-vcs-gitlab/README.md)).

## Chuẩn bị

| Việc | Lý do |
|---|---|
| Commit hoặc stage thay đổi | Agent lấy diff từ git |
| Biết base branch | Mặc định `<base>...HEAD` |
| `npm run typecheck` + `npm run lint` đã xanh | Review không lặp việc của máy |

## Ví dụ bảng góp ý

| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |
|---|---|---|---|---|---|
| 1 | phải sửa | `frontend/src/features/ho-so/pages/HoSoList/HoSoListPage.tsx#useEffect` | `hooks-effect-async` | gõ tìm nhanh: response cũ về sau đè kết quả mới | dùng `AbortController` / bộ đếm request |
| 2 | nên sửa | `frontend/src/features/ho-so/components/XoaHoSoDialog.tsx` | `dùng-platform-trước` | tự viết dialog xác nhận trong khi kit có `ConfirmDialog` | dùng `ConfirmDialog` của kit |
| 3 | phải sửa | `docs/_shared/api/02-ho-so.md#GET-/ho-so` | `consume-api` | danh sách không có phân trang server — UI phải tải hết | SA thêm `page` / `pageSize`, response `{ items, total }` |

**Đề xuất kết luận: chưa đạt** — còn 2 góp ý phải sửa. Người duyệt ký vào `approvals` của bước review, ghi đã xử lý từng góp ý phải sửa thế nào.

## Prompt mẫu

```text
Review code trước PR theo minipower-review-frontend-developer-react, workflow own-frontend-code. Base branch: develop
```

```text
Review các file sau theo minipower-review-frontend-developer-react, workflow own-frontend-code:
- src/features/employee/pages/EmployeeList/EmployeeListPage.tsx
- src/features/employee/services/employee.ts
```

## Liên quan

- [minipower-frontend-convention-react](../minipower-frontend-convention-react/README.md) — lớp máy gác style
- [minipower-frontend-customization-react](../minipower-frontend-customization-react/README.md) — hợp đồng page của kit
- Bản đồ vai: [frontend-developer](../../agents/minipower-agent-frontend-developer/README.md)
