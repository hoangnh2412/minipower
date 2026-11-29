# Data

Pipeline đưa dữ liệu từ nguồn về kho phân tích, mô hình Bronze / Silver / Gold, kiểm chất lượng dữ liệu. Vai ghi: `data-engineer`.

Pipeline chạy lại không nhân đôi dữ liệu; mỗi cột Gold truy được về nguồn. Schema OLTP không đặt ở đây — SA thiết kế, DEV backend hiện thực.
