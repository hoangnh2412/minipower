# own-requirements — BR · UC · FR · AC · NFR theo feature

Vai chủ `business-analyst` · artifact: `docs/*/*/{br,uc,fr,ac,nfr}.md` (DOC-04 · DOC-05 · DOC-06 · DOC-07 · DOC-13 phần feature).

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `id-đúng-hệ` | ID dạng `{MOD}-{loại}-NNN` (loại: UC · FR · BR · AC · NFR), mã module khớp folder, không trùng; frontmatter có `id` · `kind`; không tạo ID mới cho cùng một thứ (`HSO-FR-003b`) | `docgraph_check` 0 FAIL · `npm run docgraph:check` | phải sửa |
| `trace-uc-fr-ac` | Mỗi UC ≥ 1 FR, mỗi FR ≥ 1 AC, AC khai `traces` về FR; cross-ref bằng ID, không chép nội dung FR giữa module | `docgraph_coverage` · `docgraph_orphans` · `docgraph_chain` UC → FR → AC | phải sửa |
| `ac-đo-được` | Mỗi AC có Given / When / Then; Then có giá trị hoặc ngưỡng kiểm được, không từ mơ hồ ("nhanh", "dễ dùng", "hợp lý") | đọc từng AC · đếm AC thiếu Given / When / Then = 0 | phải sửa |
| `priority-đủ` | Mỗi FR có priority (Must / Should / Could / Won't) và người hưởng lợi — FR Must là input H2 / H3 | đếm FR thiếu priority = 0 | phải sửa |

Góp ý điển hình: `HSO-AC-011` "duyệt nhanh" không ngưỡng · FR không AC · cùng FR chép sang module khác thay vì trỏ ID.

Gói khảo sát → [own-discovery.md](own-discovery.md).
