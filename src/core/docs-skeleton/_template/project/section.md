---
kind: doc-section
---

# NN — {Tiêu đề mục}

> Khuôn **một mục** của tài liệu tầng dự án: `docs/_shared/<tài liệu>/NN-slug.md`. Copy file này, đổi tên theo dòng `file:` đã khai trong `_index.md` cạnh nó, rồi viết nội dung đúng **một** mục — đầu mục (tài liệu có mục nào, ai viết, hạn) thuộc `_index.md`, khung nội dung từng mục thuộc `DOC-NN-*.md` trong thư mục templates của minipower.
>
> **Một khuôn chung cho mọi mục của mọi DOC** (WRK-005 F11) — không có khuôn riêng theo từng DOC. Phần khung chung chốt ở đây; phần nội dung lấy từ DOC tương ứng.

## Khung chung — bốn điều cố định

1. **Frontmatter tối thiểu, không khai `id`.** File mục khai đúng `kind: doc-section`. Khai `id` thì `parser.js` coi cả file là artifact của ID đó và **chặn mọi ID khác loại** trong thân bài — mục BRD chứa bảng `BRQ-*`, mục khác chứa `BPM-*` / `LNK-*` sẽ mất sạch khỏi graph (#44 F7). `kind` ở đây là nhãn đọc cho người; file mục **không** vào bảng `doc_section` của docgraph — bảng đó sinh từ `sections[]` của `_index.md`.
2. **Tiêu đề `# NN — {Tiêu đề}`.** `NN` khớp tiền tố tên file, `{Tiêu đề}` khớp `title` của dòng tương ứng trong `_index.md`. Heading con trong mục dùng `##` trở xuống.
3. **`writer` lấy từ `_index.md`, không khai lại.** Ai viết mục này, hạn, trạng thái (`todo` | `writing` | `done`) đều nằm ở `_index.md` — khai lại ở đây là hai nguồn chân lý, sửa một chỗ quên chỗ kia. Mục chưa có dòng trong `sections[]` ⇒ chưa ai được ghi, nhắc PM thêm dòng trước.
4. **Mục cần nhiều file thì dùng hậu tố chữ, không thư mục con.** `05a-luong-as-is.md` · `05b-…` nằm cạnh `05-…`, mỗi file **một dòng riêng** trong `_index.md`. Thư mục con dưới `docs/_shared/<tài liệu>/` không phải cấu trúc hợp lệ.

## Nội dung mục

_(điền — chỉ phần thuộc mục này. Bảng, sơ đồ, ID khai ở ô đầu bảng theo quy ước `docgraph`;
cross-ref sang mục khác bằng ID, không chép nội dung.)_
