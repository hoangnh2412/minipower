# own-monitoring — giám sát và cảnh báo

Vai chủ `devsecops` · artifact: `ops/monitoring/**` (dashboard Grafana, luật cảnh báo Prometheus, cấu hình thu log).

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `giám-sát-có-cảnh-báo` | Mỗi dịch vụ ≥ 1 luật cảnh báo (khả dụng, tỉ lệ lỗi, độ trễ); ngưỡng trỏ NFR; mỗi cảnh báo có người nhận + kênh và link runbook xử lý | đếm luật cảnh báo theo dịch vụ · đối chiếu ngưỡng với `docs/_shared/nfr/` · `minipower-ops-metrics` lấy panel thật | phải sửa |

Góp ý điển hình: dịch vụ worker không có cảnh báo nào · ngưỡng độ trễ 5 giây trong khi NFR ghi 2 giây · cảnh báo không trỏ runbook.
