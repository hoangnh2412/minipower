# minipower-review-devsecops

Review theo vai **DevSecOps** (gồm DevOps, Security, SRE, thực thi CSDL) ở bước `review` của workflow — soát và góp ý, không sửa file; người duyệt ký kết luận.

## Workflow

| Workflow | Vai | Soát | Tiêu chí |
|---|---|---|---|
| [own-security-design](workflows/own-security-design.md) | chủ của tiêu chí | SAD / ERD / API do SA viết | `bảo-mật-thiết-kế` |
| [own-pipeline](workflows/own-pipeline.md) | chủ | `.gitlab-ci.yml` · `ops/ci` · `ops/env` | `pipeline-có-cổng-test` · `secret-không-trong-repo` · `migration-chạy-production-an-toàn` |
| [own-monitoring](workflows/own-monitoring.md) | chủ | `ops/monitoring` | `giám-sát-có-cảnh-báo` |
| [own-deploy](workflows/own-deploy.md) | chủ | DOC-17 · runbook | `rollback-có-kịch-bản` |
| [own-ops-db](workflows/own-ops-db.md) | chủ | `ops/db` · `ops/backup` | `script-db-có-rollback` · `restore-đã-kiểm` |
| [consume-sad-nfr](workflows/consume-sad-nfr.md) | tiêu thụ | SAD + NFR xuyên hệ thống | triển khai + vận hành được |
| [consume-db](workflows/consume-db.md) | tiêu thụ | chiến lược dữ liệu của SA | thực thi được |
| [consume-ef-migration](workflows/consume-ef-migration.md) | tiêu thụ | migration EF của DEV | chạy production an toàn: khoá, downtime |
| [consume-code](workflows/consume-code.md) | tiêu thụ | code backend / frontend / mobile | cấu hình, secret, log |

## Khi nào vai chủ, khi nào vai tiêu thụ

- **Vai chủ** — artifact DevSecOps viết (pipeline, giám sát, hướng dẫn triển khai, `ops/db`), cộng tiêu chí bảo mật thiết kế mà DevSecOps giữ dù SA viết tài liệu. Chạy ở cả Light và Full.
- **Vai tiêu thụ** — artifact vai khác viết mà DevSecOps phải triển khai / vận hành: chỉ hỏi "đủ để làm tiếp chưa". Chỉ chạy ở Full.
- Agent chính chọn mức theo kế hoạch đã duyệt và giao workflow; agent vai không gọi agent khác (ADR-047 QĐ-4 · ADR-043).

**Không dùng cho:** view / ADR / ERD / API theo khung (→ `minipower-review-solution-architect`) · checklist code C# / React (→ `minipower-review-backend-developer-dotnet` · `minipower-review-frontend-developer-react`) · viết runbook (→ `minipower-ops-deploy`).

## Ví dụ bảng góp ý

| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |
|---|---|---|---|---|---|
| 1 | phải sửa | `docs/catalog/product/sad.md#ERD-du-lieu-mau` | `bảo-mật-thiết-kế` | dữ liệu mẫu có MST thật | thay bằng dữ liệu synthetic |
| 2 | phải sửa | `.gitlab-ci.yml#test` | `pipeline-có-cổng-test` | job test `allow_failure: true` — test đỏ vẫn deploy | bỏ `allow_failure`, deploy `needs: [test]` |
| 3 | nên sửa | `backend/src/Hso.Api/appsettings.json#Smtp` | `consume-code` | khoá `Smtp:Password` mới chưa có trong file mẫu | thêm placeholder để DevSecOps cấp qua vault |

**Đề xuất kết luận: chưa đạt** — còn 2 góp ý phải sửa. Người duyệt ký vào `approvals` của bước review, ghi đã xử lý từng góp ý phải sửa thế nào.

## Prompt mẫu

```text
Review bảo mật thiết kế docs/catalog/product/sad.md theo minipower-review-devsecops, workflow own-security-design — bảng góp ý theo {DOC}#{section}, không sửa file.
```
