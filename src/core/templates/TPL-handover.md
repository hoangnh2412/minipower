---
kind: handover
role: business-analyst          # id vai được bàn giao
from: ou_AAA                    # id người giữ vai cũ trong members.json — không ghi tên
to: ou_CCC                      # id người giữ vai mới
effective_from: 2026-12-01      # ngày vai chuyển người
decision: DEC-PLN-007           # dòng DEC ghi việc đổi người trong memory/decision-log.md
status: draft                   # draft|confirmed — confirmed = người mới đã đọc và nhận
---

# Bàn giao vai {vai} — {ngày}

> Agent của vai lập từ docgraph khi vai đổi người, lưu `memory/agents/{vai}/handover-YYYY-MM-DD.md`. Memory của vai ở lại với vai — người mới thừa hưởng; workflow đang chạy không phải sửa vì `owner` là vai, không phải người.

## 1. Bước workflow đang mở (`owner` = vai)
| Workflow | Bước | Trạng thái | Còn lại | File bước |
|---|---|---|---|---|
| WF-202612120930 | requirements | in-progress | {việc còn lại} | `workflows/WF-202612120930-…/02-requirements.md` |

## 2. Câu hỏi còn mở
| # | Câu hỏi | Chờ ai | Nguồn |
|---|---|---|---|
| 1 | {câu hỏi} | Khách | `memory/open-questions.md` |

## 3. Link vai đã thêm cần theo dõi
| Link | Tiêu đề | `last_checked` | Artifact dùng |
|---|---|---|---|
| LNK-012 | {tiêu đề} | 2026-11-28 | {MOD}-FR-003 |

## 4. Bài học `open` của vai
- LSN-003 — {một dòng tóm tắt} (`memory/agents/{vai}/lessons.md`)

## 5. Ghi chú của người giữ vai cũ
- {cách làm, kiểu câu hỏi hiệu quả với khách — không ghi dữ liệu khách, không ghi secret}
