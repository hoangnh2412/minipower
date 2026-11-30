---
name: minipower-router-retro
description: Bắt bài học từ phản hồi "làm chưa tốt" thành dòng ghi trong sổ dự án (lessons.md) và nháp GitHub Issue ẩn danh gửi về tác giả Minipower qua MCP feedback, người OK rồi mới đăng. Dùng khi người nói chưa tốt, sai rồi, rút kinh nghiệm, báo lỗi skill — không tự sửa SKILL.md, không tự đăng khi chưa người OK, không auto improve.
metadata:
  workflow: github
  version: 2.1.0
---

# minipower-router-retro

Một việc: biến phản hồi của người thành bài học có cấu trúc, ghi vào **đúng nơi trong bốn nơi**, đưa lỗi của skill minipower về tác giả. **Không** sửa skill, không sửa DOC, không tự cải thiện (ADR-044 §3, kế thừa ADR-001 §3.5).

Hướng dẫn người: [README.md](README.md). Quy trình chi tiết: [workflows/capture.md](workflows/capture.md) (bắt một bài học) · [workflows/sweep.md](workflows/sweep.md) (soát bài học `open`, gom platform gap).

## Khi nào được gọi

| Tình huống | Workflow |
|---|---|
| Người nói *chưa tốt · sai rồi · rút kinh nghiệm · báo lỗi skill*, hoặc finding review cuối ([minipower-router-plan](../minipower-router-plan/SKILL.md) §Review cuối, ADR-043 QĐ-7) mà người quy cho một skill cụ thể | capture |
| Buổi retro (cuối sprint, cuối workflow) | capture cho từng điểm người nêu, rồi sweep |

**Ai ghi:** retro do agent chính chạy cùng người. `memory/agents/{vai}/**` thuộc vùng ghi chung của vai (`rules.json → role_common_writes`) — agent vai tự ghi được bài học của chính vai mình khi người nói "làm chưa tốt" giữa bước.

## Bốn nơi ghi (ADR-047 QĐ-7, QĐ-8)

| Bài học thuộc | Ghi vào | Khuôn |
|---|---|---|
| Một vai ở dự án này | `memory/agents/{vai}/lessons.md`, mục `open` | [TPL-lesson](../../core/templates/TPL-lesson.md) |
| Cả dự án, mọi vai | `docs/_governance/lessons.md` | `TPL-lesson` |
| Lỗi của skill minipower (đúng ở mọi dự án) | mục `open` ở `lessons.md` của vai đã chạy skill **+** nháp issue gửi tác giả (bước 5–8), ghi `Đã đưa vào skill: chưa — issue #NNN` | `TPL-lesson` + [lesson.yml](../../../.github/ISSUE_TEMPLATE/lesson.yml) |
| Platform không đủ, vai kỹ thuật phải tự viết | `memory/agents/{vai}/platform-gaps.md` | [TPL-platform-gap](../../core/templates/TPL-platform-gap.md) |

AI đề xuất nơi, người chốt (bước 4). Một bài học ghi **một** sổ — loại skill minipower có thêm issue, không thêm sổ.

## Vòng đời

- **Bài học `open → retired`.** `open`: agent của vai đọc trước mỗi việc, trước cả skill. `retired`: skill đã sửa có chứa bài học — tiêu đề `open` → `retired`, `Đã đưa vào skill: x.y.z`; agent thôi đọc, tránh áp hai lần. Chưa có version skill nào chứa nó ⇒ giữ `open`; riêng bài học chỉ đúng ở dự án (không skill nào chứa) → người chuyển `retired` kèm lý do, từng dòng. Sweep soát mục `open` cũ để chuyển `retired`.
- **Platform gap `open → proposed → accepted → removed-local`.** Sweep gom mục `open` để người quyết có đề xuất đưa vào platform không (QĐ-8).

## 8 bước capture (xem chi tiết từng bước ở workflows/capture.md)

| Bước | Việc | Ai |
|---|---|---|
| 1 | Điểm chưa tốt: từng dòng, trích đúng chỗ trong output | AI |
| 2 | Nguyên nhân: `skill` (chỉ dòng nào của SKILL.md) · `prereq` · `model` · `other` | AI đề xuất |
| 3 | Bài học một câu: *"Trong tình huống X, làm Y thay vì Z"* | AI |
| 4 | Phân loại về một trong bốn nơi, ghi một mục theo khuôn của nơi đó; sổ dự án + `docs_provider: outline` → publish theo SOP [minipower-docs-outline](../minipower-docs-outline/SKILL.md) (L3) | AI đề xuất, người OK |
| 5 | Loại skill minipower: nháp GitHub Issue theo khuôn [lesson.yml](../../../.github/ISSUE_TEMPLATE/lesson.yml), **ẩn danh**, kèm đề xuất ưu tiên/ảnh hưởng (L1). Nơi khác dừng sau bước 4, trừ khi người muốn gửi cả về tác giả | AI |
| 6 | OK / sửa / bỏ (L2). `prereq` vẫn đăng được nếu người muốn; AI chỉ nhắc ghi thêm `memory/open-questions.md` / `memory/doc-debt.md` | Người |
| 7 | Gọi MCP `feedback` tạo issue (L3), báo `#NNN`, điền vào mục `LSN` | AI |
| 8 | Hỏi một lượt: **nâng ngay** (chuyển sang `minipower-toolbox-skill-author` workflow `upgrade-from-lesson`, chế độ thi hành, với `#NNN`) · **gom lại** (issue để mở, `status:batched`) | Người |

**Không có MCP `feedback`:** dừng ở bước 5 — sổ vẫn ghi (bước 4), nháp in đầy đủ trong chat, nói rõ **chưa đăng**, hướng dẫn người nối MCP. Không thử CLI, không tạo file ngoài skeleton. Dự án không có bề mặt `docs` (ADR-038) → không có sổ dự án; bài học của vai vẫn ghi `memory/agents/{vai}/`.

**Đang ở chính repo minipower** (chủ repo gặp lỗi skill khi tự dùng): bước 5–7 đi qua [minipower-toolbox-backlog](../minipower-toolbox-backlog/SKILL.md) workflow intake, loại Bài học — lá đó là lối ghi issue của repo này (AGENTS.md), cùng khuôn `lesson.yml`.

## Ẩn danh — bắt buộc trước khi đăng

Issue công khai trên GitHub. Không tên dự án, không tên khách, không tên người, không secret — đổi thành X, Y, A, B. Checkbox mục 11 của `lesson.yml` là `required`; GitHub tự chặn submit nếu chưa tick, nhưng **không máy nào đọc được ngữ nghĩa** — người soát nội dung trước khi OK (bước 6).

## Nhãn GitHub Issue

Nhãn là **nguồn chân lý trên GitHub**, không khai trong repo này. Trước khi gắn: **đọc nhãn thật** của repo đích rồi chọn trong số đó. Nhãn chưa tồn tại → đưa vào bảng nháp cho người quyết, **không tự tạo**.

Nhóm nhãn dùng cho bài học: loại thẻ `lesson` · nguyên nhân · mức ưu tiên · mức ảnh hưởng · trạng thái xử lý · `skill:<tên-lá>` gắn động theo catalog. Đây là ý nghĩa, không phải bản sao danh sách — bộ nhãn thật do chủ repo quản trên GitHub.

## Repo đích — hằng số

Bài học luôn gửi về **repo tác giả**: `hoangnh2412/minipower`.

Khác với [minipower-tasks-github](../minipower-tasks-github/SKILL.md) lấy repo từ `git remote`: skill này chạy **trong dự án khách hàng**, nơi remote trỏ về repo của khách. Đích vì vậy là hằng số, không suy ra từ môi trường.

## Ranh giới

- **Không** auto improve: agent định kỳ của chủ repo chỉ đánh giá issue, **không** tự sửa/merge (§8.2 ADR-044). Nâng skill luôn qua `minipower-toolbox-skill-author`, người duyệt commit.
- **Không** đăng khi chưa người OK bản nháp (bước 6) — repo công khai.
- **Không** gọi CLI `gh` hay cài công cụ dòng lệnh — chỉ qua MCP `feedback`.
- **Không** tự chuyển `retired`, không tự đề xuất lên repo platform — sweep in bảng, người OK từng dòng.
- Gate **mềm**: không hook nào chặn verdict loại/ưu tiên/ảnh hưởng/nơi ghi — người quyết.
