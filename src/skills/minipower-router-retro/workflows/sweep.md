# Sweep — soát bài học `open`, gom platform gap

Chạy ở buổi retro, sau capture; hoặc khi người gọi "soát bài học". Agent chính chạy cùng người. Chỉ đổi trạng thái mục trong sổ — không sửa skill, không sửa code, không đăng gì ra ngoài.

## Phần A — Bài học `open` → `retired` (QĐ-7)

1. Liệt kê mục `open` ở mọi `memory/agents/*/lessons.md` và ở `docs/_governance/lessons.md`.
2. Với mỗi mục, đọc `Skill liên quan: {lá} {version}`, rồi đọc `metadata.version` + `CHANGELOG.md` của lá đó trong bản đang cài:
   - Dòng `Đã đưa vào skill: chưa — issue #NNN` và CHANGELOG có mục version mới hơn nhắc `#NNN` → đề xuất `retired`, version = version của mục CHANGELOG đó.
   - Không có số issue → chỉ đề xuất khi CHANGELOG hoặc SKILL.md bản mới nói rõ đúng luật ở dòng `Làm đúng`; kèm trích dẫn. Không chắc → giữ `open`.
   - Lá không còn trong catalog (đổi tên, gộp) → hỏi người, không đoán.
   - Bài học chỉ đúng ở dự án này (không gắn lỗi skill — không skill nào sẽ chứa nó) → không đề xuất theo version; đưa vào bảng riêng ở bước 3.
3. In một bảng đề xuất: `LSN` · sổ · lá · version cũ → mới · bằng chứng (dòng CHANGELOG / SKILL.md). Người OK từng dòng hoặc cả bảng.
   Bảng riêng cho bài học chỉ đúng ở dự án: `LSN` · sổ · ngày · `Làm đúng`. Hỏi người **từng dòng**: chuyển `retired` (người nêu lý do — vd đã thành quy ước trong `docs/_governance/`, tình huống không còn) hay giữ `open`. AI không tự điền lý do, không OK cả bảng một lần — để mục không nằm `open` mãi mà không ai soát.
4. Mục được OK: tiêu đề `· open` → `· retired`; `Đã đưa vào skill: x.y.z`, hoặc với bài học chỉ đúng ở dự án `Đã đưa vào skill: không — chỉ dự án: {lý do người nêu}`. Không xoá mục — lịch sử ở lại; agent thôi đọc vì đã `retired`.

## Phần B — Gom platform gap (QĐ-8)

1. Đọc mục `open` ở mọi `memory/agents/*/platform-gaps.md` (PM cũng đọc được các file này — `rules.json → roles[project-manager].reads`).
2. Gom theo platform (Jarvis, `@platform/core`, …): mỗi dòng `PG` · vai · Cần · Đã tự viết · Đề xuất cho platform. Cùng một năng lực thiếu ở nhiều vai → gộp một dòng, ghi đủ các `PG`.
3. Người quyết từng dòng:
   - **Đề xuất lên platform** → tiêu đề đổi sang `proposed`, dòng `Trạng thái` nối thêm `→ proposed (retro YYYY-MM-DD)`. Việc gửi đề xuất sang repo platform do người làm — retro không mở issue / MR ở repo platform.
   - **Giữ** → để `open`; người nêu lý do thì ghi kèm.
4. Bước sau chỉ ghi khi có thật, không đoán trước: `accepted (platform x.y)` khi platform ra bản có năng lực đó · `removed-local` khi vai đã gỡ code tự viết, dùng bản của platform.

Bảng gom phần B là đầu vào cho báo cáo của PM.
