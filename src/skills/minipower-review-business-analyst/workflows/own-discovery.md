# own-discovery — gói khảo sát

Vai chủ `business-analyst` · artifact: `docs/_shared/vision/**` · `docs/_shared/stakeholder/**` · `docs/_shared/brd/**` (DOC-01 · DOC-02 · DOC-03), nguồn ở `assets/survey/` · `assets/meeting-note/` · `assets/links/`.

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `nguồn-có-thật` | Mỗi pain, mục tiêu, phạm vi trỏ nguồn có thật — biên bản `MTG-…`, link khách `LNK-…` (frontmatter `traces.derived_from`), kết quả khảo sát `assets/survey/`. Không có câu "khách muốn…" thiếu nguồn | `docgraph_impact(LNK-…)` / `docgraph_chain` từ artifact về nguồn · `npm run docgraph:links` (link trỏ không có trong `assets/links/`, artifact `approved` có link chưa snapshot) | phải sửa |
| `scope-không-nhảy-giải-pháp` | Phạm vi DOC-03 nói **nhu cầu**, không chọn giải pháp: không tên framework, màn hình, endpoint, bảng DB; ngoài phạm vi ghi rõ | đọc mục in / out scope của DOC-03, tìm tên công nghệ / thành phần kỹ thuật | phải sửa |

Góp ý điển hình: BRD ghi "dùng Kafka đồng bộ hồ sơ" · pain không có biên bản hay link nào · ngoài phạm vi để trống.

SRS theo feature → [own-requirements.md](own-requirements.md).
