# consume-tc — test case chạy được trên API

Vai tiêu thụ `backend-developer` · artifact: `docs/*/*/tc.md` (viết bởi `quality-control`) · check: **test chạy được trên API**. Không phải boundary H.

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | TC mức API nêu endpoint + payload + kết quả kỳ vọng (HTTP status, `code` lỗi) khớp DOC-12 | đối chiếu từng TC với endpoint trong slice | phải sửa |
| 2 | Dữ liệu tiền điều kiện tạo được qua API / seed có sẵn — không đòi endpoint ngoài slice | tìm bước tiền điều kiện không có đường API | nên sửa |
| 3 | Tài khoản, tenant, quyền của ca test ghi rõ (tenant lấy từ phiên, không từ body) | đọc phần dữ liệu / môi trường của TC | nên sửa |
| 4 | TC không đòi hành vi ngoài FR / API đã chốt — cần thì góp ý cho BA / SA trước | đối chiếu kỳ vọng với FR | ghi chú |

Không soát lại ở đây: TC trỏ AC, ca âm / biên, test chạy trong CI — tiêu chí vai chủ của `quality-control`; đúng nghiệp vụ — vai tiêu thụ `business-analyst`.
