---
name: minipower-review-solution-architect
description: Review theo vai SA: vai chủ soát SAD, ADR, ERD DOC-11, API DOC-12, chiến lược DB; vai tiêu thụ soát FR/NFR, code, migration EF, ops/db. Dùng khi review SAD, soi ADR.
metadata:
  workflow: github
  version: 3.0.2
---

# minipower-review-solution-architect

Review theo vai `solution-architect` (ADR-047 QĐ-6). Soát và góp ý — **không sửa** artifact; kết luận do **người duyệt** ký. Mềm: không hook nào chặn trên kết luận.

## Vai và workflow

Nguồn: `rules.json → roles[solution-architect].review_owns` / `review_consumes`.

| Vai | Artifact | Workflow |
|---|---|---|
| chủ — chất lượng nội tại | SAD `docs/_shared/sad/**` · component trong `docs/*/*/sad.md` | [own-sad](workflows/own-sad.md) |
| chủ | ADR `docs/_shared/adr/**` | [own-adr](workflows/own-adr.md) |
| chủ | ERD trong `docs/*/*/sad.md` | [own-erd](workflows/own-erd.md) |
| chủ | API `docs/_shared/api/**` · API trong `docs/*/*/sad.md` | [own-api](workflows/own-api.md) |
| chủ | chiến lược dữ liệu `docs/_shared/db/**` | [own-db-strategy](workflows/own-db-strategy.md) |
| tiêu thụ — đủ để làm tiếp chưa | `docs/*/*/fr.md` · `nfr.md` — khả thi | [consume-fr-nfr](workflows/consume-fr-nfr.md) |
| tiêu thụ | `backend/**` · `frontend/**` · `mobile/**` · `data/**` — lệch kiến trúc | [consume-code](workflows/consume-code.md) |
| tiêu thụ | `backend/**/Migrations/**` — khớp ERD + chiến lược index | [consume-ef-migration](workflows/consume-ef-migration.md) |
| tiêu thụ | `ops/db/**` — khớp chiến lược | [consume-ops-db](workflows/consume-ops-db.md) |

## Khi nào gọi

- Bước `review` của workflow (`workflows/WF-yyyyMMddHHmm-slug/NN-review-solution-architect.md`) — agent chính giao cho agent vai, kèm artifact và workflow cần chạy.
- **Light** — chỉ vai chủ (`own-*`). **Full** — vai chủ + mọi vai tiêu thụ (`consume-*`). Mức do kế hoạch đã duyệt quyết.
- Mỗi vai một subagent, context sạch; agent chính gộp góp ý trùng theo `Vị trí`.

## Quy trình

1. Đọc artifact qua docgraph — `docgraph_search` · `docgraph_chain` (FR → component → endpoint) · `docgraph_impact`; code thì diff của bước (`git diff <base>...HEAD`) + `code-intel`.
2. Chạy **đúng** workflow `own-*` / `consume-*` được giao — chỉ tiêu chí trong đó; tiêu chí của vai khác để vai đó soát (bảo mật thiết kế → `minipower-review-devsecops`, layer C# → `minipower-review-backend-developer-dotnet`).
3. Mỗi vi phạm một dòng góp ý theo khuôn Output; mức lấy mặc định của tiêu chí, nâng / hạ thì nói lý do trong `Góp ý`.
4. Đề xuất kết luận.

Thiếu artifact hay ngữ cảnh để soát → hỏi trọn gói một lượt (`minipower-router-readiness`), không đoán.

## Ranh giới

- Không sửa artifact, kể cả artifact của vai mình — chỉ góp ý.
- Kết luận `đạt` / `chưa đạt` là **đề xuất**; người duyệt ký vào `approvals` của bước review. Góp ý *phải sửa* chỉ coi là xong khi `content` ghi đã xử lý thế nào (đã sửa, hoặc lý do chấp nhận không sửa).
- Agent vai không gọi agent khác; chuyển bước qua agent chính (ADR-047 QĐ-4).

## Output

Ghi vào file bước `NN-review-solution-architect.md`:

```markdown
| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |
|---|---|---|---|---|---|
| 1 | phải sửa | docs/hso/duyet-ho-so/sad.md#ERD-ho_so | erd-theo-khung | bảng thiếu created_by | thêm bộ audit tối thiểu theo DOC-11 |

**Đề xuất kết luận: chưa đạt** — còn 1 góp ý phải sửa. Người duyệt ký.
```

- `Mức` ∈ **phải sửa** (chưa xử lý thì không duyệt được) · **nên sửa** (duyệt được, sửa sau) · **ghi chú** (để biết).
- `Vị trí` = khoá gộp góp ý trùng, viết **chuẩn** để vai khác nêu cùng chỗ ra cùng khoá: `{đường dẫn}#{ID}` khi chỗ đó có ID (`docs/ord/dat-hang/fr.md#ORD-FR-012`); không có ID → `{đường dẫn}#§{số mục}` (chỉ số mục, không tiêu đề, không backtick: `docs/ord/dat-hang/fr.md#§2`); code → `{đường dẫn file}#{hàm hoặc dòng}`.
- `Tiêu chí` = slug `review_owns` (`own-*`) hoặc `consume-<id>`.
- Dòng cuối: đề xuất `đạt` / `chưa đạt` — còn góp ý *phải sửa* ⇒ `chưa đạt`; không góp ý nào ⇒ bảng trống + `đạt`.

Hướng dẫn người: [README.md](README.md).
