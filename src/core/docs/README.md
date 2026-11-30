# Tài liệu Minipower

Tài liệu hướng dẫn **framework** Minipower (không nhầm với `{project}/docs/` — artifact dự án).

| File | Nội dung | Đọc khi |
|------|----------|---------|
| [tutorial.md](tutorial.md) | **Tutorial thực hành:** từ file mô tả sơ → từng bước ra DOC gì, skill nào | Bắt đầu dự án mới, chỉ có yêu cầu thô |
| [router-and-skills.md](router-and-skills.md) | Router, hook IDE, catalog skill, handoff theo loại việc, prereq intent | Hiểu dispatcher & phụ thuộc skill |
| [pipeline.md](pipeline.md) | Pipeline 6 phase, nguyên tắc, luồng artifact, phase→DOC | Hiểu quy trình & folder dự án |
| [parallel-work.md](parallel-work.md) | Multi-BA/SA/PM, sync, xung đột, dev tối thiểu | Lead team, dự án nhiều module |
| [channels.md](channels.md) | Skill kênh theo nhà cung cấp (`docs` · `tasks` · `chat` · `vcs`) | Chọn / cấu hình MCP một mặt công cụ |
| [token-guard.md](token-guard.md) | Hook chặn đọc/sửa lan man trên `docs/` | Làm việc trên repo `docs/` dự án |
| [decision-log.md](decision-log.md) | Lưu "tại sao": quyết định + phương án bị loại, recall, staleness | Chốt quyết định, lưu tri thức, người mới join |
| [../docs-skeleton/_governance/doc-versioning.md](../docs-skeleton/_governance/doc-versioning.md) | `version` tăng khi đổi nội dung; duyệt ghi `approved_by` / `approved_at` | Soạn / review DOC |

**Khác:**

| Resource | Mục đích |
|----------|----------|
| [../../agents/README.md](../../agents/README.md) | Agent theo vai + skill dùng chung `minipower-router*` |
| [../SKILL.md](../../skills/minipower-router/SKILL.md) | Router agent, init project |
| [../project-skeleton/README.md](../project-skeleton/README.md) | Người mới join **dự án** — cách đọc tài liệu |
