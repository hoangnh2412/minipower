# Jarvis.HealthChecks — Orchestrator

Skill điều phối tích hợp `Jarvis.HealthChecks` vào ASP.NET Core minimal hosting.

## Khi nào dùng workflow nào

| Tình huống | Workflow |
|---|---|
| Project chưa có healthcheck | [workflows/health-init.md](health-init.md) |
| Đã có core, cần thêm dependency | [workflows/health-add.md](health-add.md) |
| Đã có core, cần dashboard UI | [workflows/health-ui.md](health-ui.md) |

## Quy tắc cốt lõi

- Gọi `builder.AddHealthChecks()` (Jarvis) **trước** readiness registrations.
- Gọi `app.UseHealthChecks()` sau khi build pipeline.
- Liveness = process/runtime; readiness = infrastructure dependencies.
- Không đặt database vào liveness.
- Config path đầy đủ: `ConnectionStrings:MainDb` — không hardcode.
- Timeout: `HealthChecks:DefaultTimeoutSeconds`, clamp 1–120.

## Endpoints

| Endpoint | Mục đích |
|---|---|
| `/health/live` | Liveness |
| `/health/ready` | Readiness |
| `/health/startup` | Startup probe |
| `/health` | Aggregate |
| `/health/prometheus` | Prometheus metrics (khi bật) |
| `/healthchecks-ui` | Dashboard SPA — xem [workflows/health-ui.md](health-ui.md) |
| `/healthchecks-api` | JSON API cho SPA |

## Templates

- [templates/health-program-setup.cs](../templates/health-program-setup.cs) — `Program.cs` tối thiểu
- [templates/health-base-healthcheck.cs](../templates/health-base-healthcheck.cs) — custom `IHealthCheck` + extension readiness

## Providers (atomic)

Chỉ đọc provider cần dùng:

| Provider | Path |
|---|---|
| PostgreSQL | [providers/health-postgresql/SKILL.md](../providers/health-postgresql/SKILL.md) |
| MySQL | [providers/health-mysql/SKILL.md](../providers/health-mysql/SKILL.md) |
| SQL Server | [providers/health-mssql/SKILL.md](../providers/health-mssql/SKILL.md) |
| Oracle | [providers/health-oracle/SKILL.md](../providers/health-oracle/SKILL.md) |
| Redis | [providers/health-redis/SKILL.md](../providers/health-redis/SKILL.md) |
| Kafka | [providers/health-kafka/SKILL.md](../providers/health-kafka/SKILL.md) |
| RabbitMQ | [providers/health-rabbitmq/SKILL.md](../providers/health-rabbitmq/SKILL.md) |
| MinIO | [providers/health-minio/SKILL.md](../providers/health-minio/SKILL.md) |
| HTTP | [providers/health-http/SKILL.md](../providers/health-http/SKILL.md) |
| SignalR | [providers/health-signalr/SKILL.md](../providers/health-signalr/SKILL.md) |

## Cấu trúc code trong project

```text
HealthChecks/
├── *HealthCheck.cs              # custom IHealthCheck (nếu cần)
└── ReadinessHealthCheckExtensions.cs
```

- Mỗi dependency một file `*HealthCheck.cs` hoặc registration riêng trong extension.
- Gom registration tại `*ReadinessHealthCheckExtensions.cs`.
- Không nhét toàn bộ readiness logic vào `Program.cs`.

## Output bắt buộc

- Thay đổi `Program.cs`
- Extension/readiness registration
- `appsettings.json` (`HealthChecks:Readiness`; `HealthChecks:Ui` theo [workflows/health-ui.md](health-ui.md))
- Code C# theo [minipower-backend-convention-dotnet](../../minipower-backend-convention-dotnet/SKILL.md) — `dotnet format --verify-no-changes` sạch trên file đã chạm
- File đặt đúng layer + hướng phụ thuộc theo [minipower-backend-architecture-dotnet](../../minipower-backend-architecture-dotnet/SKILL.md) — `dotnet test -c Debug` xanh, kể cả `{Product}.ArchitectureTests`

## Checklist validation

### Wiring & packages

- [ ] Package `Jarvis.HealthChecks` (và provider NuGet nếu có readiness)
- [ ] `builder.AddHealthChecks()` **trước** readiness registrations
- [ ] `app.UseHealthChecks()` sau pipeline (trước `Run`)
- [ ] `dotnet build` thành công

### Probe endpoints (mọi môi trường)

- [ ] `GET /health/live` → 200 (không phụ thuộc DB)
- [ ] `GET /health/startup` → 200 sau app started
- [ ] `GET /health/ready` → 200 khi deps healthy; 503 khi một dep down
- [ ] `GET /health` → JSON aggregate (API key nếu đã cấu hình `DetailedEndpointApiKey`)
- [ ] Probe **không cần JWT** (anonymous, không 401/403)
- [ ] Readiness checks gắn tag `readiness`; không có DB trên liveness

### Readiness (khi đã thêm provider)

- [ ] `HealthChecks:Readiness` dùng config key path, resolve được giá trị
- [ ] `DefaultTimeoutSeconds` trong khoảng 1–120
- [ ] Mỗi provider đã đăng ký trong `*ReadinessHealthCheckExtensions.cs`
- [ ] Tắt từng dependency → `/health/ready` phản ánh Unhealthy

### Prometheus (khi bật)

- [ ] `EnablePrometheusMetrics: true`
- [ ] `GET /health/prometheus` trả metrics

### HealthChecks UI (khi bật — [workflows/health-ui.md](health-ui.md))

- [ ] `HealthChecks:Ui:Enabled` đúng môi trường (Production thường `false`)
- [ ] `Endpoints[].Uri` tuyệt đối, khớp URL Kestrel
- [ ] `GET /healthchecks-ui` mở dashboard
- [ ] UI worker poll thành công (không 401 trên `/health/*`)
