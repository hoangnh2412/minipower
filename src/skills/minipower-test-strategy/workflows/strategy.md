# strategy — chiến lược test tự động của feature

Ghi vào `docs/{module}/{feature}/tc.md` §5 *Phương pháp kiểm thử* và §6 *Môi trường kiểm thử*. Tầng, luật, output: [SKILL.md](../SKILL.md).

## 1. Đọc

- AC và NFR của feature qua doc-graph: `doc_graph_chain` từ FR / AC · NFR feature `nfr.md` · NFR xuyên hệ thống `docs/_shared/nfr/`.
- Test đã có: platform autotest · `autotest/` · test unit của DEV trong `backend/**` / `frontend/**` / `mobile/**` (chỉ đọc).

## 2. Chọn tầng cho từng AC

Mỗi AC kiểm ở tầng thấp nhất chứng minh được nó:

| AC nói về | Tầng |
|---|---|
| quy tắc nghiệp vụ, validation, phân quyền, trạng thái dữ liệu | API |
| luồng người dùng qua màn hình, hiển thị, điều hướng | UI |
| thời gian phản hồi, tải, số người dùng đồng thời | hiệu năng — ngưỡng lấy từ NFR, không tự đặt |

Unit của DEV không thay test API / UI cho một AC. AC cần hai tầng → hai TC.

## 3. Ghi §5 — Phương pháp

```markdown
| Tầng | Ai viết | Phủ gì | Lệnh chạy | Chạy trong CI khi |
|------|---------|--------|-----------|-------------------|
| unit | DEV backend | service duyệt hồ sơ | (DEV khai) | mỗi merge request |
| API | QC | HSO-AC-005, HSO-AC-007 | `npm run test:api` | mỗi merge request |
| UI | QC | HSO-AC-006 | `npm run test:ui` | build lên môi trường test |
| hiệu năng | QC | HSO-NFR-002 (p95 ≤ 2 s, 200 người) | `npm run test:perf` | trước release |
```

Lệnh là ví dụ — lấy lệnh thật từ platform autotest của dự án.

## 4. Ghi §6 — Môi trường và dữ liệu

- Môi trường chạy từng tầng, cách dựng dữ liệu test (seed / factory), cách dọn sau khi chạy.
- URL, tài khoản test lấy từ biến môi trường của CI — không ghi vào `tc.md`, không ghi vào memory.

## 5. Giao pipeline

Lệnh chạy từng tầng là đầu vào *bộ test* của DevSecOps: trả kết quả cho agent chính, đề xuất bước gắn lệnh vào pipeline. QC không sửa `.gitlab-ci.yml`.

## 6. Còn thiếu

Ngưỡng NFR chưa có số · chưa có môi trường test · chưa rõ "đủ tốt để release" → gom vào một lượt hỏi người, không đoán số.
