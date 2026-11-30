# minipower-review-backend-developer-dotnet

Review theo vai **Backend Developer (.NET / Jarvis)** — ở bước `review` của workflow, hoặc soát diff trước khi mở PR. Soát và góp ý, không sửa code; người duyệt ký kết luận. Ưu tiên rủi ro production, không nitpick style.

## Workflow

| Workflow | Vai | Soát | Tiêu chí |
|---|---|---|---|
| [own-backend-code](workflows/own-backend-code.md) | chủ | diff `backend/` | `rủi-ro-production` · `checklist-dotnet` · `đúng-layer` · `dùng-platform-trước` |
| [consume-sad](workflows/consume-sad.md) | tiêu thụ | SAD + ERD + API slice của SA | code được không (H4) |
| [consume-tc](workflows/consume-tc.md) | tiêu thụ | `tc.md` của QC | test chạy được trên API |

Checklist dài nằm ở [reference/dotnet-checklist.md](reference/dotnet-checklist.md) (C# / .NET, validation, security, test) và [reference/jarvis-checklist.md](reference/jarvis-checklist.md) (DI, multitenancy, OTEL, auth, cache, pipeline Host).

## Khi nào vai chủ, khi nào vai tiêu thụ

- **Vai chủ** — code backend DEV viết: chất lượng nội tại. Chạy ở cả Light và Full; cũng là cách dùng trước PR.
- **Vai tiêu thụ** — tài liệu vai khác viết mà backend cần để code / chạy test: chỉ hỏi "đủ để làm tiếp chưa". Chỉ chạy ở Full.
- Agent chính chọn mức theo kế hoạch đã duyệt và giao workflow; agent vai không gọi agent khác (ADR-047 QĐ-4 · ADR-043).

**Không dùng cho:** format code, naming cosmetic — analyzer + `dotnet format` gác ([convention](../minipower-backend-convention-dotnet/README.md)) · refactor lớn không liên quan PR · review code React (→ [frontend review](../minipower-review-frontend-developer-react/README.md)) · soạn commit / MR message (→ [minipower-vcs-gitlab](../minipower-vcs-gitlab/README.md)).

## Chuẩn bị trước khi review

| Việc nên làm | Lý do |
|---|---|
| Commit hoặc stage thay đổi cần review | Agent lấy diff từ git |
| Biết branch gốc (`main`, `develop`, …) | Mặc định diff là `<base>...HEAD` |
| `dotnet build` + test đã xanh | Review không lặp việc của máy |

Chưa có git hoặc chưa commit: nêu rõ file / path — agent review theo file chỉ định.

## Ví dụ bảng góp ý

| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |
|---|---|---|---|---|---|
| 1 | phải sửa | `backend/src/Hso.Application/HoSo/DuyetHoSoHandler.cs#Handle` | `rủi-ro-production` | hai request duyệt cùng lúc đều qua kiểm trạng thái → duyệt hai lần | thêm concurrency token `RowVersion`, bắt `DbUpdateConcurrencyException` |
| 2 | nên sửa | `backend/src/Hso.Api/Controllers/HoSoController.cs#Get` | `checklist-dotnet` | controller tự `return NotFound()` thay vì Application ném `BusinessException` có mã | chuyển guard xuống handler |
| 3 | nên sửa | `docs/hso/duyet-ho-so/sad.md#ERD-ho_so` | `consume-sad` | cột `so_tien` không ghi độ chính xác — EF model phải đoán `decimal(18,2)` | SA ghi rõ precision / scale |

**Đề xuất kết luận: chưa đạt** — còn 1 góp ý phải sửa. Người duyệt ký vào `approvals` của bước review, ghi đã xử lý từng góp ý phải sửa thế nào.

## Prompt mẫu

```text
Review thay đổi so với develop theo minipower-review-backend-developer-dotnet, workflow own-backend-code — bảng góp ý, không sửa code.
```

```text
Review các file sau theo minipower-review-backend-developer-dotnet, workflow own-backend-code:
- src/App.Api/Controllers/OrdersController.cs
- src/App.Infrastructure/Repositories/OrderRepository.cs
```

## Tài liệu liên quan

| File | Nội dung |
|------|----------|
| [SKILL.md](SKILL.md) | Vai, workflow, ranh giới, khuôn output |
| [minipower-backend-scaffold-dotnet/templates/SKILLS.md](../minipower-backend-scaffold-dotnet/templates/SKILLS.md) | Bản đồ skill `*-dotnet` |
| [minipower-backend-entityframework-dotnet](../minipower-backend-entityframework-dotnet/README.md) · [minipower-backend-caching-dotnet](../minipower-backend-caching-dotnet/README.md) · [minipower-backend-observability-dotnet](../minipower-backend-observability-dotnet/README.md#telemetry) | Chi tiết khi review chạm EF / cache / OTEL |
