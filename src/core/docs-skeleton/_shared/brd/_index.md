---
kind: doc-index
title: Tài liệu Yêu cầu Nghiệp vụ (BRD)
writer_default: business-analyst
sections:
  - file: 01-kiem-soat-tai-lieu.md
    title: Kiểm soát tài liệu
    status: todo
  - file: 02-tom-tat-dieu-hanh.md
    title: Tóm tắt điều hành
    status: todo
  - file: 03-muc-tieu-nghiep-vu.md
    title: Mục tiêu nghiệp vụ
    status: todo
  - file: 04-pham-vi.md
    title: Phạm vi
    status: todo
  - file: 05-hien-trang-as-is-tom-tat.md
    title: Hiện trạng (AS-IS) — tóm tắt
    status: todo
  - file: 05a-luong-as-is.md
    title: 5a. Luồng nghiệp vụ hiện tại (AS-IS)
    status: todo
  - file: 06-tuong-lai-to-be-tom-tat.md
    title: Tương lai (TO-BE) — tóm tắt
    status: todo
  - file: 06a-luong-to-be.md
    title: 6a. Luồng nghiệp vụ mới (TO-BE)
    writer: solution-architect
    status: todo
  - file: 07-yeu-cau-nghiep-vu.md
    title: Yêu cầu nghiệp vụ
    status: todo
  - file: 07a-danh-muc-brq.md
    title: 7a. Danh mục yêu cầu nghiệp vụ (BRQ)
    status: todo
  - file: 08-quy-tac-nghiep-vu-tham-chieu.md
    title: Quy tắc nghiệp vụ (tham chiếu)
    status: todo
  - file: 09-rang-buoc.md
    title: Ràng buộc
    status: todo
  - file: 10-gia-dinh.md
    title: Giả định
    status: todo
  - file: 11-phu-thuoc.md
    title: Phụ thuộc
    status: todo
  - file: 12-thuat-ngu.md
    title: Thuật ngữ
    status: todo
  - file: 13-phe-duyet.md
    title: Phê duyệt
    status: todo
---

# Tài liệu Yêu cầu Nghiệp vụ (BRD) — đầu mục

Đầu mục của tài liệu này — PM ghi, các vai viết nội dung từng mục (khuôn `TPL-doc-index`).
Mỗi mục một file `NN-slug.md` cạnh file này; mục chưa gán `writer` thì vai `writer_default` viết.
Khung nội dung từng mục: `DOC-03-brd.md` trong thư mục templates của minipower.

File mục **không khai `id`** ở frontmatter (#44 F7) — khai rồi thì bảng `BRQ-*` và sơ đồ `BPM-*`
trong thân bài không được tính là khai. Một mục cần nhiều file thì dùng hậu tố chữ (`05a`, `05b`…),
không tạo thư mục con.

Sơ đồ AS-IS (`05a`) do business-analyst vẽ, TO-BE (`06a`) do solution-architect vẽ (#44 F10) —
`writer` của mục ở file này là đủ: `role-write-guard` tra `_index.md` cho mục dưới folder tài liệu,
không tra `roles[].writes`.
