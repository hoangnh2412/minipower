# consume-code — code testable

Vai tiêu thụ `quality-control` · artifact: `backend/**` · `frontend/**` · `mobile/**` (viết bởi vai DEV) · check: **testable**. Bàn giao vai DEV → `quality-control` (build trên môi trường test), chưa mang mã H.

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Phần tử UI cần thao tác có id ổn định (`data-testid` hoặc tương đương) — test không phải bám text / vị trí | tìm control trong màn của diff thiếu id | nên sửa |
| 2 | Có cách dựng dữ liệu test (seed, endpoint chỉ bật ở môi trường test) | đọc seed / cấu hình môi trường test | phải sửa |
| 3 | Phụ thuộc ngoài (email, thanh toán, lưu file) thay được bằng stub qua cấu hình ở môi trường test | đọc cấu hình DI / env của dịch vụ ngoài | nên sửa |
| 4 | Đồng hồ, sinh id, ngẫu nhiên đưa vào được từ test để chạy lặp lại cho cùng kết quả | tìm chỗ đọc giờ / sinh ngẫu nhiên trực tiếp trên luồng của AC | nên sửa |
| 5 | Lỗi trả `code` ổn định để test assert, không phải so chuỗi thông báo | gọi thử endpoint lỗi trên môi trường test | nên sửa |

Không soát lại ở đây: chất lượng code, layer, rủi ro production — tiêu chí vai chủ của vai DEV.
