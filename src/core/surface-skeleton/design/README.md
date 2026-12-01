# Design

Prototype React chạy được, dùng component thật của design system frontend (`@platform/core`) — không phải HTML/CSS/JS bắt chước, để giống đúng 100% với frontend thật. Vai ghi: `designer`. Chi tiết: [minipower-design-prototype-react](../../../skills/minipower-design-prototype-react/README.md).

```text
design/
├── {host Vite + React + @platform/core — scaffold-host.md, một lần / dự án}
└── {module}/
    └── {feature}/
        └── {variant}/   mỗi phương án một variant, mỗi màn hình ghi UC / FR nó phục vụ
```

Không bao giờ ghi vào code thật đã tích hợp (`frontend/**`, code sản phẩm ngoài bề mặt hồ sơ) — chỉ đọc tham khảo. Không tạo component ngoài design system — cần thì đề xuất `frontend-developer`. Không gọi API thật — mock data cục bộ. Mọi variant giữ nguyên, không xoá; bàn giao qua script `tools/promote.mjs` của skill.
