# own-db-strategy — chiến lược dữ liệu

Vai chủ `solution-architect` · artifact: `docs/_shared/db/**` (`physical-design.md` · `partition-sharding.md` · `retention-rotation.md` · `query-tuning.md`).

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `index-partition-có-lý-do` | Mỗi bảng lớn có chiến lược index (cột, loại, truy vấn nóng nó phục vụ); partition / sharding có lý do (khối lượng, tốc độ tăng); sharding hay đổi chiến lược partition có ADR | đếm bảng lớn thiếu chiến lược = 0 · đối chiếu `query-tuning.md` · `docs/_shared/adr/` | phải sửa |
| `retention-trỏ-nfr` | Mỗi chính sách lưu / archive / xoá trỏ NFR nguồn (vd `HSO-NFR-003` "lưu 5 năm theo luật"); NFR có thời hạn lưu thì có chính sách | `doc_graph_chain` NFR → `retention-rotation.md` | phải sửa |

Góp ý điển hình: bảng `ho_so` hàng chục triệu dòng không có chiến lược index · retention "xoá sau 2 năm" không trỏ NFR nào.
