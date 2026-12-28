# Workflows — Workspace theo từng công việc

Mỗi công việc một folder `WF-yyyyMMddHHmm-slug/` (quy ước docgraph của minipower):

```text
workflows/
└── WF-202612120930-duyet-ho-so/
    ├── workflow.yaml          # kế hoạch đã duyệt — chỉ agent chính ghi
    ├── 00-deliberation.md     # có đáng làm không — STOP thì workflow `status: stopped` + `stop_reason`
    └── NN-step-name.md        # sản phẩm từng bước — vai sở hữu bước ghi
```

- Loại workflow: `feature` · `bugfix` · `refactor` · `research` (phiên phân tích tự do).
- `workflow.yaml` theo khuôn `TPL-workflow.yaml` của minipower (`.minipower/core/templates/`): mỗi bước có `id` (`NN-name` ≡ tên file bước), `owner` là **id vai** — không phải tên người, đổi người giữ vai không phải sửa workflow — `inputs`, `criteria` (mỗi dòng `text` · `verify` · `expect`, không viết được lệnh thì `owner: human`), `evidence` (= `<id>.md`), `gate`, `status`. Khuôn là **danh sách khoá được phép**: khoá tự nghĩ thêm thì `workflow-check.js` báo lỗi.
- `gate` của bước: `none` — agent chính đánh `done` sau khi agent vai tự kiểm đạt · `review` / `deliver` — người duyệt trước khi `done` · `production` — người duyệt trước khi chạy.
- Người duyệt `workflow.yaml` trước khi chạy bước nào. Bản ghi duyệt là danh sách `approvals`: `approved_by` (id người trong `memory/tasks-config/members.json`) · `approved_at` · `content`. Thêm / đổi bước sau khi duyệt → thêm phần tử `approvals` mới.
- **`done` nghĩa là đã có bằng chứng:** file bước `NN-step-name.md` có mục `## Bằng chứng` (file đã đổi, lệnh đã chạy, kết quả test…). Bước `status: done` thiếu mục này thì `workflow-check.js` báo lỗi và hook `workflow-gate` không cho giao bước kế.
- **File bước tạo sẵn ngay khi kế hoạch được duyệt** — mỗi bước một file `NN-step-name.md` chứa sẵn mục `## Bằng chứng` rỗng. Số file `NN-*.md` phải bằng số bước (`00-deliberation.md` không tính); bỏ bước thì xoá file. Kế hoạch cũng phải có hai bước kiểm cuối `NN-selfcheck` và `NN-evident` — thiếu thì `workflow-check.js` báo lỗi.
- `runs`: agent chính thêm một dòng (`step` · `role` · `at`) trước mỗi lần gọi agent vai, không sửa dòng cũ.
- Kiểm: `node .minipower/core/hooks/bin/workflow-check.js` (cả `workflows/`) hoặc truyền một `workflow.yaml` — lỗi thì exit 1, mỗi lỗi một dòng.
- Nội dung chốt đi vào `docs/`; quyết định vào `memory/decision-log.md`.
