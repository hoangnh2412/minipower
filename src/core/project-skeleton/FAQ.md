# FAQ — Hướng dẫn thiết lập sẵn

Bộ **câu hỏi–trả lời thiết lập sẵn** cho người dùng khi:

- Không biết **nên làm gì** hoặc **làm gì tiếp theo**
- Không biết **làm thế nào** (workflow, phase, skill, lệnh)
- Không biết **cần cung cấp thêm thông tin gì** cho AI

**Agent:** khi user hỏi dạng meta / hướng dẫn / "bước tiếp theo" → đọc file này trước, trả lời theo mục khớp; không bịa nếu chưa có mục tương ứng.

## Không phải

| File | Vai trò |
|------|---------|
| **`FAQ.md`** (file này) | FAQ **cố định** do maintainer/PM thiết lập |
| `memory/open-questions.md` | Câu hỏi dự án **chưa trả lời** — sổ nợ tiền đề đội |
| `memory/memory.md` | Sổ **cá nhân** (gitignore) — hiện trạng tôi + nhắc việc |
| `workflows/` | Sản phẩm từng bước của một công việc, phân tích chưa chốt |
| `docs/` | Artifact chính thức của dự án |

**Không** ghi Q&A elicitation với khách hàng, assumption, hay nội dung chưa chốt vào file này.

---

## Cách thêm mục (maintainer)

Mỗi mục một cặp **H / Đ** — câu hỏi đại diện (user có thể hỏi khác lời) và câu trả lời chuẩn.

```markdown
### H: *(câu hỏi mẫu — user có thể diễn đạt khác)*
**Đ:** *(hướng dẫn / bước tiếp / thông tin cần cung cấp)*
```

---

## Danh sách

### H: Trong quá trình discovery, phân tích, thiết kế tôi cần tạo file để lưu tạm. Nếu chưa rõ lưu vào đâu thì làm thế nào?

**Đ:** **Mặc định:** ghi vào file bước của workflow đang làm — `workflows/WF-yyyyMMddHHmm-slug/NN-step-name.md`. Phiên phân tích tự do, chưa gắn việc nào → mở workflow loại `research`.

```text
assets/  →  workflows/  →  docs/
 (thô)      (làm việc)     (chính thức)
```

**Cây quyết định:**

```text
Có phải file gốc từ khách / họp / link online?
  ├─ Có → assets/client/ · assets/survey/ · assets/meeting-note/ · assets/links/ (không sửa bản gốc)
  └─ Không
       ├─ Đã chốt đủ để ghi tài liệu?
       │    ├─ Có → docs/ (_shared/<tài liệu>/ hoặc {module}/{feature}/)
       │    └─ Chưa → workflows/WF-yyyyMMddHHmm-slug/ (file bước)
       └─ Chỉ tiến độ / nhắc việc của tôi?
            └─ memory/memory.md (+ link DEC / open-questions nếu cần đội)
```

| Bạn đang có gì? | Lưu vào |
|-----------------|---------|
| File **nhận từ ngoài** (email khách, spec, checklist gốc) | `assets/client/` hoặc `assets/survey/` — **không sửa file gốc** |
| Biên bản họp (với khách hoặc nội bộ) | `assets/meeting-note/` — khuôn `TPL-meeting-note` |
| Link online của khách (Google Docs, Figma, …) | `assets/links/LNK-NNN-slug.md` — khuôn `TPL-link` |
| Phân tích, so sánh phương án, draft chưa chốt | file bước trong `workflows/WF-yyyyMMddHHmm-slug/` |
| Kết quả cân nhắc "có đáng làm không" | `workflows/WF-yyyyMMddHHmm-slug/00-deliberation.md` |
| Hiện trạng / tiến độ / nhắc việc **cá nhân** | `memory/memory.md` (gitignore) |
| Câu hỏi dự án **chưa** trả lời (đội) | `memory/open-questions.md` |
| Quyết định + phương án bị loại | `memory/decision-log.md` |
| Bài học của vai | `memory/agents/{vai}/lessons.md` |
| Nội dung **đủ rõ** cho artifact chính thức | `docs/` |

**Theo phase (chốt vào docs — không còn folder memory theo phase):**

| Phase | Làm việc tạm | Chốt vào |
|-------|--------------|----------|
| Discovery | `workflows/` | `docs/_shared/vision/` · `stakeholder/` · `brd/` (DOC-01–03) |
| Requirements | `workflows/` | `docs/{module}/{feature}/` — `br` · `uc` · `fr` · `ac` · `nfr` (DOC-04–07) |
| Architecture | `workflows/` (+ TBD trong open-questions nếu thiếu FR) | `docs/_shared/sad/` · `adr/` · `db/` · `api/` · `integration/` · `nfr/` · `docs/{module}/{feature}/sad.md` |

**Không nên:**

- Nhồi DEC / FR dài vào `memory/memory.md` — chỉ hiện trạng + nhắc việc + link
- Tạo folder tùy ý (`notes/`, `temp/`, `drafts/`) hay `memory/{phase}/`
- Sửa file trong `assets/` — phân tích trong file bước của workflow

*(Thêm mục H/Đ theo dự án bên dưới.)*
