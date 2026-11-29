# Roles — lăng kính hỗ trợ con người

Mỗi vai trò là **một góc nhìn để AI hỗ trợ đúng người đó ra quyết định** — **không** phải agent tự chạy hay tự bàn giao (ADR 2026-07-20 §0, §3.3). Con người giữ vai trò, AI soi theo lăng kính đó: nhắc mục tiêu, deliverable, checklist và **câu hỏi cần hỏi**.

Mỗi file gồm: **Goal · Deliverables · Checklist · Câu hỏi cần hỏi**. Ngắn, tool-agnostic.

## Chỉ mục vai trò

**Dữ liệu** ở [hooks/lib/rules.json](../hooks/lib/rules.json) (`roles` — 12 vai, ADR-047 QĐ-3). Bảng dưới **sinh tự động** (`npm run gen`). Các file vai cũ trong thư mục này (`BA.md`, `PM.md`, …) giữ làm đầu vào khi viết agent ở đợt 4.

<!-- BEGIN generated: roles-index (nguồn: hooks/lib/rules.json — chạy `npm run gen`) -->

| Vai | Chức danh | Agent |
|-----|-----------|-------|
| **presales** | Presales / Solution Consultant | `minipower-agent-presales` |
| **business-analyst** | Business Analyst (+ Product Owner) | `minipower-agent-business-analyst` |
| **designer** | UI/UX Designer (prototype HTML/CSS/JS) | `minipower-agent-designer` |
| **project-manager** | Project Manager (+ Scrum Master, quản lý tài liệu dự án) | `minipower-agent-project-manager` |
| **solution-architect** | Solution Architect (gồm thiết kế dữ liệu) | `minipower-agent-solution-architect` |
| **backend-developer** | Backend Developer (.NET / Jarvis) | `minipower-agent-backend-developer` |
| **frontend-developer** | Frontend Developer (React / @platform/core) | `minipower-agent-frontend-developer` |
| **mobile-developer** | Mobile Developer | `minipower-agent-mobile-developer` |
| **data-engineer** | Data Engineer | `minipower-agent-data-engineer` |
| **quality-control** | QC — Test Automation | `minipower-agent-quality-control` |
| **devsecops** | DevSecOps (DevOps + Security + SRE + thực thi CSDL) | `minipower-agent-devsecops` |
| **support** | Support / Maintenance | `minipower-agent-support` |

<!-- END generated: roles-index -->

## Kết nối

- Chọn vai trò theo giai đoạn: bảng vai trong [SAMPLE-agents.md](../templates/SAMPLE-agents.md) mục 2. Hook gắn `State:` / `Role:` từ `phase_meta`.
- Trước khi thực thi: [readiness-gate](../../skills/minipower-router-readiness/SKILL.md). Thứ tự đọc DOC: SAMPLE mục 2.
- Vai trò **không** thay con người quyết — chỉ hỗ trợ. Quyết định lớn → ghi [decision-log](../docs/decision-log.md).
