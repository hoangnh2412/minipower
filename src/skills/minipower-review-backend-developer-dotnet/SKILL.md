---
name: minipower-review-backend-developer-dotnet
description: Review theo vai backend .NET: diff C# (checklist C#/Jarvis, rủi ro production, layer, Jarvis trước); tiêu thụ SAD, tc.md. Dùng khi review PR, soát diff backend.
metadata:
  workflow: github
  version: 3.1.1
---

# minipower-review-backend-developer-dotnet

Review theo vai `backend-developer` (ADR-047 QĐ-6), stack .NET / Jarvis. Soát và góp ý — **không sửa** code hay tài liệu; kết luận do **người duyệt** ký. Mềm: không hook nào chặn trên kết luận.

## Vai và workflow

Nguồn: `rules.json → roles[backend-developer].review_owns` / `review_consumes`.

| Vai | Artifact | Workflow |
|---|---|---|
| chủ — chất lượng nội tại | `backend/**` — diff của bước | [own-backend-code](workflows/own-backend-code.md) |
| tiêu thụ — đủ để làm tiếp chưa | `docs/_shared/sad/**` · `docs/*/*/sad.md` — code được không | [consume-sad](workflows/consume-sad.md) |
| tiêu thụ | `docs/*/*/tc.md` — test chạy được trên API | [consume-tc](workflows/consume-tc.md) |

Chi tiết dài: [reference/dotnet-checklist.md](reference/dotnet-checklist.md) · [reference/jarvis-checklist.md](reference/jarvis-checklist.md) — `own-backend-code` trỏ tới, không load mặc định.

## Khi nào gọi

- Bước `review` của workflow (`workflows/WF-yyyyMMddHHmm-slug/NN-review-backend-developer.md`) — agent chính giao cho agent vai, kèm artifact / base branch và workflow cần chạy. Ngoài workflow: soát diff trước PR theo `own-backend-code`.
- **Light** — chỉ vai chủ (`own-*`). **Full** — vai chủ + mọi vai tiêu thụ (`consume-*`). Mức do kế hoạch đã duyệt quyết.
- Mỗi vai một subagent, context sạch; agent chính gộp góp ý trùng theo `Vị trí`.

## Quy trình

1. Đọc artifact: code → `git diff <base>...HEAD` + call chain một cấp (`code-intel`); tài liệu → docgraph (`docgraph_search` · `docgraph_chain` · `docgraph_impact`), mở file sau.
2. Chạy **đúng** workflow `own-*` / `consume-*` được giao — chỉ tiêu chí trong đó; tiêu chí của vai khác để vai đó soát (lệch kiến trúc → `minipower-review-solution-architect`; cấu hình / secret / log cho vận hành → `minipower-review-devsecops`).
3. Mỗi vi phạm một dòng góp ý theo khuôn Output; mức lấy mặc định của tiêu chí, nâng / hạ thì nói lý do trong `Góp ý`.
4. Đề xuất kết luận.

Thiếu diff, base hay ngữ cảnh để soát → hỏi trọn gói một lượt (`minipower-router-readiness`), không đoán.

## Ranh giới

- Không sửa code hay artifact, kể cả của vai mình — chỉ góp ý.
- Hai lớp máy đã gác, review không làm lại: style / format / naming — [minipower-backend-convention-dotnet](../minipower-backend-convention-dotnet/SKILL.md) (analyzer + `dotnet format`); layer phần máy — [minipower-backend-architecture-dotnet](../minipower-backend-architecture-dotnet/SKILL.md) (`{Product}.ArchitectureTests` R1–R7). Repo chưa có hai lớp đó → một góp ý *ghi chú* đề xuất dựng một lần.
- Kết luận `đạt` / `chưa đạt` là **đề xuất**; người duyệt ký vào `approvals` của bước review. Góp ý *phải sửa* chỉ coi là xong khi `content` ghi đã xử lý thế nào (đã sửa, hoặc lý do chấp nhận không sửa).
- Agent vai không gọi agent khác; chuyển bước qua agent chính (ADR-047 QĐ-4).

## Output

Ghi vào file bước `NN-review-backend-developer.md`:

```markdown
| # | Mức | Vị trí | Tiêu chí | AC | Góp ý | Đề xuất |
|---|---|---|---|---|---|---|
| 1 | phải sửa | backend/src/Hso.Application/HoSo/DuyetHoSoHandler.cs#Handle | rủi-ro-production | HSO-AC-005 | hai request duyệt cùng lúc đều qua kiểm trạng thái → duyệt hai lần | thêm concurrency token RowVersion, bắt DbUpdateConcurrencyException |

**Đề xuất kết luận: chưa đạt** — còn 1 góp ý phải sửa. Người duyệt ký.
```

- `Mức` ∈ **phải sửa** (chưa xử lý thì không duyệt được) · **nên sửa** (duyệt được, sửa sau) · **ghi chú** (để biết).
- `Vị trí` = khoá gộp góp ý trùng, viết **chuẩn** để vai khác nêu cùng chỗ ra cùng khoá: `{đường dẫn}#{ID}` khi chỗ đó có ID (`docs/ord/dat-hang/fr.md#ORD-FR-012`); không có ID → `{đường dẫn}#§{số mục}` (chỉ số mục, không tiêu đề, không backtick: `docs/ord/dat-hang/fr.md#§2`); code → `{đường dẫn file}#{hàm hoặc dòng}`.
- `Tiêu chí` = slug `review_owns` (`own-*`) hoặc `consume-<id>`.
- `AC` = `{MOD}-AC-…` bị vi phạm; vi phạm chưa có AC phủ → ghi `gap AC` (#25).
- Dòng cuối: đề xuất `đạt` / `chưa đạt` — còn góp ý *phải sửa* ⇒ `chưa đạt`; không góp ý nào ⇒ bảng trống + `đạt`.

Hướng dẫn người: [README.md](README.md).
