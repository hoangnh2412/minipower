---
name: minipower-review-quality-control
description: Review theo vai QC: TC DOC-16, autotest (AC có test tự động, chạy CI, không pass giả, ca âm/biên); tiêu thụ AC, code testable. Dùng khi review test, QC test case.
metadata:
  workflow: github
  version: 3.0.2
---

# minipower-review-quality-control

Review theo vai `quality-control` (ADR-047 QĐ-6) — QC chỉ kiểm thử tự động. Soát và góp ý — **không sửa** artifact; kết luận do **người duyệt** ký. Mềm: không hook nào chặn trên kết luận.

## Vai và workflow

Nguồn: `rules.json → roles[quality-control].review_owns` / `review_consumes`.

| Vai | Artifact | Workflow |
|---|---|---|
| chủ — chất lượng nội tại | `docs/*/*/tc.md` (DOC-16) | [own-tc](workflows/own-tc.md) |
| chủ | `autotest/**` + job test trong pipeline | [own-autotest](workflows/own-autotest.md) |
| tiêu thụ — đủ để làm tiếp chưa | `docs/*/*/ac.md` — tự động hoá được | [consume-ac](workflows/consume-ac.md) |
| tiêu thụ | `backend/**` · `frontend/**` · `mobile/**` — testable | [consume-code](workflows/consume-code.md) |

## Khi nào gọi

- Bước `review` của workflow (`workflows/WF-yyyyMMddHHmm-slug/NN-review-quality-control.md`) — agent chính giao cho agent vai, kèm artifact và workflow cần chạy.
- **Light** — chỉ vai chủ (`own-*`). **Full** — vai chủ + mọi vai tiêu thụ (`consume-*`). Mức do kế hoạch đã duyệt quyết.
- Mỗi vai một subagent, context sạch; agent chính gộp góp ý trùng theo `Vị trí`.

## Quy trình

1. Đọc artifact qua docgraph — `docgraph_chain` (AC → TC) · `docgraph_coverage` · `docgraph_orphans`; code test / code sản phẩm thì diff của bước (`git diff <base>...HEAD`) + kết quả CI.
2. Chạy **đúng** workflow `own-*` / `consume-*` được giao — chỉ tiêu chí trong đó; tiêu chí của vai khác để vai đó soát (AC đo được → `minipower-review-business-analyst`).
3. Mỗi vi phạm một dòng góp ý theo khuôn Output; mức lấy mặc định của tiêu chí, nâng / hạ thì nói lý do trong `Góp ý`.
4. Đề xuất kết luận.

Thiếu artifact hay ngữ cảnh để soát → hỏi trọn gói một lượt (`minipower-router-readiness`), không đoán.

## Ranh giới

- Không sửa artifact, kể cả artifact của vai mình — chỉ góp ý.
- Kết luận `đạt` / `chưa đạt` là **đề xuất**; người duyệt ký vào `approvals` của bước review. Góp ý *phải sửa* chỉ coi là xong khi `content` ghi đã xử lý thế nào (đã sửa, hoặc lý do chấp nhận không sửa).
- Agent vai không gọi agent khác; chuyển bước qua agent chính (ADR-047 QĐ-4).

## Output

Ghi vào file bước `NN-review-quality-control.md`:

```markdown
| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |
|---|---|---|---|---|---|
| 1 | phải sửa | docs/hso/duyet-ho-so/tc.md#HSO-TC-004 | ca-âm-ca-biên | HSO-AC-005 chỉ có ca duyệt thành công | thêm ca sai quyền + ca hồ sơ đã khoá |

**Đề xuất kết luận: chưa đạt** — còn 1 góp ý phải sửa. Người duyệt ký.
```

- `Mức` ∈ **phải sửa** (chưa xử lý thì không duyệt được) · **nên sửa** (duyệt được, sửa sau) · **ghi chú** (để biết).
- `Vị trí` = khoá gộp góp ý trùng, viết **chuẩn** để vai khác nêu cùng chỗ ra cùng khoá: `{đường dẫn}#{ID}` khi chỗ đó có ID (`docs/ord/dat-hang/fr.md#ORD-FR-012`); không có ID → `{đường dẫn}#§{số mục}` (chỉ số mục, không tiêu đề, không backtick: `docs/ord/dat-hang/fr.md#§2`); code → `{đường dẫn file}#{test, hàm hoặc dòng}`.
- `Tiêu chí` = slug `review_owns` (`own-*`) hoặc `consume-<id>`.
- Dòng cuối: đề xuất `đạt` / `chưa đạt` — còn góp ý *phải sửa* ⇒ `chưa đạt`; không góp ý nào ⇒ bảng trống + `đạt`.

Hướng dẫn người: [README.md](README.md).
