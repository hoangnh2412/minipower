# Workflows — Workspace theo từng công việc

Mỗi công việc một folder `WF-NNN-slug/` (quy ước doc-graph của minipower):

```text
workflows/
└── WF-001-duyet-ho-so/
    ├── workflow.yaml          # kế hoạch đã duyệt — chỉ agent chính ghi
    ├── 00-deliberation.md     # có đáng làm không — STOP thì workflow `status: stopped` + lý do
    └── NN-step-name.md        # sản phẩm từng bước — vai sở hữu bước ghi
```

- Loại workflow: `feature` · `bugfix` · `refactor` · `research` (phiên phân tích tự do).
- Mỗi bước có `owner` là **id vai**, không phải tên người — đổi người giữ vai không phải sửa workflow.
- Người duyệt ba chỗ: `workflow.yaml`, bước `review`, bước `deliver`; triển khai production luôn cần người duyệt. Bản ghi duyệt có `approved_by` · `approved_at` · `content`.
- Nội dung chốt đi vào `docs/`; quyết định vào `memory/decision-log.md`.
