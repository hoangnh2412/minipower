# consume-design — prototype đúng luồng UC

Vai tiêu thụ `business-analyst` · artifact: `design/**` (viết bởi `designer`, DOC-19) · check: **đúng luồng UC**. Không phải boundary H.

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Mỗi màn / luồng trỏ UC; thứ tự màn khớp luồng chính của UC | DOC-19 § Danh sách màn hình · § Luồng điều hướng ↔ `uc.md` | phải sửa |
| 2 | Luồng phụ / ngoại lệ của UC có chỗ trên prototype (nhánh, thông báo nghiệp vụ) | đếm luồng phụ của UC không có màn / nhánh = 0 | nên sửa |
| 3 | Vai nhìn thấy / làm được thao tác khớp BR phân quyền | đối chiếu `br.md` | phải sửa |
| 4 | Trường và nhãn đúng thuật ngữ nghiệp vụ, đủ trường FR đòi, không thêm chức năng ngoài FR | đối chiếu `fr.md` | nên sửa |

Không soát lại ở đây: design system, trạng thái màn hình, responsive, accessibility — tiêu chí vai chủ của `designer`.
