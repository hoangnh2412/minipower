# Bản đồ di cư ADRs → issues/

## Nguyên tắc

- Toàn bộ 12 ADR `doing/` đã xong → Done → archive
- 6 ADR `todo/` huỷ → Cancel → archive (trừ ADR-008)
- ADR-008 (todo) → tạo GitHub issue + `issues/WRK-001-proposal-suite/`
- `staging/plan-*.md` → archive (kế hoạch đã thi hành xong hoặc chưa dùng)
- Mã ADR cũ vẫn hợp lệ trong cross-ref: `ADR-022`, `ADR-047 QĐ-1`
- Sau di cư: xoá `ADRs/`, cập nhật CLAUDE.md, AGENTS.md, contracts

## WRK mới — chỉ 1

| WRK | Slug | ADR gốc | GitHub Issue | Ghi chú |
|---|---|---|---|---|
| WRK-001 | proposal-suite | ADR-008 (todo) | Cần tạo | Proposal Suite: GPKT · Báo giá · Timeline |

Issue #23 (enforce-workflow) đã có plan sẵn — tạo WRK khi bắt tay làm, không cần trước.

## Dời vào archive — toàn bộ 47 ADR

### doing/ → Done → archive (12 ADR)

| ADR | Tiêu đề | Lý do Done |
|---|---|---|
| ADR-026 | Phương pháp đánh giá chất lượng | Viết lại + chốt Q 2026-11-09 |
| ADR-027 | Module toolbox/ | Thi hành xong, còn T1 smoke chủ repo |
| ADR-028 | Hạ fundamentals/ → staging/ | Đợt 0 xong, kho rút dần — đóng ADR |
| ADR-029 | Skill kiến trúc DDD | Thi hành 11/11 bước, còn smoke |
| ADR-030 | Module presales/ | D3 unit xanh, còn smoke |
| ADR-031 | CLI install/init | CLI unit xong, còn smoke IDE |
| ADR-033 | Dispatcher · SSOT provider | A–D1 xong, còn smoke T6 |
| ADR-040 | Frontend 9 skill React | T1–T3 xanh, còn T4 smoke |
| ADR-041 | Convention dự án vào Minipower | Thi hành 1–9, còn smoke |
| ADR-042 | Đọc code → as-built | Thi hành 1–5, 7 xong, còn smoke |
| ADR-044 | Vòng phản hồi bài học → issue | Chốt Q, chưa thi hành §10 — đóng ADR, mở issue riêng nếu cần |
| ADR-047 | Trải phẳng skill, 12 vai agent | 6 đợt thi hành xong |

### todo/ → Cancel → archive (6 ADR)

| ADR | Tiêu đề | Lý do Cancel |
|---|---|---|
| ADR-012 | Cursor Plugin | Hoãn vô thời hạn |
| ADR-014 | Spine "wrap-not-build" | Chặn, chưa quyết Q1–Q6 |
| ADR-016 | Discovery tóm tắt tài liệu nguồn lớn | Chặn, chưa quyết Q1–Q8 |
| ADR-025 | Hỗ trợ Codex CLI | Chặn, chờ Confirm |
| ADR-036 | Lark Tasks | Mở issue riêng khi cần |
| ADR-046 | Tầng nghiệp vụ work/ trên tasks/ | Mở issue riêng khi cần |

### done/ hiện tại → archive (21 ADR)

ADR-001, ADR-002, ADR-004, ADR-005, ADR-006, ADR-007, ADR-010, ADR-011,
ADR-021, ADR-022, ADR-023, ADR-024, ADR-032, ADR-034, ADR-035, ADR-037,
ADR-038, ADR-039, ADR-043, ADR-045 (đã có issue #4)

### cancel/ hiện tại → archive (7 ADR)

ADR-003, ADR-009, ADR-013, ADR-015, ADR-017, ADR-018, ADR-019, ADR-020

### Giữ kèm trong archive

- `issues/archive/TEMPLATE.md` — tra cứu
- `issues/archive/ADRs-README.md` — chỉ mục lịch sử

## staging/ dọn dẹp

| File | Hành động |
|---|---|
| `staging/plan-adr-047.md` | Dời vào archive (kế hoạch đã thi hành xong) |
| `staging/plan-enforce-workflow.md` | Giữ tạm ở staging, dời vào WRK khi bắt tay #23 |
| `staging/docgraph-issues.md` | Dời vào archive |
| `staging/agents-12-vai-draft.md` | Dời vào archive (nháp đã thành AGENT.md) |
| `staging/migration-adrs-to-issues.md` | Xoá sau khi di cư xong |
| `staging/sample-wrk-002-issue.md` | Xoá (ví dụ, không cần giữ) |

## Thứ tự thi hành

1. ✅ Tạo cấu trúc `issues/` (README, archive, templates)
2. Tạo GitHub issue cho ADR-008 → `issues/WRK-001-proposal-suite/issue.md`
3. `git mv` toàn bộ 47 ADR + TEMPLATE + README vào `issues/archive/`
4. `git mv` staging files đã xong vào `issues/archive/`
5. Cập nhật CLAUDE.md, AGENTS.md, contracts — bỏ quy ước ADR, thêm quy ước issues/WRK
6. Xoá `ADRs/` (đã rỗng sau bước 3)
7. Cập nhật `link:check` baseline
8. `npm test` + `npm run gen:check` + `npm run link:check`
