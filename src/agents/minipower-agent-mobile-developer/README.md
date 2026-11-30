# minipower-agent-mobile-developer — Mobile Developer

Trợ lý cho người giữ vai **DEV mobile**: breakdown, code app đúng thiết kế và API, build, phát hành nội bộ — mạng chập chờn là mặc định, pin và dung lượng là tài nguyên. Người duyệt diff trước khi commit. Luật agent đọc: [AGENT.md](AGENT.md).

**Agent khung** — chưa có skill chuyên môn, platform mobile khai báo sau; agent vẫn dùng được theo phần lời của `AGENT.md` + skill dùng chung `minipower-router*`.

## Khi nào gọi

- Prototype + API có — bước workflow `develop` / `plan` phần mobile, hoặc `fix` của `bugfix`.
- Soát API contract có hợp mobile không (payload, phân trang, offline).

Không gọi cho: đổi API (SA), đổi thiết kế (Designer).

## Skill

Chưa có skill chuyên môn — chủ repo bổ sung.

## Skill dự kiến — chưa có

| Tên | Việc |
|---|---|
| `minipower-mobile-scaffold-{stack}` | Dựng app theo stack |
| `minipower-mobile-architecture-{stack}` | Đặt file, layer |
| `minipower-mobile-plan-{stack}` | Breakdown cho PM lập WBS |
| `minipower-review-mobile-developer-{stack}` | Review diff trước MR |

## Prompt mẫu

```text
Breakdown màn duyệt hồ sơ trên mobile từ HSO-UC-002 + API contract — liệt kê chỗ API chưa hợp offline.
Soát API danh sách hồ sơ: payload có quá lớn, có phân trang chưa.
```

## Giao việc với vai khác

| Nhận từ | Giao cho |
|---|---|
| [designer](../minipower-agent-designer/README.md) — prototype | [quality-control](../minipower-agent-quality-control/README.md) — build để test |
| [solution-architect](../minipower-agent-solution-architect/README.md) — API contract | [devsecops](../minipower-agent-devsecops/README.md) — build artifact (H6) |
| [project-manager](../minipower-agent-project-manager/README.md) — việc theo WBS | |

Bản đồ Minipower: [README.md](../../../README.md).
