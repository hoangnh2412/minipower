---
kind: doc-index
title: Tài liệu Kiến trúc Giải pháp (SAD)
writer_default: solution-architect
sections:
  - file: 01-pham-vi-ranh-gioi.md
    title: Phạm vi & ranh giới
    status: todo
  - file: 02-rang-buoc-kien-truc.md
    title: Ràng buộc kiến trúc
    status: todo
  - file: 03-boi-canh-phu-thuoc.md
    title: Bối cảnh & phụ thuộc
    status: todo
  - file: 04-mo-hinh-du-lieu.md
    title: Mô hình dữ liệu
    status: todo
  - file: 05-thanh-phan-trach-nhiem.md
    title: Thành phần & trách nhiệm
    status: todo
  - file: 06-luong-chay-chinh.md
    title: Luồng chạy chính
    status: todo
  - file: 07-giao-dien-lap-trinh.md
    title: Giao diện lập trình
    status: todo
  - file: 08-moi-quan-tam-xuyen-suot.md
    title: Mối quan tâm xuyên suốt
    status: todo
  - file: 09-dap-ung-yeu-cau-chat-luong.md
    title: Đáp ứng yêu cầu chất lượng
    status: todo
  - file: 10-quyet-dinh-rui-ro.md
    title: Quyết định & rủi ro
    status: todo
---

# Tài liệu Kiến trúc Giải pháp (SAD) — đầu mục

Đầu mục của tài liệu này — PM ghi, các vai viết nội dung từng mục (khuôn `TPL-doc-index`).
Mỗi mục một file `NN-slug.md` cạnh file này; mục chưa gán `writer` thì vai `writer_default` viết.
Khung nội dung từng mục: `DOC-08-sad.md` trong thư mục templates của minipower.

**Khung 10 mục là khung máy kiểm** (#45): `rules.json → document_frames.documents.sad` là nguồn chân
lý, `docgraph:check` đối chiếu `docs/{module}/sad.md` với nó (`doc-section-missing`). Mục 8 có **6
tiểu mục cố định** `8.1`–`8.6` nằm trong file mục 8; mục 9 **bắt buộc**, không phụ thuộc `nfr.md`.
Một mục cần nhiều file thì dùng hậu tố chữ (`04a`, `04b`…), không tạo thư mục con.

SAD mô tả hệ thống **đang là gì**: kế hoạch chuyển đổi, việc còn mở, lý do chọn phương án không viết
ở đây (xem khối đầu `DOC-08-sad.md`). Trace của component trỏ `{MOD}-FR-*`, **không** trỏ `{MOD}-BR-*`.
