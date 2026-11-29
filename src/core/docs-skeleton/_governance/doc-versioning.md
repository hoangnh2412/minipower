# DOC Versioning — Quy tắc version & duyệt

**Áp dụng cho:** mọi DOC-01–19, governance doc và artifact trong `docs/`. Bảo mật khi soạn: §5.

**Liên quan:** [`business-glossary.md`](business-glossary.md).

---

## 1. Nguyên tắc

| Quy tắc | Mô tả |
|---------|--------|
| **Version ở frontmatter** | `version` và `status` nằm trong frontmatter của file (doc-graph đọc). Không giữ thêm bảng Version / Status đầu file song song frontmatter — hai nguồn sẽ lệch; template DOC có bảng đó thì không chép sang. |
| **Sửa tại chỗ, tăng `version`** | Artifact cần đổi → sửa ngay trong file đó, tăng `version`, gọi `doc_graph_impact` để báo các vai bị kéo theo. **Không** tạo bản sao (`fr-v2.md`, `sad-changes.md`), **không** tạo ID mới cho cùng một thứ (`{MOD}-FR-003b`). |
| **Duyệt = bản ghi** | Người duyệt xong → `status: approved` + `approved_by` (id người) + `approved_at` (thời điểm). Đây là bản ghi, không phải chữ ký máy xác thực được. |
| **CR chỉ khi người yêu cầu** | Đổi phạm vi, chi phí, mốc với khách → người nói "mở CR" thì mới mở (`docs/_shared/changes/`). Còn lại sửa tại chỗ. |

---

## 2. Frontmatter

```yaml
---
id: "{MOD}-FR-NNN"
kind: FR
version: 0.1.0          # tăng mỗi lần đổi nội dung
status: draft           # draft | review | approved | deprecated
approved_by: ou_AAA     # chỉ ghi khi đã duyệt — id người trong members.json, không ghi tên
approved_at: 2026-11-30T10:30:00+07:00
---
```

| Trường | Quy tắc |
|--------|---------|
| **`version`** | Semver. File mới bắt đầu `0.1.0` (khuôn `_template/feature/`). Đổi nội dung → tăng; sửa chính tả, định dạng không đổi nghĩa → không bắt buộc tăng |
| **`status`** | [DOC — Status](business-glossary.md#1-doc--status). `draft` đang soạn · `review` sẵn sàng người duyệt · `approved` đã duyệt · `deprecated` thôi dùng. ADR dùng `Accepted` |
| **`approved_by` / `approved_at`** | Chỉ ghi khi `status: approved`. Thiếu một trong hai thì chưa coi là đã duyệt |

**Sửa artifact đã `approved`:**

| Trường hợp | Làm gì |
|------------|--------|
| Artifact `approved` của **chính vai mình** | Hỏi người: sửa tại chỗ hay mở CR. Sửa tại chỗ → tăng `version`, `status` về `draft` cho tới lần duyệt sau |
| Artifact `approved` của **vai khác** | Không sửa — ghi góp ý cho vai sở hữu |
| ADR đã `Accepted` | Không sửa — viết ADR mới thay thế, giữ lịch sử quyết định |
| Thay đổi có vẻ vượt phạm vi đã ký (thêm chức năng, thêm chi phí) | Nói ra và hỏi người — không tự quyết là CR |

**Lịch sử:** git giữ từng lần sửa. DOC có mục Change Log thì thêm một dòng mỗi lần tăng `version` — tóm tắt thay đổi, tác giả.

---

## 3. Change Log (khi DOC có mục này)

```markdown
| Version | Thay đổi | Tác giả |
|---------|----------|---------|
| 0.2.0 | Thêm AC cho cấp duyệt 2 | {Author} |
| 0.1.0 | Bản đầu | {Author} |
```

Mới nhất lên trên. Không nhân bản lịch sử vào frontmatter — frontmatter chỉ giữ `version` hiện tại.

---

## 4. Tham chiếu version DOC khác

Khi trích dẫn nội dung DOC dependency (vd. *"theo DOC-06 v0.3.0"*) — ghi đúng `version` lúc trích. Cần bản đã duyệt thì trích bản có `status: approved`; `doc_graph_impact` cho biết ai đang dựa vào artifact khi nó đổi.

---

## 5. Bảo mật tài liệu

Áp khi soạn hoặc sửa artifact trong `docs/`, `workflows/` và nội dung đẩy ra ngoài (Outline, Lark, …). Luật ứng xử chung của agent: minipower `contracts/shared-conventions.md` § Bảo mật artifact.

| # | Quy tắc | Chi tiết |
|---|---------|----------|
| 1 | **Không secret trong DOC** | Token, password, connection string, API key, nội dung `.env` — placeholder hoặc tên biến, không giá trị thật |
| 2 | **Dữ liệu giả** | Ví dụ mã số thuế, tên doanh nghiệp, email, số giấy tờ, số chứng từ: synthetic; không copy từ khách, ticket, hay MCP chưa được chỉ định |
| 3 | **Screenshot / export** | Che hoặc làm mờ PII và secret trước khi đưa vào `docs/` hoặc `assets/` commit |
| 4 | **Workflow, biên bản họp** | Thảo luận rủi ro được; không paste credential họp, link có token, dump chat nội bộ |
| 5 | **Persona** | Tên người thật trong ví dụ chỉ khi đã đồng ý công bố; mặc định `{Author}`, `Nguyễn Văn A (mẫu)` |
| 6 | **ERD / API spec** | Mô tả cột PII và field nhạy cảm được; dòng mẫu trong DOC-11 / DOC-12 tuân (2) |

Log mẫu trong DOC: mã lỗi `SYS-*` / `{MOD}-*` và trace id giả — không payload production.
