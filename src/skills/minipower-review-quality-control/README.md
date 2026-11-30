# minipower-review-quality-control

Review theo vai **QC — Test Automation** ở bước `review` của workflow — soát và góp ý, không sửa file; người duyệt ký kết luận. QC chỉ kiểm thử tự động: không có test tự động là chưa kiểm.

## Workflow

| Workflow | Vai | Soát | Tiêu chí |
|---|---|---|---|
| [own-tc](workflows/own-tc.md) | chủ | test case DOC-16 | `mỗi-ac-có-test-tự-động` · `ca-âm-ca-biên` |
| [own-autotest](workflows/own-autotest.md) | chủ | `autotest/` + job test CI | `test-chạy-trong-ci` · `không-pass-giả` |
| [consume-ac](workflows/consume-ac.md) | tiêu thụ | AC của BA | tự động hoá được (H5) |
| [consume-code](workflows/consume-code.md) | tiêu thụ | code backend / frontend / mobile | testable |

## Khi nào vai chủ, khi nào vai tiêu thụ

- **Vai chủ** — artifact QC viết (test case, code test): chất lượng nội tại. Chạy ở cả Light và Full.
- **Vai tiêu thụ** — artifact vai khác viết mà QC cần để viết test tự động: chỉ hỏi "đủ để làm tiếp chưa". Chỉ chạy ở Full.
- Agent chính chọn mức theo kế hoạch đã duyệt và giao workflow; agent vai không gọi agent khác (ADR-047 QĐ-4 · ADR-043).

**Không dùng cho:** viết test strategy / test case (→ `minipower-test-strategy`) · ID / trace FR-AC (→ `minipower-review-business-analyst`).

## Ví dụ bảng góp ý

| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |
|---|---|---|---|---|---|
| 1 | phải sửa | `docs/hso/duyet-ho-so/tc.md#HSO-TC-004` | `ca-âm-ca-biên` | `HSO-AC-005` chỉ có ca duyệt thành công | thêm ca sai quyền + ca hồ sơ đã khoá |
| 2 | phải sửa | `autotest/api/ho-so.spec.ts#duyet-cap-2` | `không-pass-giả` | `it.skip` còn sót — suite xanh mà không chạy ca này | bỏ `skip`, sửa dữ liệu tiền điều kiện |
| 3 | nên sửa | `frontend/src/features/ho-so/pages/HoSoDetail.tsx#nút-duyệt` | `consume-code` | nút "Duyệt" không có `data-testid` | DEV frontend thêm id ổn định |

**Đề xuất kết luận: chưa đạt** — còn 2 góp ý phải sửa. Người duyệt ký vào `approvals` của bước review, ghi đã xử lý từng góp ý phải sửa thế nào.

## Prompt mẫu

```text
Review docs/hso/duyet-ho-so/tc.md theo minipower-review-quality-control, workflow own-tc — bảng góp ý, không sửa file.
```
