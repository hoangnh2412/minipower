---
name: minipower-review-business-analyst
description: Review theo vai BA: vai chủ soát gói khảo sát, BR/UC/FR/AC (ID, trace UC-FR-AC, AC đo được, priority); vai tiêu thụ soát tc.md, prototype, NFR chung. Dùng khi review SRS, soi BRD.
metadata:
  workflow: github
  version: 3.0.2
---

# minipower-review-business-analyst

Review theo vai `business-analyst` (ADR-047 QĐ-6). Soát và góp ý — **không sửa** artifact; kết luận do **người duyệt** ký. Mềm: không hook nào chặn trên kết luận.

## Vai và workflow

Nguồn: `rules.json → roles[business-analyst].review_owns` / `review_consumes`.

| Vai | Artifact | Workflow |
|---|---|---|
| chủ — chất lượng nội tại | gói khảo sát `docs/_shared/{vision,stakeholder,brd}/**` | [own-discovery](workflows/own-discovery.md) |
| chủ | `docs/*/*/{br,uc,fr,ac,nfr}.md` | [own-requirements](workflows/own-requirements.md) |
| tiêu thụ — đủ để làm tiếp chưa | `docs/*/*/tc.md` — đúng nghiệp vụ | [consume-tc](workflows/consume-tc.md) |
| tiêu thụ | `design/**` — đúng luồng UC | [consume-design](workflows/consume-design.md) |
| tiêu thụ | `docs/_shared/nfr/**` — đủ cho nghiệp vụ | [consume-nfr-shared](workflows/consume-nfr-shared.md) |

## Khi nào gọi

- Bước `review` của workflow (`workflows/WF-yyyyMMddHHmm-slug/NN-review-business-analyst.md`) — agent chính giao cho agent vai, kèm artifact và workflow cần chạy.
- **Light** — chỉ vai chủ (`own-*`). **Full** — vai chủ + mọi vai tiêu thụ (`consume-*`). Mức do kế hoạch đã duyệt quyết.
- Mỗi vai một subagent, context sạch; agent chính gộp góp ý trùng theo `Vị trí`.

## Quy trình

1. Đọc artifact qua docgraph — `docgraph_search` · `docgraph_chain` (UC → FR → AC → TC) · `docgraph_impact`; mở file sau, không grep cả `docs/`.
2. Chạy **đúng** workflow `own-*` / `consume-*` được giao — chỉ tiêu chí trong đó; tiêu chí của vai khác để vai đó soát.
3. Mỗi vi phạm một dòng góp ý theo khuôn Output; mức lấy mặc định của tiêu chí, nâng / hạ thì nói lý do trong `Góp ý`.
4. Đề xuất kết luận.

Thiếu artifact hay ngữ cảnh để soát → hỏi trọn gói một lượt (`minipower-router-readiness`), không đoán.

## Ranh giới

- Không sửa artifact, kể cả artifact của vai mình — chỉ góp ý.
- Kết luận `đạt` / `chưa đạt` là **đề xuất**; người duyệt ký vào `approvals` của bước review. Góp ý *phải sửa* chỉ coi là xong khi `content` ghi đã xử lý thế nào (đã sửa, hoặc lý do chấp nhận không sửa).
- Agent vai không gọi agent khác; chuyển bước qua agent chính (ADR-047 QĐ-4).

## Output

Ghi vào file bước `NN-review-business-analyst.md`:

```markdown
| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |
|---|---|---|---|---|---|
| 1 | phải sửa | docs/hso/duyet-ho-so/ac.md#HSO-AC-011 | ac-đo-được | Then "duyệt nhanh" không ngưỡng | ghi "≤ 2 giây cho 95% yêu cầu" |

**Đề xuất kết luận: chưa đạt** — còn 1 góp ý phải sửa. Người duyệt ký.
```

- `Mức` ∈ **phải sửa** (chưa xử lý thì không duyệt được) · **nên sửa** (duyệt được, sửa sau) · **ghi chú** (để biết).
- `Vị trí` = khoá gộp góp ý trùng, viết **chuẩn** để vai khác nêu cùng chỗ ra cùng khoá: `{đường dẫn}#{ID}` khi chỗ đó có ID (`docs/ord/dat-hang/fr.md#ORD-FR-012`); không có ID → `{đường dẫn}#§{số mục}` (chỉ số mục, không tiêu đề, không backtick: `docs/ord/dat-hang/fr.md#§2`).
- `Tiêu chí` = slug `review_owns` (`own-*`) hoặc `consume-<id>`.
- Dòng cuối: đề xuất `đạt` / `chưa đạt` — còn góp ý *phải sửa* ⇒ `chưa đạt`; không góp ý nào ⇒ bảng trống + `đạt`.

Hướng dẫn người: [README.md](README.md).
