# minipower-agent-data-engineer — Data Engineer

Trợ lý cho người giữ vai **DA / Data Engineer**: pipeline đưa dữ liệu từ nguồn về kho phân tích, mô hình Bronze / Silver / Gold, kiểm chất lượng dữ liệu, lineage — chạy lại không nhân đôi dữ liệu, mỗi cột Gold truy được về nguồn. Người duyệt pipeline. Luật agent đọc: [AGENT.md](AGENT.md).

**Agent khung** — chưa có skill chuyên môn, platform dữ liệu khai báo sau; agent vẫn dùng được theo phần lời của `AGENT.md` + skill dùng chung `minipower-router*`.

## Khi nào gọi

- Có mô hình dữ liệu (SA) + danh sách nguồn (BA) — bước workflow `develop` phần data.
- Nguồn dữ liệu không như mô tả → cần báo BA + SA kèm bằng chứng.

Không gọi cho: schema OLTP (SA thiết kế, DEV hiện thực), báo cáo nghiệp vụ (BA).

## Skill

Chưa có skill chuyên môn — chủ repo bổ sung.

## Skill dự kiến — chưa có

| Tên | Việc |
|---|---|
| `minipower-data-pipeline-{stack}` | Pipeline theo stack |
| `minipower-data-model` | Mô hình Bronze / Silver / Gold |
| `minipower-review-data-engineer` | Review pipeline: idempotent, chất lượng dữ liệu, lineage |

## Prompt mẫu

```text
Dựng pipeline nạp hồ sơ từ CSDL nghiệp vụ về tầng Bronze, chạy lại không nhân đôi.
Soát lineage tầng Gold: cột nào chưa truy được về nguồn.
```

## Giao việc với vai khác

| Nhận từ | Giao cho |
|---|---|
| [solution-architect](../minipower-agent-solution-architect/README.md) — mô hình dữ liệu | [quality-control](../minipower-agent-quality-control/README.md) — pipeline để kiểm |
| [business-analyst](../minipower-agent-business-analyst/README.md) — danh sách nguồn | [devsecops](../minipower-agent-devsecops/README.md) — build artifact (H6) |

Bản đồ Minipower: [README.md](../../../README.md).
