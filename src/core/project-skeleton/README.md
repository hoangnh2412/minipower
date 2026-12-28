# {Tên dự án}

Dự án quản lý theo **Minipower** — mỗi vai một agent trợ lý, con người duyệt kế hoạch, review và bàn giao.

| Mục | Giá trị |
|-----|---------|
| **Khách hàng** | *(điền)* |

## Cấu trúc

| Thư mục | Vai trò |
|---------|---------|
| [`assets/`](assets/) | INPUT — bản gốc tài liệu khách, khảo sát, biên bản họp, sổ link online, tài liệu cũ — không sửa file gốc |
| [`workflows/`](workflows/) | PROCESS — mỗi công việc một `WF-yyyyMMddHHmm-slug/`: kế hoạch đã duyệt + sản phẩm từng bước |
| [`docs/`](docs/) | TRUTH — tài liệu chính thức: `_shared/` dùng chung, `{module}/{feature}/` theo feature, `_governance/` quy tắc dự án |
| [`delivery/`](delivery/) | OUTPUT — gói bàn giao biên dịch từ `docs/` |
| [`memory/`](memory/) | Entry agent cá nhân (`memory.md`) + DEC / open-questions / doc-debt (đội) + `agents/` memory từng vai |
| [`FAQ.md`](FAQ.md) | FAQ hướng dẫn thiết lập sẵn — hỏi AI khi không biết làm gì tiếp |

`backend/`, `frontend/`, `mobile/`, `autotest/`, `design/`, `data/`, `ops/` chỉ có khi init chọn bề mặt đó. Mỗi folder một README; init không sinh framework hay solution.

**Đầu phiên agent:** [`memory/memory.md`](memory/memory.md) (copy từ [`memory/memory.md.example`](memory/memory.md.example) nếu chưa có).

---

## Người mới join — cách đọc tài liệu

Dự án có nhiều file; **không cần đọc hết**. Artifact chính thức trong `docs/`; sản phẩm từng bước trong `workflows/`; sổ cá nhân / đội trong `memory/`. Tra docgraph trước, mở file sau.

### Bước 1 — Tổng quan (~5 phút)

| # | File | Mục đích |
|---|------|----------|
| 1 | [`memory/memory.md`](memory/memory.md) | Hiện trạng *của bạn* + nhắc việc + link DEC/open-Q |
| 2 | [`docs/_shared/vision/`](docs/_shared/vision/_index.md) | Vì sao làm dự án |
| 3 | [`docs/_shared/stakeholder/`](docs/_shared/stakeholder/_index.md) | Ai liên quan, ai quyết định |
| 4 | [`docs/_shared/brd/`](docs/_shared/brd/_index.md) | **Scope**, danh sách module, in/out |
| 5 | `docs/_shared/doc-registry.md` | Bảng tổng tài liệu — sinh tự động từ các `_index.md` |

### Bước 2 — Theo vai (~15–30 phút)

| Vai | Đọc thêm |
|-----|----------|
| **business-analyst** | Module được giao · `docs/{module}/` · [`memory/open-questions.md`](memory/open-questions.md) |
| **solution-architect** | [`docs/_shared/sad/`](docs/_shared/sad/_index.md) · `docs/_shared/adr/` · [`memory/decision-log.md`](memory/decision-log.md) (DEC-ARC) |
| **project-manager** | [`docs/_shared/project-plan/`](docs/_shared/project-plan/_index.md) · `docs/_shared/*/_index.md` · [`memory/doc-debt.md`](memory/doc-debt.md) |
| **dev / quality-control** | Feature mình → `fr.md`, `ac.md`, `sad.md`, `tc.md` · API → `docs/_shared/api/` |
| **Mọi vai** | `memory/agents/{vai}/lessons.md` — bài học `open` của vai |

### Bước 3 — Đọc gì, tránh gì

| Đọc khi cần | Tránh đọc ngay từ đầu |
|-------------|------------------------|
| `docs/` — artifact đã chốt | Toàn bộ `workflows/` — chỉ mở workflow đang làm hoặc được link từ DEC |
| `memory/decision-log.md` · `open-questions.md` | `assets/` — trừ khi cần bản gốc |

**Quy tắc:** Nội dung chốt nằm trong `docs/`. File bước trong `workflows/` là sản phẩm trung gian; `memory.md` là sổ **cá nhân** — nếu lệch, **ưu tiên `docs/`**.

### Đọc một feature — thứ tự chuẩn

Mỗi module là `docs/{module}/`, mỗi feature là `docs/{module}/{feature}/`. Trước khi vào folder, kiểm tra module có trong phạm vi BRD.

```text
brd (phạm vi)  →  br.md  →  uc.md  →  fr.md  →  ac.md  →  tc.md
                                         ↓
                               sad.md (ERD, API, component của feature)
                                         ↓
                         docs/_shared/integration · api (phần liên quan)
```

Chuỗi UC → FR → AC → TC đi bằng docgraph (`docgraph_chain`), không cần bảng trace viết tay.

### Checklist ngày đầu

- [ ] Có `memory/memory.md` (copy từ `.example` nếu thiếu) — module, nhắc việc
- [ ] Đọc vision → stakeholder → brd
- [ ] Xác định module / feature phụ trách (hỏi PM)
- [ ] Đọc feature theo thứ tự trên
- [ ] Hỏi vai sở hữu nếu `fr.md` còn nhiều TBD
