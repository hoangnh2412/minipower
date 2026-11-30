# own-sad — SAD: view và component

Vai chủ `solution-architect` · artifact: `docs/_shared/sad/**` · `docs/*/*/sad.md` phần component (DOC-08).

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `view-4+1-nhất-quán` | Đủ 4+1 view (logic · tiến trình · phát triển · vật lý / triển khai · kịch bản) và nhất quán: cùng component cùng tên ở mọi view, kịch bản +1 chạy qua đúng component; mỗi NFR DOC-13 có cơ chế đáp ứng (có chỗ đứng trong kiến trúc) | đối chiếu DOC-08 § 4.1–4.5 · đếm NFR không có cơ chế = 0 | phải sửa |
| `component-trace-fr` | Mỗi component (`{MOD}-CMP-NNN`) trỏ FR; mỗi FR Must ≥ 1 component; không component mồ côi | `doc_graph_coverage` · `doc_graph_orphans` · `doc_graph_chain` FR → CMP | phải sửa |

Góp ý điển hình: component không trace FR · NFR không ai chịu · view triển khai dùng tên khác view logic.

Không soát ở đây: ArchUnit / layer C# — phần của `backend-developer` (`đúng-layer`). ADR → [own-adr.md](own-adr.md) · ERD → [own-erd.md](own-erd.md) · API → [own-api.md](own-api.md).
