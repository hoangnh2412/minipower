# {MOD} — {Tên module}

> Khuôn README tầng module (`docs/{module}/README.md`). Vai ghi: `project-manager`. README là **cửa vào** của module: module là gì, module có feature nào, tài liệu nào nằm ở đâu — **ba thứ đó, không hơn**.
>
> **README trỏ, không chép.** Luật `doc-readme-copy` (`docgraph:check`) FAIL khi một heading ở đây trùng heading của `sad.md` · `db.md` · `api.md` · `br.md` · `fr.md` **cùng module** (kể cả file trong thư mục feature). Nội dung thuộc về file gốc — xem mục 4.
>
> README **không khai `id`** ở frontmatter: README không phải artifact truy vết, và khai `id` sẽ chặn mọi ID khác loại trong các bảng dưới đây (`parser.js` chỉ nhận ID cùng loại với `id` của file).

## 1. Module này giải quyết việc gì

_(2–3 câu, ngôn ngữ nghiệp vụ, đủ cho người lần đầu mở module. Phạm vi và ranh giới kỹ thuật nằm ở `sad.md` mục 1 — ở đây chỉ nói module phục vụ ai, giải quyết việc gì.)_

## 2. Sổ feature

**Sổ này là nguồn đối chiếu của thư mục feature.** Mỗi thư mục `{feature}/` dưới `docs/{module}/` phải có **đúng một dòng** ở đây; thư mục không có trong sổ là thư mục không ai công nhận — người review đối chiếu hai bên trước khi duyệt bước bàn giao.

| Feature (thư mục) | Phục vụ việc gì (một câu) | Trạng thái | Vai phụ trách |
|-------------------|---------------------------|------------|---------------|
| `{feature}/` | | draft / review / done | business-analyst |

- Tên thư mục viết thường, có tiền tố mã module (`{mod}-{slug}/`), không dấu.
- Feature khai trong sổ mà chưa có thư mục ⇒ ghi nợ ở `memory/doc-debt.md`, không xoá dòng.
- Thư mục feature chứa file nào: xem mục 3.

## 3. Bản đồ tài liệu của module

| File / thư mục | Nội dung | Vai ghi |
|----------------|----------|---------|
| `sad.md` | kiến trúc module — khung 10 mục của DOC-08 | `solution-architect` |
| `db.md` | mô hình dữ liệu xuyên feature | `solution-architect` |
| `api.md` | đặc tả API xuyên feature | `solution-architect` |
| `nfr.md` | yêu cầu phi chức năng xuyên feature | `business-analyst` |
| `brd.md` | yêu cầu nghiệp vụ module — khung 11 mục của DOC-03 (#61) | `business-analyst` |
| `brq.md` | danh mục `{MOD}-BRQ-NNN` — yêu cầu nghiệp vụ module (#61) | `business-analyst` |
| `{feature}/` | artifact theo feature: `br` · `uc` · `fr` · `ac` · `nfr` · `sad` · `tc` | theo `kind`: BA (br/uc/fr/ac/nfr) · SA (sad) · QC (tc) |

Module chưa cần file nào thì **không tạo file rỗng** — `README.md` và `sad.md` là hai file bắt buộc của mọi module (luật `doc-missing-file`), phần còn lại tạo khi có nội dung.

Tài liệu xuyên module ở `docs/_shared/` (vision · stakeholder · brd · sad · db · api · nfr · …); quyết định kiến trúc ở `docs/_shared/adr/`; quy tắc riêng dự án ở `docs/_governance/`.

## 4. README này không chứa gì

| Muốn viết | Viết ở |
|-----------|--------|
| thành phần, luồng chạy, ràng buộc kiến trúc, mối quan tâm xuyên suốt | `sad.md` |
| bảng, khoá, ERD, từ điển dữ liệu | `db.md` |
| endpoint, mã lỗi, phân quyền API | `api.md` |
| ngưỡng chất lượng đo được | `nfr.md` — module chưa có thì mục 9 của `sad.md` |
| quy tắc nghiệp vụ, use case, yêu cầu chức năng, tiêu chí nghiệm thu | `{feature}/br.md` · `uc.md` · `fr.md` · `ac.md` |
| lý do chọn phương án, phương án bị loại | ADR ở `docs/_shared/adr/` — README chỉ trỏ ID |
| việc còn mở, nợ tài liệu, tiến độ | `memory/open-questions.md` · `memory/doc-debt.md` · `workflows/` |
