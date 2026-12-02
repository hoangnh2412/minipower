# Changelog — minipower-design-prototype-react

Mới nhất lên trên. Chỉ ghi khi `metadata.version` đổi (ADR-044 §8.1) — không ghi từng sửa câu chữ nhỏ không đổi version.

## 0.2.0 · 2026-12-02

- Siết 5 nguyên tắc trong §Quy tắc cốt lõi (đánh số 1–7): (2) đọc tham khảo folder khác để tạo prototype ban đầu từ source code — chỉ Read, không ghi; (3) CẤM HTML thuần, chỉ React `.tsx` theo kit; (4) mock data lưu localStorage, chuyển trạng thái qua state React + localStorage; (5) cấm mọi kết nối ra ngoài (`axios`/`fetch`/`WebSocket`/DB/MCP — không ngoại lệ, prototype chạy offline). Anti-patterns bổ sung tương ứng. Template `mock.ts` thêm helper `loadItems`/`saveItems` dùng localStorage.

## 0.1.0 · 2026-12-01

- Phiên bản đầu (ADR-048 — mở loại việc `design`): prototype React dùng component thật `@platform/core`, nhiều phương án song song dưới `design/{module}/{feature}/{variant}/`, không bao giờ ghi ngoài `design/**`, bàn giao qua script `tools/promote.mjs` (copy, giữ nguyên variant gốc làm hồ sơ).
