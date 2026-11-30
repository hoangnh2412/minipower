# own-ops-db — script, job và backup CSDL

Vai chủ `devsecops` · artifact: `ops/db/**` (config · scripts · jobs · grants · health) · `ops/backup/**`.

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `script-db-có-rollback` | Mỗi script `ops/db/scripts/` có cặp `.rollback.sql`, đã chạy lên + lùi trên DB test; script xoá / đổi kiểu cột trên production có người duyệt | đếm script thiếu cặp rollback = 0 · chạy lên + lùi trên DB test | phải sửa |
| `restore-đã-kiểm` | Backup CSDL (`ops/db/jobs/`) và hệ thống (`ops/backup/`) có kịch bản thử restore; lần thử gần nhất trong kỳ thành công; thời gian restore đạt RTO / RPO của NFR | bản ghi lần thử restore · so RTO / RPO trong `docs/_shared/nfr/` | phải sửa |

Góp ý điển hình: `scripts/2026-12-01-xoa-ho-so-trung.sql` không có `.rollback.sql` · chưa thử restore lần nào trong quý.

Job / script có khớp chiến lược dữ liệu không do `solution-architect` soát (vai tiêu thụ `ops-db`).
