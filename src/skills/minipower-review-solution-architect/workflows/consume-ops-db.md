# consume-ops-db — `ops/db/` khớp chiến lược

Vai tiêu thụ `solution-architect` · artifact: `ops/db/**` (viết bởi `devsecops`) · check: **khớp chiến lược**. Không phải boundary H.

Đủ để làm tiếp chưa:

| # | Soát gì | Cách kiểm | Mức mặc định |
|---|---|---|---|
| 1 | Mỗi job retention / rotate (`ops/db/jobs/`) trỏ mục chiến lược và đúng thông số (thời hạn, archive hay xoá) | header job ↔ `docs/_shared/db/retention-rotation.md` | phải sửa |
| 2 | Script index online / bảo trì partition (`ops/db/scripts/`) khớp chiến lược index / partition | đối chiếu `physical-design.md` · `partition-sharding.md` | phải sửa |
| 3 | Thay đổi ngoài chiến lược (sự cố khẩn) có mục `memory/doc-debt.md` để SA cập nhật chiến lược sau | tìm mục nợ trỏ script / job | nên sửa |

Không soát lại ở đây: script có rollback, restore đã kiểm — tiêu chí vai chủ của `devsecops`.
