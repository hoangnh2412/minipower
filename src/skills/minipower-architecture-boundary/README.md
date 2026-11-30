# minipower-architecture-boundary

Xác định module sở hữu capability/feature/business object — cho SA. Agent đọc [SKILL.md](SKILL.md).

## Khi nào dùng

- "Cái này thuộc module nào?"
- "Có nên tạo module mới cho X?"
- "Dữ liệu Y ai sở hữu, SAL hay CLI?"
- "Luồng A↔B nên dùng API hay event?"

**Không dùng cho:** viết SAD đầy đủ → [minipower-architecture-sad](../minipower-architecture-sad/README.md) · đánh giá impact thay đổi → [minipower-architecture-impact](../minipower-architecture-impact/README.md) · reverse-engineer code → [minipower-architecture-as-built](../minipower-architecture-as-built/README.md).

## Prompt mẫu

```text
Capability "quản lý hạn mức phê duyệt" thuộc module nào?
```

```text
Business object "biên bản nghiệm thu" — ai là System of Record: MAT hay WRK?
```

```text
BIL cần đọc biểu phí từ FEE — dùng pattern nào?
```

## Quy trình (tóm tắt)

5 bước: Restate → Trace tầng 1–2 (Capability + Process) → Trace tầng 3 (áp câu phân xử) → Verdict → Action.

Phương pháp luận chi tiết: `togaf-4-layer-methodology.md` trong `docs/_shared/sad/` của dự án (nếu có).

## Liên quan

- Góc nghiệp vụ — [minipower-analyze-impact](../minipower-analyze-impact/README.md)
- Bản đồ vai: [solution-architect](../../agents/minipower-agent-solution-architect/README.md)
