---
name: minipower-plan-project
description: Lập WBS estimate Story Point kế hoạch dự án DOC-14 DOC-15, theo dõi rủi ro tiến độ. Dùng khi planning, roadmap, project plan — không ULNL, không sửa FR.
metadata:
  workflow: github
  version: 2.0.1
---

# minipower-plan-project

Kế hoạch / WBS / estimate (DOC-14/15). Rubric: [complexity-rubric.md](complexity-rubric.md). Việc theo dõi bằng `workflows/` (bước + `status`) khi `tasks=none`.

Phân rã Epic · Feature · Story · Task — luật loại việc, AC, estimate không đếm đôi, log giờ đúng cấp: [reference/work-breakdown.md](reference/work-breakdown.md) (tool-neutral; lá kênh `tasks/` dùng chung khi soạn bảng L2).

Module có breakdown kỹ thuật từ [minipower-backend-plan-dotnet](../minipower-backend-plan-dotnet/SKILL.md)/[minipower-frontend-plan-react](../minipower-frontend-plan-react/SKILL.md) → đọc thêm để size Story/Task sát hơn; không có vẫn lập WBS được như cũ (ADR-045).

Hướng dẫn người: [README.md](README.md).
