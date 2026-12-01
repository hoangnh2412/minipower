# Sổ link — mục cuối mọi bản

Cảnh báo sổ link khách `assets/links/` của dự án, để PM giao đúng vai đã thêm link đi kiểm. Mục này không lấy từ board. Luật và khuôn còn lại: [SKILL.md](../SKILL.md).

## Gọi

Lệnh `docgraph:links` của docgraph — 8 tiêu chí ở [convention.md](../../../core/docgraph/convention.md) § Lệnh. Đọc thẳng file dự án, không mở URL, không gọi mạng, luôn exit 0.

| Ở đâu | Lệnh |
|---|---|
| Dự án khách đã cài minipower | `node .minipower/core/docgraph/bin/links.js` — chạy ở gốc dự án, hoặc truyền gốc làm đối số đầu |
| Dự án có script `docgraph:links` trong `package.json` | `npm run docgraph:links` |
| MCP docgraph đang nối | `docgraph_links` — cùng 8 tiêu chí, cùng nhóm `added_by` |

Mỗi bản đọc **một gốc dự án** — gốc đang mở. Bản tuần nhiều dự án vẫn chỉ đọc gốc đó và ghi gốc trong mục.

Lệnh không chạy được (thiếu `.minipower/core`, lỗi Node) ⇒ mục ghi `không chạy được docgraph:links — {lỗi}`. Không đọc tay frontmatter thay lệnh, không đoán cảnh báo.

## Đọc kết quả

| Lệnh in | Mục ghi |
|---|---|
| `0 link` — không có `assets/links/`, hoặc thư mục không có file `LNK-…` | `chưa có sổ link` |
| `OK`, có link | `không có` |
| có cảnh báo | chép theo nhóm `added_by`, đúng thứ tự lệnh in |
| `Không đọc được n file` | chép danh sách file dưới dòng `Không đọc được:` |

- Mỗi cảnh báo chép nguyên dòng: mã tiêu chí, `LNK-…`, nội dung, đường dẫn file. Không diễn giải, không gộp.
- Nhóm `(chưa rõ vai)` là cảnh báo không gắn được vào link nào (artifact trỏ `LNK-…` không có trong sổ) — giữ nguyên nhóm.
- Không chép dòng đếm (`n link · n cảnh báo`) — luật không đếm. Giữ hạn kiểm N ngày và nguồn của N.
- Không lọc theo người, kể cả bản tháng: `added_by` là vai, không phải người.

## Khuôn

```markdown
## Sổ link
Gốc: {đường dẫn gốc dự án} · hạn kiểm {N} ngày ({nguồn})

### {added_by}
- [{mã}] {LNK-…} — {nội dung}
  {file}
```

Mục rỗng: tiêu đề rồi một dòng `không có`, `chưa có sổ link` hoặc `không chạy được docgraph:links — {lỗi}`.

## Sau báo cáo

PM giao việc kiểm link cho vai `added_by` qua board — [minipower-work-desk](../../minipower-work-desk/SKILL.md). Lá này không tạo ticket, không mở link, không sửa `assets/links/`: mở link thật, so snapshot, cập nhật `last_checked` là việc của người và agent vai `added_by`.
