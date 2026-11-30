# minipower-agent-support — Support / Maintenance

Trợ lý cho người giữ vai **Support**: tiếp nhận yêu cầu và sự cố sau go-live, phân loại (lỗi / yêu cầu mới / hỏi đáp), chẩn đoán ban đầu, trả lời khách theo tài liệu, chuyển đúng vai. Phân loại đúng quan trọng hơn sửa nhanh. Người quyết mức nghiêm trọng và việc có mở CR không. Luật agent đọc: [AGENT.md](AGENT.md).

## Khi nào gọi

- Có go-live + runbook (DevSecOps) và một phiếu / câu hỏi / sự cố từ khách.
- Bước workflow `diagnose` của `bugfix`.
- Tài liệu bàn giao thiếu / sai → báo PM.

Không gọi cho: sửa code, sửa FR, mở CR (người quyết, BA soạn), quản lý sổ tài liệu — `minipower-doc-registry` / `minipower-doc-publish` nay thuộc [project-manager](../minipower-agent-project-manager/README.md).

## Skill

| Skill | Việc | Tài liệu |
|---|---|---|
| **minipower-ops-incident** | Ghi sự cố | [README](../../skills/minipower-ops-incident/README.md) |
| **minipower-analyze-impact** | Yêu cầu chạm FR nào (góc nghiệp vụ) | [README](../../skills/minipower-analyze-impact/README.md) |
| **minipower-docs-outline** | Tra tài liệu để trả lời khách | [README](../../skills/minipower-docs-outline/README.md) |
| **minipower-tasks-openproject** | Ticket OpenProject | [README](../../skills/minipower-tasks-openproject/README.md) |
| **minipower-tasks-lark** | Ticket Lark | [README](../../skills/minipower-tasks-lark/README.md) |
| **minipower-tasks-github** | Ticket GitHub Issue | [README](../../skills/minipower-tasks-github/README.md) |
| **minipower-chat-lark** | Nhắn nhóm, báo SEV | [README](../../skills/minipower-chat-lark/README.md) |

## Prompt mẫu

```text
Phân loại phiếu khách gửi sáng nay: lỗi, yêu cầu mới hay hỏi đáp; ghi bước tái hiện và vai nhận.
Khách hỏi vì sao hồ sơ cần duyệt 2 cấp — tra quyết định gốc rồi trả lời theo tài liệu.
SEV1 đăng nhập lỗi toàn hệ thống — báo người và DevSecOps ngay.
```

## Giao việc với vai khác

| Nhận từ | Giao cho |
|---|---|
| khách | DEV ([backend](../minipower-agent-backend-developer/README.md) · [frontend](../minipower-agent-frontend-developer/README.md) · [mobile](../minipower-agent-mobile-developer/README.md)) — lỗi |
| [devsecops](../minipower-agent-devsecops/README.md) — go-live + runbook | [devsecops](../minipower-agent-devsecops/README.md) — hạ tầng |
| | [business-analyst](../minipower-agent-business-analyst/README.md) — yêu cầu mới |
| | [project-manager](../minipower-agent-project-manager/README.md) — tài liệu thiếu / sai |

Bản đồ Minipower: [README.md](../../../README.md).
