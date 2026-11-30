# own-autotest — code test tự động

Vai chủ `quality-control` · artifact: `autotest/**` (test API, UI, hiệu năng) + job test trong pipeline.

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `test-chạy-trong-ci` | Mỗi test tự động chạy trong pipeline (không chỉ chạy tay trên máy), kết quả CI trỏ về TC; tham số môi trường qua biến, không viết cứng | job CI liệt kê suite · số test CI chạy = số test trong `autotest/` | phải sửa |
| `không-pass-giả` | Test không xanh mà không kiểm gì: không assert / assert luôn đúng · `skip` / `only` / `xit` còn sót · `catch` nuốt lỗi rồi xanh · retry che test flaky · mock chính thứ đang test · kỳ vọng chép từ output hiện tại | tìm `skip` · `only` · `xit` · `xdescribe` · test không có assert · cài lỗi cố ý vào code → test phải đỏ | phải sửa |

Góp ý điển hình: `it.skip` còn trong suite duyệt hồ sơ · test API chỉ kiểm `status 200`, không kiểm body · retry 5 lần cho test đăng nhập.
