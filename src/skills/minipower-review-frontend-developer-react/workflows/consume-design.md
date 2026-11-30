# consume-design — prototype hiện thực được bằng kit

Vai tiêu thụ `frontend-developer` · artifact: `design/**` (viết bởi `designer`, DOC-19) · check: **hiện thực được bằng kit**. Bàn giao `designer` → `frontend-developer` (prototype đã duyệt), chưa mang mã H.

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Mỗi màn map được vào page kit (danh sách / form / chi tiết) hoặc component kit; thành phần ngoài kit được đánh dấu để quyết tự viết hay báo SA / Designer | DOC-19 § Danh sách màn hình ↔ page / component của `@platform/core` | phải sửa |
| 2 | Tuỳ biến trên page kit đi được qua slot / callback / controlled — không đòi sửa source page của kit | đối chiếu tương tác với hợp đồng page ([minipower-frontend-customization-react](../../minipower-frontend-customization-react/README.md)) | phải sửa |
| 3 | Trường form có ràng buộc (bắt buộc, độ dài, định dạng) đủ để dựng schema, khớp FR / API | đọc từng form | nên sửa |
| 4 | Điều hướng, menu và thao tác ẩn theo quyền ghi rõ | DOC-19 § Luồng điều hướng | nên sửa |

Không soát lại ở đây: design system, trạng thái màn hình, responsive, accessibility — tiêu chí vai chủ của `designer`; đúng luồng UC — vai tiêu thụ `business-analyst`.
