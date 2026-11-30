# consume-db — chiến lược dữ liệu thực thi được

Vai tiêu thụ `devsecops` · artifact: `docs/_shared/db/**` (viết bởi `solution-architect`) · check: **thực thi được**. Bàn giao chiến lược DB `solution-architect` → `devsecops`, chưa mang mã H.

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Chiến lược index / partition / retention có thông số thực thi được: bảng, cột, lịch, ngưỡng — không "định kỳ dọn dữ liệu cũ" | đọc từng mục, viết thử job / script không phải đoán thông số | phải sửa |
| 2 | Chiến lược chạy được trên engine + phiên bản DB đang dùng (partition khai báo, index online có trên bản đó) | đối chiếu phiên bản DB các môi trường | nên sửa |
| 3 | Thao tác nặng (index online, rebuild, bảo trì partition) có cửa sổ chạy / giới hạn tải, hoặc để DevSecOps đề xuất theo số liệu vận hành | đọc mục thao tác nặng | nên sửa |

Không soát lại ở đây: lý do index / partition, retention trỏ NFR — tiêu chí vai chủ của `solution-architect`.
