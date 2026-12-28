---
name: minipower-review-frontend-developer-react
description: Review theo vai frontend React: diff .tsx/.ts (hooks/effect/async, luật kit @platform/core, kit trước); tiêu thụ prototype, API contract. Dùng khi review PR frontend trước merge.
metadata:
  workflow: github
  version: 3.1.1
---

# minipower-review-frontend-developer-react

Review theo vai `frontend-developer` (ADR-047 QĐ-6), stack TypeScript / React / `@platform/core`. Soát và góp ý — **không sửa** code hay tài liệu; kết luận do **người duyệt** ký. Mềm: không hook nào chặn trên kết luận.

## Vai và workflow

Nguồn: `rules.json → roles[frontend-developer].review_owns` / `review_consumes`.

| Vai | Artifact | Workflow |
|---|---|---|
| chủ — chất lượng nội tại | `frontend/**` — diff của bước | [own-frontend-code](workflows/own-frontend-code.md) |
| tiêu thụ — đủ để làm tiếp chưa | `design/**` — hiện thực được bằng kit | [consume-design](workflows/consume-design.md) |
| tiêu thụ | `docs/_shared/api/**` — đủ cho UI | [consume-api](workflows/consume-api.md) |

Chi tiết dài: [reference/react-checklist.md](reference/react-checklist.md) · [reference/kit-checklist.md](reference/kit-checklist.md) — `own-frontend-code` trỏ tới, không load mặc định.

## Khi nào gọi

- Bước `review` của workflow (`workflows/WF-yyyyMMddHHmm-slug/NN-review-frontend-developer.md`) — agent chính giao cho agent vai, kèm artifact / base branch và workflow cần chạy. Ngoài workflow: soát diff trước PR / MR theo `own-frontend-code`.
- **Light** — chỉ vai chủ (`own-*`). **Full** — vai chủ + mọi vai tiêu thụ (`consume-*`). Mức do kế hoạch đã duyệt quyết.
- Mỗi vai một subagent, context sạch; agent chính gộp góp ý trùng theo `Vị trí`.

## Quy trình

1. Đọc artifact: code → `git diff <base>...HEAD` + call chain một cấp; tài liệu / prototype → docgraph (`docgraph_search` · `docgraph_chain` · `docgraph_impact`), mở file sau.
2. Chạy **đúng** workflow `own-*` / `consume-*` được giao — chỉ tiêu chí trong đó; tiêu chí của vai khác để vai đó soát (lệch kiến trúc → `minipower-review-solution-architect`; cấu hình / secret / log cho vận hành → `minipower-review-devsecops`; testable → `minipower-review-quality-control`).
3. Mỗi vi phạm một dòng góp ý theo khuôn Output; mức lấy mặc định của tiêu chí, nâng / hạ thì nói lý do trong `Góp ý`.
4. Đề xuất kết luận.

Thiếu diff, base hay ngữ cảnh để soát → hỏi trọn gói một lượt (`minipower-router-readiness`), không đoán.

## Ranh giới

- Không sửa code hay artifact, kể cả của vai mình — chỉ góp ý.
- Hai lớp máy đã gác, review không làm lại: style / format / đặt tên — [minipower-frontend-convention-react](../minipower-frontend-convention-react/SKILL.md) (`tsc` + ESLint); import sai chiều, page còn gọi mock — [minipower-frontend-architecture-react](../minipower-frontend-architecture-react/SKILL.md) (lint R1–R7, M1). Repo chưa có hai lớp đó → một góp ý *ghi chú* đề xuất dựng một lần.
- Kết luận `đạt` / `chưa đạt` là **đề xuất**; người duyệt ký vào `approvals` của bước review. Góp ý *phải sửa* chỉ coi là xong khi `content` ghi đã xử lý thế nào (đã sửa, hoặc lý do chấp nhận không sửa).
- Agent vai không gọi agent khác; chuyển bước qua agent chính (ADR-047 QĐ-4).

## Output

Ghi vào file bước `NN-review-frontend-developer.md`:

```markdown
| # | Mức | Vị trí | Tiêu chí | AC | Góp ý | Đề xuất |
|---|---|---|---|---|---|---|
| 1 | phải sửa | frontend/src/features/ho-so/pages/HoSoList/HoSoListPage.tsx#useEffect | hooks-effect-async | HSO-AC-010 | gõ tìm nhanh: response cũ về sau đè kết quả mới | dùng AbortController / bộ đếm request |

**Đề xuất kết luận: chưa đạt** — còn 1 góp ý phải sửa. Người duyệt ký.
```

- `Mức` ∈ **phải sửa** (chưa xử lý thì không duyệt được) · **nên sửa** (duyệt được, sửa sau) · **ghi chú** (để biết).
- `Vị trí` = khoá gộp góp ý trùng, viết **chuẩn** để vai khác nêu cùng chỗ ra cùng khoá: `{đường dẫn}#{ID}` khi chỗ đó có ID (`docs/ord/dat-hang/fr.md#ORD-FR-012`); không có ID → `{đường dẫn}#§{số mục}` (chỉ số mục, không tiêu đề, không backtick: `docs/ord/dat-hang/fr.md#§2`); code → `{đường dẫn file}#{hàm, hook hoặc dòng}`.
- `Tiêu chí` = slug `review_owns` (`own-*`) hoặc `consume-<id>`.
- `AC` = `{MOD}-AC-…` bị vi phạm; vi phạm chưa có AC phủ → ghi `gap AC` (#25).
- Dòng cuối: đề xuất `đạt` / `chưa đạt` — còn góp ý *phải sửa* ⇒ `chưa đạt`; không góp ý nào ⇒ bảng trống + `đạt`.

Hướng dẫn người: [README.md](README.md).
