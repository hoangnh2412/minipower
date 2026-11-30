# consume-tc — test case đúng nghiệp vụ

Vai tiêu thụ `business-analyst` · artifact: `docs/*/*/tc.md` (viết bởi `quality-control`) · check: **đúng nghiệp vụ**. Không phải boundary H — đây là chiều ngược của H5.

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Kỳ vọng của TC khớp AC và BR nó dựa vào — giá trị, thông báo, trạng thái sau thao tác | `doc_graph_chain` AC → TC, đọc song song AC / BR / TC | phải sửa |
| 2 | Vai thực hiện và quyền trong TC đúng UC / BR phân quyền | đối chiếu actor của UC | phải sửa |
| 3 | Thứ tự bước không trái luồng UC; dữ liệu và thuật ngữ đúng nghiệp vụ của khách | đọc luồng chính / phụ của UC | nên sửa |

Không soát lại ở đây: TC trỏ AC, có test tự động, ca âm / biên — tiêu chí vai chủ của `quality-control`.
