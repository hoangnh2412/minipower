# Workflow: Bàn giao (promote) — dành cho frontend-developer

Áp dụng khi khách/BA đã **chốt** một `{variant}` cụ thể và `frontend-developer` bắt đầu hiện thực feature thật.

## Checklist

```text
- [ ] 1. Xác nhận variant đã chốt (có ghi quyết định — memory/decision-log.md hoặc tương đương)
- [ ] 2. Xác định vị trí feature thật theo minipower-frontend-architecture-react
- [ ] 3. Chạy tools/promote.mjs copy variant sang vị trí đó
- [ ] 4. Thay mock.ts bằng call* API thật (DOC-12 đã chốt)
- [ ] 5. Validate theo Output bắt buộc của minipower-frontend-architecture-react
```

## Bước 3 — Chạy script

```bash
node src/skills/minipower-design-prototype-react/tools/promote.mjs \
  --from design/src/{module}/{feature}/{variant} \
  --to {đường dẫn feature thật, theo khuôn minipower-frontend-architecture-react}
```

Script **copy**, không xoá nguồn — `design/{module}/{feature}/{variant}/` giữ nguyên làm hồ sơ (so sánh lại khi cần, hoặc tái dùng cho phương án khác của một feature khác).

## Bước 4 — Nối API thật

Theo [minipower-frontend-api-react](../../minipower-frontend-api-react/README.md) — thay import `mock.ts` bằng `call*` thật tại **bản copy**, xoá `mock.ts` khỏi bản copy đó (không đụng bản gốc trong `design/`).

## Anti-patterns

| ❌ | Vì sao |
|---|---|
| Xoá variant trong `design/` sau khi promote | Mất hồ sơ phương án đã không chọn — không so sánh lại được khi khách đổi ý |
| Gõ lại UI thay vì chạy script copy | Đúng việc duplicate ADR-048 muốn tránh |
| Promote khi chưa có quyết định ghi lại | Code thật đổi hướng trước khi chốt — vi phạm "chưa chốt thì không sửa" |
