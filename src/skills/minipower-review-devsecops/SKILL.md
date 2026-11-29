---
name: minipower-review-devsecops
description: Review bảo mật thiết kế trên SAD, ERD, API spec DOC-08/11/12: client không tin cậy, tách tenant, lỗi an toàn, kênh TLS, sample không secret/PII. Dùng khi kiểm bảo mật thiết kế, security review tài liệu — không review code.
metadata:
  workflow: github
  version: 1.0.0
---

# minipower-review-devsecops

QĐ-13. Soát **tài liệu** thiết kế, không soát code. Verdict PASS / BLOCK do **người** ký — máy không chặn.

Fan-out **một subagent / chiều**; agent chính dedup finding theo `{DOC}#{section/ID}`. Không tự sửa DOC của owner khác.

## Chiều bảo mật thiết kế

| Chiều | DOC | Soát gì | Finding điển hình |
|-------|-----|---------|-------------------|
| **Bảo mật thiết kế** | DOC-08 · DOC-11 · DOC-12 | Client là vùng không tin cậy — rule nhạy cảm enforce ở API / worker · tenant tách logic, không "client chọn tenant" · một danh tính một nguồn (phiên Jarvis) · lỗi an toàn: không stack, không cấu trúc nội bộ, không dữ liệu người khác · kênh ra/vào có TLS, xác thực đối tác, timeout · ERD / API spec không chứa secret hay PII thật trong sample | Quyền chỉ ở UI · sample row MST thật · webhook không xác minh chữ ký |

Chiều bảo mật thiết kế thêm 2026-10-22 (ADR-041) — tiêu chí chung mọi dự án Jarvis; dự án có convention riêng (`docs/00-governance/`) thì soát thêm theo file đó, không thay bảng này.

Chiều view · ADR · ERD · API ở [minipower-review-solution-architect](../minipower-review-solution-architect/SKILL.md). Review code: [minipower-review-backend-developer-dotnet](../minipower-review-backend-developer-dotnet/SKILL.md) · [minipower-review-frontend-developer-react](../minipower-review-frontend-developer-react/SKILL.md).

## Output

Mỗi finding: `{DOC}#{section/ID}` · chiều · mức (BLOCK / WARN / NOTE) · vì sao · gợi ý sửa. Kết: PASS / BLOCK đề xuất — người ký.

Hướng dẫn người: [README.md](README.md).
