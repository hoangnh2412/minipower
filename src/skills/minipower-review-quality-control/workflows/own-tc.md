# own-tc — test case

Vai chủ `quality-control` · artifact: `docs/*/*/tc.md` (DOC-16 — chiến lược + test case `{MOD}-TC-NNN`).

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `mỗi-ac-có-test-tự-động` | Mỗi AC Must có ≥ 1 TC trỏ về; mỗi TC có test tự động trong `autotest/` (đường dẫn / tên test ghi ở TC); ca không tự động được ghi lý do + đề xuất cách tự động hoá — không có ca "kiểm tay" | `doc_graph_coverage`: 100% AC Must có TC · `doc_graph_orphans`: 0 TC mồ côi · đếm TC thiếu đường dẫn test = 0 | phải sửa |
| `ca-âm-ca-biên` | Bên cạnh ca thường, mỗi AC có ca âm (sai quyền, dữ liệu không hợp lệ, trạng thái không cho phép) và ca biên (min / max, rỗng, giới hạn phân trang) | ma trận truy vết DOC-16 § 4 — đếm AC chỉ có ca thường = 0 | phải sửa |

Góp ý điển hình: `HSO-AC-005` chỉ có ca duyệt thành công · TC ghi "kiểm thủ công trên UI" · TC không trỏ test nào trong `autotest/`.
