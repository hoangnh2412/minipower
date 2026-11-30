# consume-sad-nfr — SAD + NFR xuyên hệ thống + API triển khai, vận hành được, bảo mật đúng thiết kế

Vai tiêu thụ `devsecops` · artifact: `docs/_shared/sad/**` · `docs/*/*/sad.md` · `docs/_shared/nfr/**` · `docs/_shared/api/**` (viết bởi `solution-architect`) · check: **triển khai + vận hành được; bảo mật thiết kế**. Bàn giao `solution-architect` → `devsecops` (kiến trúc triển khai + NFR xuyên hệ thống), chưa mang mã H — [handoff](../../../../contracts/handoff.md).

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Góc nhìn triển khai (DOC-08 § 4.4) đủ để dựng hạ tầng: môi trường, node / container, mạng, phụ thuộc ngoài, cách scale | đọc § 4.4, liệt kê thứ phải tự đoán = 0 | phải sửa |
| 2 | RTO / RPO và thời hạn lưu có mặt để lập backup / restore | đọc DOC-13 § 3.2 | phải sửa |
| 3 | NFR khả dụng / hiệu năng có con số dùng làm ngưỡng giám sát (SLO, độ trễ p95, tỉ lệ lỗi) | đọc DOC-13 § 3.1 · § 3.2 | nên sửa |
| 4 | Yêu cầu tuân thủ khi vận hành (mã hoá lưu trữ, nhật ký truy cập, vùng đặt dữ liệu) nêu rõ | đọc DOC-13 § 3.3 · § 3.6 | nên sửa |

Bảo mật của thiết kế: chạy kèm tiêu chí `bảo-mật-thiết-kế` ở [own-security-design.md](own-security-design.md) cho các artifact trên — artifact do `solution-architect` viết nên DevSecOps chỉ được giao ở vai tiêu thụ; tiêu chí vẫn sống một chỗ (không chép sang đây). View nhất quán, cơ chế đáp ứng NFR — tiêu chí vai chủ của `solution-architect`.
