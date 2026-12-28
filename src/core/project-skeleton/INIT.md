# Project skeleton — Hướng dẫn maintainer

Khung khởi tạo dự án mặc định. Agent/user copy vào `{project}/` theo [minipower-router-init](../../skills/minipower-router-init/SKILL.md).

## Lệnh khởi tạo

```bash
PROJECT=my-project
MINIPOWER=/path/to/minipower/src/core

mkdir -p "$PROJECT"
cp -R "$MINIPOWER/project-skeleton/"* "$PROJECT/"
cp -R "$MINIPOWER/docs-skeleton" "$PROJECT/docs"
# Entry cá nhân (gitignore) — copy khuôn
cp "$PROJECT/memory/memory.md.example" "$PROJECT/memory/memory.md"
```

## Vai trò từng thư mục

| Thư mục | Vai trò |
|---------|---------|
| `assets/` | INPUT — bản gốc: `client/` · `survey/` · `meeting-note/` · `links/` · `archive/` — không sửa file gốc |
| `workflows/` | PROCESS — mỗi công việc một `WF-yyyyMMddHHmm-slug/` (kế hoạch + sản phẩm từng bước, kể cả `00-deliberation.md`) |
| `docs/` | TRUTH — tài liệu chính thức theo docgraph (`_shared/`, `_governance/`, `{module}/{feature}/`) |
| `delivery/` | OUTPUT — gói bàn giao |
| `memory/` | Entry cá nhân (`memory.md` gitignore) + sổ đội phẳng (DEC, open-Q, doc-debt) + `agents/` memory từng vai + chỉ mục docgraph `docgraph.db` (gitignore) |
| `FAQ.md` | FAQ hướng dẫn thiết lập sẵn (làm gì / làm thế nào / thiếu gì) |

## Nội dung skeleton (ngoài `docs/`)

| Path | Mô tả |
|------|--------|
| `README.md` | Entry dự án |
| `FAQ.md` | FAQ hướng dẫn thiết lập sẵn |
| `memory/profile.json` | *(tạo lúc init)* — cấu hình **dự án** v3 |
| `memory/profile.user.json` | *(tạo lúc init, gitignore)* — identity máy |
| `memory/profile.user.json.example` | Khuôn identity |
| `memory/memory.md.example` | Khuôn entry agent (ba khối + con trỏ) — commit |
| `memory/memory.md` | *(copy từ .example)* — cá nhân, **gitignore** (ADR-035) |
| `memory/decision-log.md` | DEC đội — **một file**, không theo phase |
| `memory/open-questions.md` | Câu hỏi / nợ tiền đề đội |
| `memory/doc-debt.md` | Sổ nợ tài liệu — điều kiện duyệt bước bàn giao |
| `memory/agents/` | Memory riêng từng vai — **có commit**; file từng vai tạo khi vai ghi lần đầu |
| `assets/client/` · `survey/` | Tài liệu thô nhận từ khách / khảo sát |
| `assets/meeting-note/` | Biên bản họp (`TPL-meeting-note`) |
| `assets/links/` | Sổ link online — mỗi link một file (`TPL-link`) |
| `assets/archive/` | Tài liệu cũ, rời rạc — nguồn tham chiếu, *không* phải artifact |
| `workflows/` | Workspace theo công việc |
| `delivery/` | Gói bàn giao |

`docs/` — copy từ [`docs-skeleton/`](../docs-skeleton/README.md).

### Migrate dự án cũ (ADR-035)

1. Gộp mọi `memory/*/decision-log.md` → `memory/decision-log.md` (giữ heading `### DEC-…`).
2. Gộp `memory/*/open-questions.md` → `memory/open-questions.md`.
3. Copy nội dung hữu ích từ `overview.md` của cây tài liệu cũ (nếu còn) vào `memory/memory.md` khối Hiện trạng / Nhắc việc — rồi **xoá** `overview.md`.
4. Xoá 6 folder phase dưới `memory/` và thư mục `memory/tasks/` (việc đội → `workflows/` khi `tasks_provider: none`, hoặc board của provider task).
5. Copy `memory.md.example` → `memory.md` nếu chưa có.

## Bề mặt code (ADR-038)

Folder tài liệu không bị cắt theo bất kỳ cấu hình nào. Trục duy nhất là **bề mặt**, ghi trong `memory/profile.json` → `surfaces`.

| id | Folder | Mặc định |
|----|--------|----------|
| `docs` | `docs/` + `assets/` + `workflows/` + `delivery/` + README/FAQ | bật |
| `backend` | `backend/` | tắt |
| `frontend` | `frontend/` | tắt |
| `mobile` | `mobile/` | tắt |
| `autotest` | `autotest/` | tắt |
| `design` | `design/` — prototype theo `{module}/{feature}/` | tắt |
| `data` | `data/` — pipeline, mô hình dữ liệu phân tích | tắt |
| `ops` | `ops/` — CI, hạ tầng, triển khai, môi trường, giám sát, bảo mật, backup, CSDL, script | tắt |

Init copy cây của bề mặt được chọn. Không ghi `AGENTS.md` — in prompt để người dán vào chat. Không sinh `.sln` hay framework. Agent đặt file mới trong cây đó.

`.minipower/` và `memory/` luôn có, kể cả khi bỏ `docs`.

## Copy đủ khung, không cắt theo cấu hình

Init copy **nguyên** skeleton `docs/`. **Không** cắt folder theo mức tài liệu dự án cần.

Lý do: tài liệu xây dần theo tiến trình, rồi sẽ bổ sung. Cắt folder hôm nay là tạo việc di trú ngày mai. Giữ nguyên khung thì về sau chỉ là **điền tiếp**.

Hệ quả: sẽ có folder `docs/_shared/<tài liệu>/` chỉ có `_index.md` với mọi mục `status: todo` — đó là trạng thái **chưa điền** có chủ đích, không phải lỗi cài đặt, và **không** xoá folder. Món nợ tương ứng ghi ở `memory/doc-debt.md`.

### README chuẩn cho folder chưa dùng

Folder không có `_index.md` (vd `docs/_shared/adr/`, `changes/`) mà dự án chưa cần điền: agent đặt `README.md` với nội dung sau:

```markdown
# (chưa điền)

Folder này **cố ý để trống** — dự án chưa cần {DOC-NN…} ở giai đoạn này.

Không phải lỗi cài đặt, và **không** xoá folder: khung giữ nguyên để sau chỉ cần
điền tiếp, không phải di trú cấu trúc.

Món nợ tương ứng ghi ở [`memory/doc-debt.md`](../../../memory/doc-debt.md).
```

Thay `{DOC-NN…}` bằng giá trị thật.
