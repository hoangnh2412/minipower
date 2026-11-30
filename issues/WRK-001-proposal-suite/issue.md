---
wrk: WRK-001
title: Proposal Suite — GPKT · Báo giá · Timeline
github: —
created: 2026-11-30
---

# Proposal Suite — GPKT · Báo giá · Timeline

GitHub: (chưa tạo)

## Bối cảnh

Gói chào khách hàng gồm ba deliverable:
1. **GPKT** (Đề xuất Giải pháp Kỹ thuật) → skill `minipower-presales-technical`
2. **Báo giá ULNL** → skill `minipower-presales-quotation`
3. **Timeline** (Kế hoạch triển khai) → skill `minipower-presales-timeline`

Ba skill **distill/assemble** artifact đã có trong `docs/` — không thay planning/architecture, không sinh DOC mới. Code deterministic trước, LLM sau. Người duyệt trước khi gửi khách.

## Mục tiêu

- 3 skill presales hoạt động, routing qua `rules.json → prereq_by_intent`
- `quotation-calc.js` tính MH/MD/tiền từ catalog — LLM không tự cộng
- `gpkt-assemble.js` lắp GPKT từ DOC + scope
- `timeline-to-mermaid.js` sinh gantt chart từ milestones
- `proposal-scope.json` là SSOT dùng chung giữa 3 skill
- Golden test: ví dụ §12 ULNL → 77 MH, ≈10.3 MD

## Quyết định

| # | Quyết định | Lý do |
|---|---|---|
| 1 | Ba skill phẳng, cross-phase, không skill cha | Khớp convention router |
| 2 | `proposal-scope.json` tại `assets/internal/` — SSOT functions/NFR/milestones | Tránh lệch số giữa 3 skill |
| 3 | Code trước, LLM sau — mức độ khác skill | Tránh hallucination, kiểm tra được |
| 4 | Không DOC-20, export = TPL phụ trợ | Không phá trace, không duplicate |
| 5 | Đơn giá tiền không commit repo | Nhạy cảm thương mại |
| 6 | Mặc định light; full + deliberation khi chốt kiến trúc lớn | Tương xứng |

## Phạm vi

- **Làm:** 3 skill + 3 tool JS + catalog + template GPKT + routing + test
- **Không làm:** DOC-20 mới, LLM generate nguyên file, auto-gửi KH, thay planning/architecture

## Lộ trình

| Bước | Nội dung | Phụ thuộc |
|---|---|---|
| R2 | `catalog-default.json` + `quotation-calc.js` + test | — |
| R3 | Skill `minipower-presales-quotation` + render markdown | R2 |
| R4 | `milestones[]` + `timeline-to-mermaid.js` + skill timeline | R2 (song song) |
| R5 | TPL GPKT + `gpkt-assemble.js` + skill technical | R2 |
| R6 | Router wire `prereq_by_intent` | R3, R4, R5 |

Ưu tiên: R2 → R3 (ROI cao nhất). R4 chạy song song R2.

## Câu hỏi mở

| # | Câu hỏi |
|---|---|
| Q1 | Gói KH: 3 file tách hay 1 GPKT + phụ lục? |
| Q2 | ROM ±10% cố định hay scale theo số dòng `*4`? |
| Q3 | Cần TPL-quotation.md riêng hay render thuần từ JSON? |
| Q4 | Tách đơn giá theo role (GP/PT/KT) hay một `rate_md`? |

## Tham chiếu

- ADR gốc: ADR-008 (archive)
- SOP: `staging/GiaiPhapKyThuat-KHUNG.md` · `staging/UCP.md`
- Schema chi tiết: ADR-005 §4 (archive)
