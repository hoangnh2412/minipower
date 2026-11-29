# minipower-backend-observability-dotnet

Skill AI hướng dẫn **thiết lập observability (metric pipeline)** cho service .NET: OpenTelemetry → Prometheus → Grafana → Alert → vận hành. Gồm cả hai việc trong code Host: **telemetry** `Jarvis.OpenTelemetry` (trace, metric, log OTLP) và **health check** `Jarvis.HealthChecks` (liveness, startup, readiness).

Agent đọc [SKILL.md](SKILL.md) khi thực thi.

## Khi nào dùng

| Tình huống | Workflow |
|---|---|
| Service .NET mới cần metric production | [workflows/setup.md](workflows/setup.md) |
| Chỉ bật OTEL metric trên app | [workflows/otel-app.md](workflows/otel-app.md) |
| Prometheus chưa scrape được metric | [workflows/prometheus.md](workflows/prometheus.md) |
| Tạo / cập nhật dashboard Grafana | [workflows/grafana.md](workflows/grafana.md) |
| Gắn alert RAM, latency, GC, thread pool | [workflows/alerts.md](workflows/alerts.md) |
| Baseline, verify sau deploy, runbook | [workflows/operate.md](workflows/operate.md) |
| Project chưa có Jarvis OTEL | [workflows/telemetry-init.md](workflows/telemetry-init.md) — xem [§ Telemetry](#telemetry) |
| Thêm enrich / Redis / EF plug-in | [workflows/telemetry-add.md](workflows/telemetry-add.md) |
| Chưa có healthcheck Jarvis | [workflows/health-init.md](workflows/health-init.md) — xem [§ Health check](#health-check) |
| Thêm readiness PostgreSQL, Redis, … | [workflows/health-add.md](workflows/health-add.md) + `providers/health-*` |
| Bật HealthChecks UI dashboard | [workflows/health-ui.md](workflows/health-ui.md) |

## Cách gọi

```text
@backend/skills/minipower-backend-observability-dotnet/SKILL.md

Thiết lập observability cho API .NET {Product}:
- OTEL export qua collector
- Prometheus scrape + Grafana dashboard (HTTP, memory, GC, thread pool)
- Alert cơ bản + route Alertmanager
```

```text
@backend/skills/minipower-backend-observability-dotnet/workflows/grafana.md

Tạo dashboard Grafana với biến service_name / job / instance cho service backend mới.
```

## Telemetry

Thiết lập **Jarvis.OpenTelemetry** — trace, metric, log OTLP. Agent đọc [workflows/telemetry.md](workflows/telemetry.md) rồi workflow con; kiến trúc package, luồng bootstrap, background worker ở [reference/telemetry.md](reference/telemetry.md).

| Tình huống | Workflow |
|------------|----------|
| Project chưa có Jarvis OTEL | [workflows/telemetry-init.md](workflows/telemetry-init.md) |
| Thêm enrich / Redis / EF plug-in | [workflows/telemetry-add.md](workflows/telemetry-add.md) |

**Không dùng cho:** scaffold solution mới → [minipower-backend-scaffold-dotnet](../minipower-backend-scaffold-dotnet/README.md). Scaffold Jarvis mặc định đã gọi `AddJarvisOpenTelemetry` trong `HostLayerExtension`.

```text
@.opencode/skills/minipower-backend-observability-dotnet/workflows/telemetry-init.md

Init Jarvis OpenTelemetry cho MyApp.Host. OTLP qua biến môi trường.
```

```text
@.opencode/skills/minipower-backend-observability-dotnet/workflows/telemetry.md

Thêm Redis trace instrumentation + enrich header allowlist.
```

## Health check

Tích hợp **Jarvis.HealthChecks** — liveness, startup, readiness. Agent đọc [workflows/health.md](workflows/health.md) rồi workflow con.

| Tình huống | Workflow |
|------------|----------|
| Chưa có healthcheck Jarvis | [workflows/health-init.md](workflows/health-init.md) |
| Thêm PostgreSQL, Redis, … | [workflows/health-add.md](workflows/health-add.md) + `providers/health-*` |
| Bật HealthChecks UI dashboard | [workflows/health-ui.md](workflows/health-ui.md) |

Scaffold `minipower-backend-scaffold-dotnet` đã gọi `AddHealthChecks()` / `UseHealthChecks()` trong `HostLayerExtension` (`/health/live` tối thiểu; package `Jarvis.HealthChecks` 1.0.0 trên Host) — chỉ cần phần này khi thêm **readiness** (PostgreSQL, Redis, …) hoặc project chưa dùng Jarvis scaffold.

```text
@.opencode/skills/minipower-backend-observability-dotnet/workflows/health-add.md

Thêm readiness PostgreSQL cho MyApp.Host. ConnectionStrings:MainDb.
```

| Path | Mục đích |
|------|----------|
| `/health/live` | Liveness — không đặt DB |
| `/health/ready` | Readiness — DB, Redis, … |
| `/health/startup` | Startup probe |
| `/health` | Aggregate |
| `/healthchecks-ui` | Dashboard (khi `Ui.Enabled`) |

Quy tắc: `builder.AddHealthChecks()` **trước** readiness registrations · `app.UseHealthChecks()` cuối pipeline · `HealthChecks:DefaultTimeoutSeconds` (1–120) · không hardcode connection string. Bảng provider đầy đủ: [workflows/health.md](workflows/health.md).

## Phân biệt với skill khác

| Skill | Phạm vi |
|---|---|
| **minipower-backend-observability-dotnet** (skill này) | Pipeline hạ tầng + dashboard + alert + vận hành; telemetry + health check trong Host |
| [minipower-ops-metrics](../minipower-ops-metrics/README.md) | Lấy & phân tích metric khi sự cố |

## Cấu trúc

```text
minipower-backend-observability-dotnet/
├── SKILL.md
├── README.md
├── workflows/
│   ├── setup.md
│   ├── otel-app.md
│   ├── prometheus.md
│   ├── grafana.md
│   ├── alerts.md
│   ├── operate.md
│   ├── telemetry.md · telemetry-init.md · telemetry-add.md
│   └── health.md · health-init.md · health-add.md · health-ui.md
├── providers/
│   ├── telemetry-*/SKILL.md     (enrich, redis, entityframework, trace/metric/logging-plugin)
│   └── health-*/SKILL.md        (postgresql, mysql, mssql, oracle, redis, kafka, rabbitmq, minio, http, signalr)
├── reference/
│   ├── pipeline.md
│   ├── metric-families.md
│   └── telemetry.md
└── templates/
    ├── prometheus-scrape.yaml
    ├── prometheus-rules.yaml
    ├── alertmanager-route.yaml
    ├── grafana-variables.md
    ├── telemetry-program-setup.cs · telemetry-enrich-service.cs · telemetry-otel-appsettings.json
    └── health-program-setup.cs · health-base-healthcheck.cs
```
