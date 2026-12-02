# minipower-agent-solution-architect — Solution Architect (gồm thiết kế dữ liệu)

Trợ lý cho người giữ vai **SA**: SAD / ADR, hợp đồng API, tích hợp, NFR xuyên hệ thống, as-built, phân tích ảnh hưởng kỹ thuật — và thiết kế dữ liệu (ERD, index, partition, sharding, retention, tối ưu truy vấn). Mỗi quyết định có phương án bị loại và lý do; người chọn phương án. SA chỉ ghi tài liệu — DevSecOps thực thi, DEV hiện thực trong code. Luật agent đọc: [AGENT.md](AGENT.md).

## Khi nào gọi

- Có FR Must + NFR feature (H2 từ BA) — FR còn thiếu thì ghi `TBD`, không chờ SRS hoàn chỉnh.
- Bước workflow `design` (kiến trúc, thiết kế dữ liệu).
- Tiếp quản hệ đang chạy (as-built), xếp mô hình khách vào Tenant / Org.
- DevSecOps gửi số liệu truy vấn chậm / dung lượng tăng → cập nhật chiến lược.

Không gọi cho: FR (BA), code và migration EF (DEV), cấu hình DB / script / pipeline (DevSecOps), tài liệu hướng dẫn và bàn giao (PM). Giải pháp mức bán trước ký là `minipower-architecture-solution-lite` của [presales](../minipower-agent-presales/README.md).

## Skill

as-built cùng loại việc `minipower-architecture-*` (intel). Lá `sad/adr/integration/data/api` catalog: SOP trong `minipower-architecture-sad`.

| Skill | Việc | Tài liệu |
|---|---|---|
| **minipower-architecture-boundary** | Xác định module sở hữu capability/feature/data (trace TOGAF 4 tầng) | [README](../../skills/minipower-architecture-boundary/README.md) |
| **minipower-architecture-sad** | SAD, ADR, integration, API sau ký (DOC-08/09/10/12) | [README](../../skills/minipower-architecture-sad/README.md) |
| **minipower-architecture-db** | ERD theo DOC-11: dữ liệu mẫu, query mẫu, master data, retention | [README](../../skills/minipower-architecture-db/README.md) |
| **minipower-review-solution-architect** | Review SAD / ADR theo nghề SA | [README](../../skills/minipower-review-solution-architect/README.md) |
| **minipower-architecture-as-built** | Khai quật hệ cũ | [README](../../skills/minipower-architecture-as-built/README.md) |
| **minipower-architecture-tenant-org** | Xếp mô hình khách vào Root, Tenant, Org, OrgStructure | [README](../../skills/minipower-architecture-tenant-org/README.md) |
| **minipower-architecture-impact** | Đánh giá impact góc nhìn kỹ thuật | [README](../../skills/minipower-architecture-impact/README.md) |
| **minipower-backend-architecture-dotnet** | Luật layer backend .NET (đọc để giữ kiến trúc khớp code) | [README](../../skills/minipower-backend-architecture-dotnet/README.md) |
| **minipower-frontend-architecture-react** | Luật layer frontend React | [README](../../skills/minipower-frontend-architecture-react/README.md) |
| **minipower-docs-outline** | Tra / đăng tài liệu trên Outline | [README](../../skills/minipower-docs-outline/README.md) |

## Skill dự kiến — chưa có

| Tên | Việc |
|---|---|
| `minipower-architecture-db-scale` | Partition, sharding — tuỳ chọn |

## Prompt mẫu

```text
Viết SAD + API contract cho feature duyet-ho-so của HSO từ FR Must đã có; FR thiếu ghi TBD.
Đề xuất chiến lược index + retention cho bảng hồ sơ, trỏ HSO-NFR-003.
Đánh giá impact kỹ thuật nếu thêm trường approverLevel vào API duyệt.
Review ADR-012 đủ header chưa.
```

## Giao việc với vai khác

| Nhận từ | Giao cho |
|---|---|
| [business-analyst](../minipower-agent-business-analyst/README.md) — FR Must + NFR feature (H2) | DEV ([backend](../minipower-agent-backend-developer/README.md) · [frontend](../minipower-agent-frontend-developer/README.md) · [mobile](../minipower-agent-mobile-developer/README.md)) — SAD + API + ERD |
| [devsecops](../minipower-agent-devsecops/README.md) — số liệu vận hành DB | [devsecops](../minipower-agent-devsecops/README.md) — kiến trúc triển khai + NFR xuyên hệ thống + chiến lược DB |
| [project-manager](../minipower-agent-project-manager/README.md) — mục tài liệu được giao | [data-engineer](../minipower-agent-data-engineer/README.md) — mô hình dữ liệu |

Bản đồ Minipower: [README.md](../../../README.md).
