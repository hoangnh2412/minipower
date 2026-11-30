# own-adr — ADR

Vai chủ `solution-architect` · artifact: `docs/_shared/adr/**` (DOC-09).

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `adr-đủ-header` | Header đủ (Context · Options · Decision · Consequences); quyết định có phương án bị loại và lý do; không sửa ADR `Accepted` — viết ADR mới thay thế; lệch convention / platform (Jarvis, `@platform/core`) có ADR; **người không chuyên đọc hiểu** Bối cảnh · Quyết định · Lý do · Hệ quả — đoạn chuyên sâu kỹ thuật có nhãn `[Kỹ thuật]` | đọc từng ADR · `git log` file ADR `Accepted` không có sửa nội dung sau ngày chấp nhận | phải sửa |

Góp ý điển hình: sửa ADR cũ thay vì ADR mới · quyết định không có phương án bị loại · Lý do / Hệ quả chỉ người kỹ thuật hiểu, không có nhãn `[Kỹ thuật]`.

Dự án có convention riêng (`docs/_governance/`) thì soát thêm theo file đó, không thay bảng này.
