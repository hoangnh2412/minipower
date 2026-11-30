# minipower-review-solution-architect

Review theo vai **Solution Architect** (gồm thiết kế dữ liệu) ở bước `review` của workflow — soát và góp ý, không sửa file; người duyệt ký kết luận.

## Workflow

| Workflow | Vai | Soát | Tiêu chí |
|---|---|---|---|
| [own-sad](workflows/own-sad.md) | chủ | SAD — view, component | `view-4+1-nhất-quán` · `component-trace-fr` |
| [own-adr](workflows/own-adr.md) | chủ | ADR | `adr-đủ-header` |
| [own-erd](workflows/own-erd.md) | chủ | ERD DOC-11 | `erd-theo-khung` |
| [own-api](workflows/own-api.md) | chủ | hợp đồng API DOC-12 | `api-contract-theo-khung` |
| [own-db-strategy](workflows/own-db-strategy.md) | chủ | `docs/_shared/db/` | `index-partition-có-lý-do` · `retention-trỏ-nfr` |
| [consume-fr-nfr](workflows/consume-fr-nfr.md) | tiêu thụ | FR + NFR feature của BA | khả thi (H2) |
| [consume-code](workflows/consume-code.md) | tiêu thụ | code backend / frontend / mobile / data | lệch kiến trúc |
| [consume-ef-migration](workflows/consume-ef-migration.md) | tiêu thụ | migration EF | khớp ERD + chiến lược index |
| [consume-ops-db](workflows/consume-ops-db.md) | tiêu thụ | `ops/db/` của DevSecOps | khớp chiến lược |

## Khi nào vai chủ, khi nào vai tiêu thụ

- **Vai chủ** — artifact SA viết (SAD, ADR, ERD, API, chiến lược dữ liệu): chất lượng nội tại. Chạy ở cả Light và Full.
- **Vai tiêu thụ** — artifact vai khác viết mà SA dùng hoặc phải giữ đúng kiến trúc: chỉ hỏi "đủ để làm tiếp chưa" / "có lệch không". Chỉ chạy ở Full.
- Agent chính chọn mức theo kế hoạch đã duyệt và giao workflow; agent vai không gọi agent khác (ADR-047 QĐ-4 · ADR-043).

**Không dùng cho:** bảo mật thiết kế (→ `minipower-review-devsecops`) · layer C# / ArchUnit (→ `minipower-review-backend-developer-dotnet`) · ID / trace FR-AC (→ `minipower-review-business-analyst`).

## Ví dụ bảng góp ý

| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |
|---|---|---|---|---|---|
| 1 | phải sửa | `docs/hso/duyet-ho-so/sad.md#ERD-ho_so` | `erd-theo-khung` | bảng thiếu `created_by` | thêm bộ audit tối thiểu theo DOC-11 |
| 2 | nên sửa | `docs/_shared/db/physical-design.md#ho_so` | `index-partition-có-lý-do` | index `(trang_thai, created_at)` không nêu truy vấn nóng nó phục vụ | trỏ truy vấn trong `query-tuning.md` |
| 3 | phải sửa | `backend/src/Hso.Infrastructure/Migrations/20261201_AddHoSo.cs#Up` | `consume-ef-migration` | cột `ma_ho_so` `nvarchar(max)`, ERD ghi `varchar(20)` | DEV sửa migration theo ERD |

**Đề xuất kết luận: chưa đạt** — còn 2 góp ý phải sửa. Người duyệt ký vào `approvals` của bước review, ghi đã xử lý từng góp ý phải sửa thế nào.

## Prompt mẫu

```text
Review ERD docs/catalog/product/sad.md theo minipower-review-solution-architect, workflow own-erd — bảng góp ý theo {DOC}#{section}, không sửa file.
```
