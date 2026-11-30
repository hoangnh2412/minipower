# consume-nfr-shared — NFR xuyên hệ thống đủ cho nghiệp vụ

Vai tiêu thụ `business-analyst` · artifact: `docs/_shared/nfr/**` (viết bởi `solution-architect`, DOC-13 phần xuyên hệ thống) · check: **đủ cho nghiệp vụ**. Không phải boundary H.

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | NFR feature (`docs/*/*/nfr.md`) cần nền chung — thời hạn lưu theo luật, số người dùng đồng thời, giờ hoạt động — có NFR xuyên hệ thống đáp ứng hoặc trỏ tới | `doc_graph_chain` NFR feature → NFR chung | phải sửa |
| 2 | Ràng buộc pháp lý / tuân thủ của nghiệp vụ (lưu trữ, dữ liệu cá nhân) có mặt | đối chiếu BRD, NFR feature | phải sửa |
| 3 | Con số NFR chung không thấp hơn điều đã cam kết với khách (BRD, phạm vi đã ký) | đối chiếu `docs/_shared/brd/` · `docs/_shared/presales/` | nên sửa |

Không soát lại ở đây: cơ chế kiến trúc đáp ứng NFR — tiêu chí vai chủ của `solution-architect`.
