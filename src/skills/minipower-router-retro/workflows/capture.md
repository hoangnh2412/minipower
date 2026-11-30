# Capture — 8 bước bắt bài học

Chạy khi kích hoạt (xem [SKILL.md § Khi nào được gọi](../SKILL.md#khi-nào-được-gọi)). Không mở workflow nào khác trong lúc chạy (trừ intake của backlog ở bước 5 khi đang ở repo minipower) — việc này không sửa skill, không sửa DOC. Soát bài học `open` cũ và gom platform gap: [sweep.md](sweep.md).

## Bước 1 — Điểm chưa tốt

Trích đúng chỗ trong output đã sinh ra: dòng nào, file nào, hoặc câu nào của SKILL.md/README.md/workflow mâu thuẫn với kết quả thật. Không diễn giải chung ("chưa tốt" → phải cụ thể **cái gì** sai).

## Bước 2 — Nguyên nhân (AI đề xuất, không tự chốt)

| Loại | Khi nào |
|---|---|
| `skill` | SKILL.md/README.md/workflow/template của lá đó viết sai, thiếu, hoặc tự mâu thuẫn |
| `prereq` | Dự án thiếu tiền đề (DOC chưa có, profile chưa khai) — skill không có gì sai |
| `model` | Model hiểu sai yêu cầu, bỏ qua luật đã viết đúng trong skill |
| `other` | Không rõ, hoặc nguyên nhân khác ba loại trên |

Nêu rõ **dòng nào** của SKILL.md nếu chọn `skill` — không nói mơ hồ "skill viết chưa đủ rõ".

## Bước 3 — Bài học một câu

Khuôn cố định: *"Trong tình huống X, làm Y thay vì Z."* Không viết thành đoạn dài.

## Bước 4 — Phân loại và ghi sổ (AI đề xuất, người OK)

### 4a. Phân loại về một trong bốn nơi

| Bài học thuộc | Dấu hiệu | Ghi vào |
|---|---|---|
| Một vai ở dự án này | Cách làm riêng của vai ở dự án này; skill không sai | `memory/agents/{vai}/lessons.md` |
| Cả dự án, mọi vai | Quy ước chung dự án, vai nào cũng phải biết | `docs/_governance/lessons.md` |
| Lỗi của skill minipower | Nguyên nhân `skill` (bước 2), đúng ở mọi dự án | `memory/agents/{vai}/lessons.md` của vai đã chạy skill, rồi đi tiếp bước 5 |
| Platform không đủ | Vai kỹ thuật phải tự viết vì platform (Jarvis, `@platform/core`, …) chưa có năng lực | `memory/agents/{vai}/platform-gaps.md` |

Nói ra nơi mình chọn và vì sao, một dòng. Người chốt. Không rõ vai nào gặp → hỏi, không đoán. Một bài học ghi **một** sổ.

### 4b. Ghi mục

1. Mở sổ của nơi đã chốt. Sổ của vai chưa có → tạo file khi ghi lần đầu (init không tạo sẵn). Dự án không có bề mặt `docs` (ADR-038) → không có sổ dự án: báo người, người chọn ghi sổ của vai hay bỏ ghi.
2. Số tiếp theo = số lớn nhất đang có trong sổ đó + 1 (`LSN-NNN` cho bài học, `PG-NNN` cho platform gap).
3. Bài học — khuôn `TPL-lesson`, mới nhất lên trên: tiêu đề `## LSN-NNN · {ngày hôm nay} · open` · `Bối cảnh` (việc đang làm) · `Sai` (điểm chưa tốt, bước 1) · `Làm đúng` (bài học, bước 3) · `Skill liên quan: tên-lá version` (đọc `metadata.version` catalog) · `Đã đưa vào skill: chưa`. Loại (bước 2) đi vào nháp issue (bước 5).
4. Platform gap — khuôn `TPL-platform-gap`: tiêu đề `## PG-NNN · {ngày hôm nay} · open` · `Cần` · `Platform` (tên + version) · `Đã tự viết` (đường dẫn, có comment `shortcut:`) · `Đề xuất cho platform` · `Trạng thái: open`.
5. Gặp tình huống giống mục đã có trong sổ → cập nhật mục cũ, không mở mục mới.
6. Giữ **ngữ cảnh thật** — không cần ẩn danh ở bước này.
7. Sổ dự án + `memory/profile.json.docs_provider == "outline"` → publish theo SOP [minipower-docs-outline](../../minipower-docs-outline/SKILL.md) (L3, cần người OK riêng cho hành động publish).

Nơi khác loại skill minipower → dừng ở đây, trừ khi người muốn gửi cả về tác giả (không loại nào bị cấm đăng).

## Bước 5 — Nháp GitHub Issue (ẩn danh)

Đang ở chính repo minipower → soạn qua [minipower-toolbox-backlog](../../minipower-toolbox-backlog/SKILL.md) workflow intake, loại Bài học, thay cho bước 5–7 dưới đây; xong quay lại điền `#NNN` vào mục `LSN` (bước 7 ý 3).

Điền đủ 11 trường theo [lesson.yml](../../../../.github/ISSUE_TEMPLATE/lesson.yml), in ra chat dạng bảng hoặc khối text để người đọc trước khi đăng:

1. Bối cảnh — loại dự án, agent / loại việc đang dùng, stack
2. Công việc — yêu cầu gì, skill nào, input tóm tắt
3. Hiện tượng — trích đoạn đã ẩn danh
4. Nguyên nhân — dòng/mục cụ thể, hoặc "không rõ"
5. Giải pháp đề xuất — sửa gì, ở đâu + bài học
6. `Skill@version`
7. Loại (`kind:*`)
8. Ưu tiên — P1 artifact sai người không thấy ngay · P2 sai nhưng dễ thấy · P3 chỉ câu chữ
9. Mức ảnh hưởng — cao ≥2 loại việc/contract/hook · vừa một lá · thấp một workflow/provider
10. Phần ảnh hưởng — đường dẫn trong repo minipower, một dòng một mục
11. Checklist xác nhận ẩn danh

**Trước khi in nháp**, tự soát: còn tên dự án / khách / người / secret nào không — thay hết bằng X, Y, A, B.

## Bước 6 — Người duyệt (L2)

Người chọn: **OK** (qua bước 7) · **sửa** (quay lại bước 5 với góc sửa) · **bỏ** (dừng ở bước 4, không đăng — ghi `Đã đưa vào skill: chưa — không đăng (lý do)` vào mục `LSN`).

`prereq` vẫn đăng được nếu người muốn (không có luật cấm loại nào) — AI chỉ nhắc thêm: nên ghi nợ vào `memory/open-questions.md` hoặc `memory/doc-debt.md` song song, vì nguyên nhân nằm ở dự án, đăng issue không tự sửa việc đó.

## Bước 7 — Đăng (L3, chỉ qua MCP)

1. Không có namespace MCP `feedback` trong catalog → dừng, báo rõ **chưa đăng được**, hướng dẫn người thêm server MCP GitHub (trỏ `hoangnh2412/minipower` — xem `FEEDBACK.repo` trong `rules.json`), không thử `gh` CLI.
2. Có MCP → tạo issue bằng `lesson.yml`, nhãn mặc định `lesson` + `kind:*` + `priority:*` + `impact:*` theo nội dung đã duyệt + `skill:<tên-lá>` (động).
3. Báo số `#NNN` cho người, cập nhật mục `LSN` trong sổ đã ghi ở bước 4: `Đã đưa vào skill: chưa — issue #NNN`. Mục giữ `open` — agent của vai vẫn đọc tới khi skill nâng có chứa bài học (sweep chuyển `retired`).

## Bước 8 — Hỏi một lượt

> "Issue #NNN đã đăng. Anh muốn nâng skill ngay, hay gom lại cho đợt sau?"

- **Nâng ngay** → chuyển sang `minipower-toolbox-skill-author`, workflow `upgrade-from-lesson`, **chế độ thi hành**, mang `#NNN` sang.
- **Gom lại** → không làm gì thêm; issue giữ nhãn `status:batched`, chờ agent định kỳ của chủ repo đánh giá (chế độ **đánh giá**, không sửa file nào).
