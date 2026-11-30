# own-deploy — hướng dẫn triển khai và runbook

Vai chủ `devsecops` · artifact: `docs/_shared/deploy/**` (DOC-17) · `docs/_shared/runbook/**`.

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `rollback-có-kịch-bản` | DOC-17 § 8 có bước rollback cụ thể, điều kiện kích hoạt (go / no-go), thời gian ước tính, vai làm; rollback dữ liệu khi có migration nêu rõ; dry-run trước cutover; runbook sự cố thường gặp có bước lùi | đọc DOC-17 § 5 · § 7 · § 8 · dry-run trên staging | phải sửa |

Góp ý điển hình: § 8 chỉ ghi "rollback về bản trước" · không có tiêu chí no-go · migration không lùi được mà không nêu restore.
