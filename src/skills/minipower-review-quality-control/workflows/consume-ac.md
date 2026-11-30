# consume-ac — AC tự động hoá được

Vai tiêu thụ `quality-control` · artifact: `docs/*/*/ac.md` (viết bởi `business-analyst`) · check: **tự động hoá được**. Boundary **H5** — input tối thiểu: DOC-07 AC của module (+ DOC-16 do QC tự viết), [handoff](../../../../contracts/handoff.md).

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | AC Must của module có mặt đủ để lập TC; thiếu → ghi tên module + AC | `doc_graph_search` theo module · đếm AC Must | phải sửa |
| 2 | Tiền điều kiện (Given) dựng được bằng dữ liệu test qua API / seed — không cần thao tác tay ngoài hệ thống | đọc Given từng AC | phải sửa |
| 3 | Kết quả (Then) quan sát được qua API, UI hoặc DB — không phụ thuộc phán đoán của người ("hiển thị đẹp") | đọc Then từng AC | phải sửa |
| 4 | Thời gian, ngẫu nhiên, dịch vụ ngoài trong AC điều khiển / giả lập được (giờ hệ thống, cổng thanh toán sandbox) | đọc AC có mốc thời gian / tích hợp | nên sửa |

Không soát lại ở đây: Given / When / Then đủ, ngưỡng đo được — tiêu chí vai chủ của `business-analyst`.
