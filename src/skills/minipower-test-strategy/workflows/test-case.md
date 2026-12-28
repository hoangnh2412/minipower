# test-case — AC → test case → test tự động → kết quả CI

Ghi `docs/{module}/{feature}/tc.md` §2 · code test dưới `autotest/` · file bước `workflows/WF-yyyyMMddHHmm-slug/NN-test.md`. Luật và khuôn catalog: [SKILL.md](../SKILL.md).

## 1. Lấy AC cần phủ

`docgraph_coverage` của module → AC chưa có TC; AC `Must` trước. Đọc AC qua `docgraph_chain` (AC → FR → UC) để biết ngữ cảnh, không chép nội dung FR sang `tc.md`.

## 2. Viết test case

- Mỗi AC: ca thường, ca âm, ca biên — mỗi ca một dòng catalog, một `{MOD}-TC-NNN`.
- Cột `AC` ghi AC dòng đó kiểm; thêm AC vào frontmatter `traces.tests` nếu chưa có.
- `Priority` kế thừa AC (`business-glossary` §6); `Layer` theo tầng đã chọn ở [strategy](strategy.md).
- `Kết quả mong muốn` kiểm được bằng máy: mã trả về **và** dữ liệu / trạng thái sau đó, không chỉ "thành công".

## 3. Gắn test tự động

- Viết test dưới `autotest/` theo platform autotest; tên test bắt đầu bằng TC ID (`HSO-TC-002 — duyệt sai quyền trả 403`).
- Ghi `{file}#{TC ID}` vào cột `Test tự động`.
- Ca không tự động được: cột `Test tự động` ghi `không tự động được: {lý do} — đề xuất: {cách tự động hoá}`, để trống `Trạng thái`; luật ở SKILL.
- UI thiếu id ổn định để bắt phần tử → góp ý DEV frontend, không sửa `frontend/**`.

## 4. Chạy và ghi kết quả

- Chạy lệnh của tầng trên máy cho tới khi test chạy được, rồi đẩy lên CI. `Trạng thái` lấy từ lần chạy CI gần nhất.
- Test đỏ vì sản phẩm sai → giữ nguyên test và kỳ vọng, báo qua agent chính: lỗi nghiệp vụ → BA · lỗi code → DEV. Không sửa code sản phẩm.
- Ghi file bước `NN-test.md`:

```markdown
## Lần chạy CI
Job: {link} · commit: {sha} · chạy {n} · đạt {n} · đỏ {n}

## TC đỏ
| TC ID | Test | Lỗi | Vai nhận |
|-------|------|-----|----------|
| HSO-TC-002 | autotest/api/ho-so.spec.ts#HSO-TC-002 | trả 200, mong 403 | backend-developer |

## Chờ người duyệt quyết
- HSO-TC-003 — không tự động được: cần thiết bị thật
```

## 5. Tự kiểm rồi review

Theo mục *Tự kiểm rồi review* ở [SKILL.md](../SKILL.md#tự-kiểm-rồi-review).
