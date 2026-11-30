# consume-fr-nfr — FR + NFR feature khả thi

Vai tiêu thụ `solution-architect` · artifact: `docs/*/*/fr.md` · `docs/*/*/nfr.md` (viết bởi `business-analyst`) · check: **khả thi**. Boundary **H2** — input tối thiểu: DOC-06 + DOC-13 draft theo module thiết kế (FR Must + NFR theo chức năng), [handoff](../../../../contracts/handoff.md).

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Đủ input H2 cho module đang thiết kế: FR Must + NFR feature có mặt; phần thiếu ghi `TBD` kèm tên module + DOC, không chờ SRS hoàn chỉnh | `doc_graph_search` theo module · đếm FR Must | phải sửa |
| 2 | NFR feature có con số + đơn vị đủ để chọn cơ chế (tải, độ trễ, thời hạn lưu, số người dùng đồng thời) | đọc từng NFR | phải sửa |
| 3 | FR hiện thực được trên platform (Jarvis, `@platform/core`) với chi phí hợp lý, hoặc nêu rõ phần cần ngoài platform; không hai FR đòi điều trái nhau | đối chiếu năng lực platform · đọc chéo FR cùng module | nên sửa |
| 4 | Hệ thống ngoài cần tích hợp và loại dữ liệu nhạy cảm được nêu đủ để thiết kế | đọc FR / NFR / BR | nên sửa |

Không soát lại ở đây: ID, trace, AC đo được, priority — tiêu chí vai chủ của `business-analyst`.
