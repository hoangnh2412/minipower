---
name: minipower-analyst-cr
description: Soạn nội dung change request đổi FR/AC với khách. Dùng khi người yêu cầu mở CR đổi scope — không ghi ticket board (pm), không sửa registry (support).
metadata:
  workflow: github
  version: 2.0.0
---

# minipower-analyst-cr

Change request **nội dung** (delta FR/AC, DOC-18). Ticket board = [minipower-pm-cr-track](../../../pm/skills/minipower-pm-cr-track/SKILL.md).

**Pack:** minipower · **Tiên quyết:** DOC-01–07 đã duyệt.

**Template:** [DOC-18](../../templates/DOC-18-change-request-register.md) · **Folder:** `00-governance/` · `06-changes/CR-xxx/` · **Versioning:** [doc-versioning](../../../router/docs-skeleton/00-governance/doc-versioning.md)

**Quy tắc:** sửa tại chỗ là mặc định · CR chỉ mở khi người yêu cầu rõ ràng — lá này soạn nội dung CR khi đã có yêu cầu đó.

```text
CR → impact → deltas/ → merge docs → regression → approve → vX.Y
```

**Sau merge delta** — `minipower-*-review` trong pack nghề regression tài liệu (trace + mâu thuẫn) trước khi duyệt. CR lớn → [minipower-router-deliberation](../../../router/skills/minipower-router-deliberation/SKILL.md) trước khi chấp thuận.

## Khi nào cần CR

- **Người yêu cầu rõ ràng** — chỉ khi đó mới mở CR. Còn lại sửa tại chỗ (cập nhật nội dung, tăng `version`, báo vai bị ảnh hưởng), phần thiếu ghi `doc-debt.md`. Artifact `approved` của chính vai mình → hỏi người sửa tại chỗ hay mở CR.
- Sự cố vận hành ở `06-changes/incident/` thường đẻ ra CR.
- doc-review sau merge chỉ **vùng CR động vào**.

> Gate này **mềm** — không hook nào chặn trên "đã có CR chưa".

---

## Trả nợ trước khi duyệt bàn giao

Trước khi người duyệt bước bàn giao (deliver), trả nợ trong `doc-debt.md`. Không có mốc trả thì sổ nợ thành đường né gate (R3).

1. **Đọc [`memory/doc-debt.md`](../../../router/project-skeleton/memory/doc-debt.md)** — đó là danh sách việc, không phải ghi chú.
2. **Tổng hợp** các DOC còn ở trạng thái *nợ*. Nguồn là artifact đã có: code, FR rời, AC, ADR. Đây là **viết ngược từ cái đã làm** — với hệ đang chạy thì dùng [minipower-architecture-as-built](../../../architecture/skills/minipower-architecture-as-built/SKILL.md); mục vào `docs/` phải **đã có người xác nhận**, và `assets/archive/` không còn nguồn *"nghi ngờ"* lửng.
3. **Gắn ID** cho mọi FR/UC/AC chưa có (`{MOD}-FR-001`…). Nếu đã dùng ID từ ngày đầu như khuyến nghị thì bước này gần như trống.
4. **`doc:check`** phải xanh — ID không trỏ sai, không trùng.
5. **Nợ cố ý mang qua bàn giao → ghi một DEC** vào `memory/decision-log.md`: nợ nào (số dòng trong `doc-debt.md`), vì sao chấp nhận, ai quyết, ngày. Không có DEC thì sau này không phân biệt được nợ được chấp nhận với nợ bị quên.

**Không có bước di trú cấu trúc.** Khung folder đã đủ từ ngày init (QĐ-2) — chỉ điền tiếp.

## Format `doc-debt.md`

Sổ nợ là **điều kiện vào** bước bàn giao, nên format phải máy đọc được ở mức tối thiểu:

```markdown
| # | Thiếu gì | Module / phạm vi | Vì sao chấp nhận thiếu | Cần trước khi | Trạng thái |
|---|----------|------------------|------------------------|---------------|------------|
| 1 | DOC-04 Business Rules | ORD | demo 3 tuần | bàn giao | ☐ nợ |
```

| Quy tắc | |
|---|---|
| **Thiếu gì** | Nêu **DOC-NN** rõ ràng — `DOC-04 Business Rules`, không phải "tài liệu nghiệp vụ" |
| **Module / phạm vi** | `{MOD}` nếu DOC theo module; `dự án` nếu cấp dự án. Cột này khớp chiều `doc_scope` mà `prereq-gate` dùng |
| **Trạng thái** | `☐ nợ` · `☐ đang trả` · `☑ xong` |
| **Khi nào ghi** | `prereq-gate` nhắc thiếu tiền đề mà vẫn quyết làm tiếp → ghi ngay. Đó là lúc nợ phát sinh |

**Liên quan:** [minipower-analyst-srs](../../../analyst/skills/minipower-analyst-srs/SKILL.md) · [minipower-architecture-sad](../../../architecture/skills/minipower-architecture-sad/SKILL.md) · [minipower-pm-plan](../../../pm/skills/minipower-pm-plan/SKILL.md) · [minipower-ops-deploy](../../../ops/skills/minipower-ops-deploy/SKILL.md) / [minipower-qa-strategy](../../../qa/skills/minipower-qa-strategy/SKILL.md) · [minipower-architecture-as-built](../../../architecture/skills/minipower-architecture-as-built/SKILL.md)

## Anti-patterns

- Tự mở CR khi người chưa yêu cầu · duplicate DOC · approve CR không cập nhật trace/test
- Gõ `BYPASS` cho gate im thay vì trả nợ tài liệu
- Coi `doc-debt.md` là ghi chú tuỳ hứng — nó là danh sách việc trước khi duyệt bàn giao


Hướng dẫn người: [README.md](README.md).
