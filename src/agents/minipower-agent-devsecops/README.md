# minipower-agent-devsecops — DevSecOps (DevOps + Security + SRE + thực thi CSDL)

Trợ lý cho người giữ vai **DevSecOps**: CI/CD, hạ tầng, triển khai, runbook, giám sát, sự cố + postmortem, rà bảo mật thiết kế và cấu hình, secret theo môi trường — và thực thi CSDL (`ops/db/`) theo chiến lược của SA. Mọi thay đổi production có đường lùi và **luôn** có người duyệt. Luật agent đọc: [AGENT.md](AGENT.md).

## Khi nào gọi

- Có kiến trúc triển khai + NFR xuyên hệ thống (SA) — dựng pipeline, hướng dẫn triển khai, runbook.
- Bước workflow `deliver` phần triển khai.
- Sự cố production, postmortem; số liệu Grafana / Prometheus để chẩn đoán.
- Soát bảo mật thiết kế (SAD · ERD · API spec), secret, log.
- Job retention / rotate, script DB, apply migration EF qua pipeline.

Không gọi cho: thiết kế ERD / chiến lược index / partition / retention, tối ưu truy vấn (SA); code tính năng, sửa `backend/` (DEV).

## Skill

Loại việc `ops` (`minipower-ops-*`): chẩn đoán sự cố production hôm nay; cài đặt server, CI/CD, deploy mai này (ADR-023). Skill là **lá-rời** — mỗi lá tự đứng trên menu loader với description sắc, không qua router.

| Skill | Việc | Tài liệu |
|---|---|---|
| **minipower-ops-metrics** | Thu thập metrics Grafana / Prometheus → JSON chuẩn hoá cho AI | [README](../../skills/minipower-ops-metrics/README.md) |
| **minipower-ops-deploy** | DOC-17 / cutover / runbook triển khai | [README](../../skills/minipower-ops-deploy/README.md) |
| **minipower-ops-incident** | Incident report + postmortem | [README](../../skills/minipower-ops-incident/README.md) |
| **minipower-review-devsecops** | Review bảo mật thiết kế DOC-08/11/12 (SAD · ERD · API spec) | [README](../../skills/minipower-review-devsecops/README.md) |
| **minipower-backend-entityframework-dotnet** | Apply migration EF qua CI | [README](../../skills/minipower-backend-entityframework-dotnet/README.md) |
| **minipower-vcs-gitlab** | Pipeline, MR GitLab | [README](../../skills/minipower-vcs-gitlab/README.md) |

## Sẽ có — viết dần, không tạo folder rỗng (ADR-023 QĐ-3)

| Skill dự kiến | Việc |
|---|---|
| `minipower-ops-db` | Cấu hình DB, script, job, backup theo chiến lược SA |
| `minipower-ops-memory-leak-dotnet` | Chẩn đoán memory leak .NET (GC, heap) |
| `minipower-ops-deadlock-dotnet` | Chẩn đoán deadlock .NET (thread pool) |
| `minipower-ops-log-flow` | Đọc log vẽ sơ đồ luồng |

Các skill case dùng `minipower-ops-metrics` làm tầng lấy số liệu; hậu tố `-dotnet` chỉ gắn khi thật sự stack-bound.

## Prompt mẫu

```text
Soạn runbook deploy staging kèm rollback và tiêu chí go / no-go.
Ghi incident SEV2 tối qua + postmortem không đổ lỗi.
Lấy panel 6h của job đồng bộ hồ sơ — truy vấn nào chậm, giao SA kèm số liệu.
Viết job retention theo docs/_shared/db/retention-rotation, header trỏ mục chiến lược.
```

## Giao việc với vai khác

| Nhận từ | Giao cho |
|---|---|
| [solution-architect](../minipower-agent-solution-architect/README.md) — kiến trúc triển khai, chiến lược DB | [solution-architect](../minipower-agent-solution-architect/README.md) — số liệu vận hành DB |
| [quality-control](../minipower-agent-quality-control/README.md) — bộ test | [support](../minipower-agent-support/README.md) — go-live + runbook |
| [support](../minipower-agent-support/README.md) — sự cố hạ tầng | [project-manager](../minipower-agent-project-manager/README.md) — trạng thái release |

Cài OTEL / telemetry / healthcheck vào app .NET là phía **code** — [backend-developer](../minipower-agent-backend-developer/README.md); `ops` đứng phía **vận hành**. Incident report / postmortem sống ở `docs/_shared/incidents/` của dự án đích.

Bản đồ Minipower: [README.md](../../../README.md).
