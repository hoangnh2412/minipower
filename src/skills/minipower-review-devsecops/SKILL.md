---
name: minipower-review-devsecops
description: Review theo vai DevSecOps: bảo mật thiết kế, secret, pipeline, cảnh báo, rollback, script DB, restore; tiêu thụ SAD/NFR, chiến lược DB, migration EF, cấu hình code. Dùng khi security review.
metadata:
  workflow: github
  version: 2.0.2
---

# minipower-review-devsecops

Review theo vai `devsecops` (ADR-047 QĐ-6). Soát và góp ý — **không sửa** artifact; kết luận do **người duyệt** ký. Mềm: không hook nào chặn trên kết luận.

## Vai và workflow

Nguồn: `rules.json → roles[devsecops].review_owns` / `review_consumes`.

| Vai | Artifact | Workflow |
|---|---|---|
| chủ của tiêu chí — artifact do SA viết | thiết kế SAD / ERD / API (DOC-08 · DOC-11 · DOC-12) | [own-security-design](workflows/own-security-design.md) |
| chủ — chất lượng nội tại | `.gitlab-ci.yml` · `ops/ci/**` · `ops/env/**` · `ops/deploy/**` · `ops/infra/**` | [own-pipeline](workflows/own-pipeline.md) |
| chủ | `ops/monitoring/**` | [own-monitoring](workflows/own-monitoring.md) |
| chủ | `docs/_shared/deploy/**` · `docs/_shared/runbook/**` | [own-deploy](workflows/own-deploy.md) |
| chủ | `ops/db/**` · `ops/backup/**` | [own-ops-db](workflows/own-ops-db.md) |
| tiêu thụ — đủ để làm tiếp chưa | `docs/_shared/sad/**` · `docs/_shared/nfr/**` — triển khai + vận hành được | [consume-sad-nfr](workflows/consume-sad-nfr.md) |
| tiêu thụ | `docs/_shared/db/**` — thực thi được | [consume-db](workflows/consume-db.md) |
| tiêu thụ | `backend/**/Migrations/**` — chạy production an toàn | [consume-ef-migration](workflows/consume-ef-migration.md) |
| tiêu thụ | `backend/**` · `frontend/**` · `mobile/**` — cấu hình, secret, log | [consume-code](workflows/consume-code.md) |

## Khi nào gọi

- Bước `review` của workflow (`workflows/WF-yyyyMMddHHmm-slug/NN-review-devsecops.md`) — agent chính giao cho agent vai, kèm artifact và workflow cần chạy.
- **Light** — chỉ vai chủ (`own-*`). **Full** — vai chủ + mọi vai tiêu thụ (`consume-*`). Mức do kế hoạch đã duyệt quyết.
- Mỗi vai một subagent, context sạch; agent chính gộp góp ý trùng theo `Vị trí`.

## Quy trình

1. Đọc artifact qua docgraph — `docgraph_search` · `docgraph_impact` · `docgraph_governance`; code / `ops/` thì diff của bước (`git diff <base>...HEAD`).
2. Chạy **đúng** workflow `own-*` / `consume-*` được giao — chỉ tiêu chí trong đó; tiêu chí của vai khác để vai đó soát (view · ADR · ERD · API theo khung → `minipower-review-solution-architect`; lỗ hổng trong code → lá review của vai DEV).
3. Mỗi vi phạm một dòng góp ý theo khuôn Output; mức lấy mặc định của tiêu chí, nâng / hạ thì nói lý do trong `Góp ý`.
4. Đề xuất kết luận.

Thiếu artifact hay ngữ cảnh để soát → hỏi trọn gói một lượt (`minipower-router-readiness`), không đoán. Lỗ hổng nghiêm trọng → dừng, báo người ngay, không chờ hết bảng.

## Ranh giới

- Không sửa artifact, kể cả artifact của vai mình — chỉ góp ý.
- Kết luận `đạt` / `chưa đạt` là **đề xuất**; người duyệt ký vào `approvals` của bước review. Góp ý *phải sửa* chỉ coi là xong khi `content` ghi đã xử lý thế nào (đã sửa, hoặc lý do chấp nhận không sửa).
- Agent vai không gọi agent khác; chuyển bước qua agent chính (ADR-047 QĐ-4).

## Output

Ghi vào file bước `NN-review-devsecops.md`:

```markdown
| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |
|---|---|---|---|---|---|
| 1 | phải sửa | docs/_shared/api/02-ho-so.md#POST-/ho-so | bảo-mật-thiết-kế | tenantId lấy từ body | lấy tenant từ phiên Jarvis |

**Đề xuất kết luận: chưa đạt** — còn 1 góp ý phải sửa. Người duyệt ký.
```

- `Mức` ∈ **phải sửa** (chưa xử lý thì không duyệt được) · **nên sửa** (duyệt được, sửa sau) · **ghi chú** (để biết).
- `Vị trí` = khoá gộp góp ý trùng, viết **chuẩn** để vai khác nêu cùng chỗ ra cùng khoá: `{đường dẫn}#{ID}` khi chỗ đó có ID (`docs/ord/dat-hang/fr.md#ORD-FR-012`); không có ID → `{đường dẫn}#§{số mục}` (chỉ số mục, không tiêu đề, không backtick: `docs/ord/dat-hang/fr.md#§2`); code → `{đường dẫn file}#{job, hàm hoặc dòng}`.
- `Tiêu chí` = slug `review_owns` (`own-*`) hoặc `consume-<id>`.
- Dòng cuối: đề xuất `đạt` / `chưa đạt` — còn góp ý *phải sửa* ⇒ `chưa đạt`; không góp ý nào ⇒ bảng trống + `đạt`.

Hướng dẫn người: [README.md](README.md).
