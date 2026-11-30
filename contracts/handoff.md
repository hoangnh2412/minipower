# Handoff boundaries — điểm bàn giao H1–H6 (GIAO THỨC)

**Trạng thái:** 🟢 Nguyên tắc **per-module đã sống** ([ADR-020](../issues/archive/ADR-020-2026-08-20-minipower-3-che-do-du-an-gate-bang-hook.md) QĐ-13/14 — `prereq-gate` kiểm tiền đề theo module, `fan-out` = pipeline theo module). Hai điểm liên-repo **H4/H6** chờ mô hình 2 repo — xem [cross-repo-bridge.md](cross-repo-bridge.md).

Tổng quát bảng *"Mức tối thiểu để dev bắt đầu"* của [parallel-work.md](../src/core/docs/parallel-work.md) thành boundary có tên. **H0** (trước ký) bổ sung ADR-030/033; **H1–H6** không đổi sau ký. Producer / consumer ghi bằng **id vai** (ADR-047 QĐ-3 — khớp `rules.json → roles[].hands_to` / `inputs`); agent của vai consumer bắt đầu khi đủ input tối thiểu.

| ID | Từ → đến | Producer owner | Consumer | Input tối thiểu | Liên repo |
|----|----------|----------------|----------|-----------------|:---------:|
| **H0** | Discovery → Architecture lite → Presales | `presales` | `business-analyst` (phạm vi đã ký) · `project-manager` (ước lượng + mốc đã hứa) | (1) Gói khảo sát (pain, in/out scope, cây phân hệ, nguồn) → (2) `SOL-*` mức bán (`minipower-architecture-solution-lite`) → (3) estimate + quotation; ký xong nằm ở `docs/_shared/presales/`. Bước ước lượng / báo giá không khảo sát lại và không vẽ lại giải pháp | — |
| **H1** | Discovery → Requirements | `business-analyst` | `business-analyst` (bước requirements) | DOC-03 scope đã review; module đăng ký trong BRD | — |
| **H2** | Requirements → Architecture | `business-analyst` | `solution-architect` | DOC-06 + DOC-13 draft (theo module thiết kế) — FR Must + NFR theo chức năng | — |
| **H3** | Requirements → Planning | `business-analyst` | `project-manager` | DOC-06 Must-have (từng module). Có breakdown kỹ thuật từ `minipower-backend-plan-dotnet`/`minipower-frontend-plan-react` (`backend-developer` / `frontend-developer`) → dùng thêm để size chính xác hơn; không bắt buộc, không thay DOC-06 làm input tối thiểu chính (ADR-045) | — |
| **H4** | Architecture → **Implementation** | `solution-architect` | `backend-developer` · `frontend-developer` · `mobile-developer` · `data-engineer` | DOC-08 + DOC-11 + DOC-12 API slice (theo module) | **✅ docs→code** |
| **H5** | Requirements/Delivery → **QA** | `business-analyst` | `quality-control` | DOC-07 AC + DOC-16 test strategy (`quality-control` tự viết — `docs/{module}/*/tc.md`) | tùy |
| **H6** | Implementation → **Delivery/Ops** | vai DEV của bề mặt (`backend-developer` · `frontend-developer` · `mobile-developer` · `data-engineer`) — mỗi bề mặt một owner | `devsecops` | build artifact + DOC-17 deployment guide (`devsecops` viết — `docs/_shared/deploy/`) | **✅ code→ops** |

Bàn giao khác trong `hands_to` / `inputs` chưa mang mã H (không phải boundary của spine): `business-analyst` → `designer` (UC + FR) · `designer` → `frontend-developer` · `mobile-developer` (prototype đã duyệt) · `business-analyst` · `project-manager` → vai thực thi (việc theo WBS, mục tài liệu giao trong `_index.md`) · `solution-architect` → `devsecops` (kiến trúc triển khai + NFR xuyên hệ thống + chiến lược DB) · vai DEV → `quality-control` (build trên môi trường test) · `quality-control` → `devsecops` (bộ test) · `project-manager` · `business-analyst` (kết quả) · `devsecops` → `solution-architect` (số liệu vận hành DB) · `support` (go-live + runbook) · `project-manager` · `support` → vai liên quan (yêu cầu / sự cố sau go-live).

**H4** và **H6** là hai điểm nối liên repo — chỗ repo docs bắt tay repo code (Jarvis). Xem [cross-repo-bridge.md](cross-repo-bridge.md).

## 1. Handoff là **per-module**, không phải per-project

Sau [ADR-020](../issues/archive/ADR-020-2026-08-20-minipower-3-che-do-du-an-gate-bang-hook.md) QĐ-14, mỗi boundary xảy ra **cho từng module một**, theo nhịp riêng của module đó:

> `ORD` qua **H4** sang code trong khi `INV` còn chưa qua **H2**. Đó là trạng thái **đúng**, không phải lệch pha cần đồng bộ.

| | |
|---|---|
| **Đơn vị bàn giao** | Một module, không phải cả dự án. "Input tối thiểu" ở bảng trên đọc là *"tối thiểu **cho module đang bàn giao**"* |
| **Ai mở cổng** | **Người** — duyệt `workflow.yaml` (kế hoạch · đầu vào · tiêu chí, ADR-047 QĐ-4); trong workflow đã duyệt, agent chính gọi agent của vai consumer khi bước kế có trong kế hoạch và đủ input tối thiểu; bước bàn giao (`gate: deliver`) cần người duyệt. Không hook nào phán module đã đủ để qua boundary — `prereq-gate` chỉ nhắc khi thiếu DOC tiền đề *của đúng module đó* (QĐ-13) ở mức khai `rules.json → gate_levels.prereq`; người quyết đi tiếp |
| **Không có vạch đích chung** | Không boundary nào chờ "mọi module xong". Tổng hợp (chuỗi trace qua docgraph, BRD đầy đủ) là **bước riêng** của workflow, làm khi người cần |
| **Tài liệu chưa đủ** | Hạ *input tối thiểu* là quyết định của người, **không** bỏ boundary. Cái hụt ghi `memory/doc-debt.md` |

**Hệ quả cho repo consumer (Jarvis):** nhận bàn giao theo module, không chờ trọn bộ docs. Thiếu gì thì nêu tên module + DOC cụ thể, đừng trả lại cả lô.

## 2. Quy tắc boundary

| # | Quy tắc |
|---|---------|
| 1 | **Một boundary — một producer owner.** Chỉ owner đóng băng artifact bàn giao. |
| 2 | **Input tối thiểu là hợp đồng, không phải "toàn bộ".** Consumer bắt đầu khi đủ mức tối thiểu; phần thiếu → producer ghi `TBD`/assumption. |
| 3 | **Thiếu thì TBD, không bịa.** |
| 4 | **Đổi artifact đã bàn giao → producer sửa tại chỗ, tăng `version`, báo consumer.** CR chỉ mở khi người yêu cầu rõ ràng. |

## 3. Vòng đời end-to-end (ví dụ một module)

```text
business-analyst:    BILL-FR-021, BILL-AC-005        (repo docs, H2→)
solution-architect:  DOC-08 §billing, DOC-12 /billing/retry, ADR-005   (H4 freeze + pin)
backend-developer:   BILL-CMP-003 (RetryHandler) — PR nhắc BILL-FR-021 (repo code, H4→)
quality-control:     BILL-TC-004 → BILL-AC-005       (H5)
devsecops:           BILL-DEPLOY-001 theo DOC-17     (H6, back-ref về docgraph)
```

Mọi mắt xích trace ngược về `BILL-FR-021`/`BILL-AC-005` → khép kín [trace-spine.md](trace-spine.md).

---

*Liên quan:* [trace-spine.md](trace-spine.md) · [cross-repo-bridge.md](cross-repo-bridge.md) (H4/H6 liên repo) · [parallel-work](../src/core/docs/parallel-work.md)
