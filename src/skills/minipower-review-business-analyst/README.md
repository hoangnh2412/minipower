# minipower-review-business-analyst

Review theo vai **Business Analyst** ở bước `review` của workflow — soát và góp ý, không sửa file; người duyệt ký kết luận.

## Workflow

| Workflow | Vai | Soát | Tiêu chí |
|---|---|---|---|
| [own-discovery](workflows/own-discovery.md) | chủ | vision · stakeholder · BRD (DOC-01/02/03) | `nguồn-có-thật` · `scope-không-nhảy-giải-pháp` |
| [own-requirements](workflows/own-requirements.md) | chủ | BR · UC · FR · AC · NFR theo feature | `id-đúng-hệ` · `trace-uc-fr-ac` · `ac-đo-được` · `priority-đủ` |
| [consume-tc](workflows/consume-tc.md) | tiêu thụ | `tc.md` của QC | đúng nghiệp vụ |
| [consume-design](workflows/consume-design.md) | tiêu thụ | prototype `design/` | đúng luồng UC |
| [consume-nfr-shared](workflows/consume-nfr-shared.md) | tiêu thụ | NFR xuyên hệ thống của SA | đủ cho nghiệp vụ |

## Khi nào vai chủ, khi nào vai tiêu thụ

- **Vai chủ** — artifact BA viết (gói khảo sát, SRS theo feature): chất lượng nội tại. Chạy ở cả Light và Full.
- **Vai tiêu thụ** — artifact vai khác viết mà BA dùng để làm tiếp: chỉ hỏi "đủ để làm tiếp chưa". Chỉ chạy ở Full.
- Agent chính chọn mức theo kế hoạch đã duyệt và giao workflow; agent vai không gọi agent khác (ADR-047 QĐ-4 · ADR-043).

**Không dùng cho:** kiến trúc / ERD / API (→ `minipower-review-solution-architect`) · test tự động (→ `minipower-review-quality-control`) · viết hay sửa FR (→ `minipower-analyze-srs`).

## Ví dụ bảng góp ý

| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |
|---|---|---|---|---|---|
| 1 | phải sửa | `docs/hso/duyet-ho-so/ac.md#HSO-AC-011` | `ac-đo-được` | Then "duyệt nhanh" không có ngưỡng | ghi "≤ 2 giây cho 95% yêu cầu" |
| 2 | nên sửa | `design/duyet-ho-so.md#màn-duyệt` | `consume-design` | nhãn "Mã KH" — nghiệp vụ gọi "Mã hồ sơ" | Designer đổi nhãn theo thuật ngữ trong `fr.md` |
| 3 | phải sửa | `docs/hso/duyet-ho-so/tc.md#HSO-TC-004` | `consume-tc` | kỳ vọng thiếu trạng thái "chờ duyệt cấp 2" theo `HSO-BR-002` | QC thêm bước kiểm trạng thái |

**Đề xuất kết luận: chưa đạt** — còn 2 góp ý phải sửa. Người duyệt ký vào `approvals` của bước review, ghi đã xử lý từng góp ý phải sửa thế nào.

## Prompt mẫu

```text
Review docs/hso/duyet-ho-so/ theo minipower-review-business-analyst, workflow own-requirements — bảng góp ý, không sửa file.
```
