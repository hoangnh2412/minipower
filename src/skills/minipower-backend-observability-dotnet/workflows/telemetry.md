# Jarvis.OpenTelemetry — Orchestrator

Skill điều phối gắn `Jarvis.OpenTelemetry` vào ASP.NET Core minimal hosting.

Kiến trúc & hướng dẫn: [reference/telemetry.md](../reference/telemetry.md).

## Khi nào dùng workflow nào

| Tình huống | Workflow |
|---|---|
| Project chưa có Jarvis OTEL | [workflows/telemetry-init.md](telemetry-init.md) |
| Đã có core, cần thêm instrumentation/enricher | [workflows/telemetry-add.md](telemetry-add.md) |

## Quy tắc cốt lõi

- `AddJarvisOpenTelemetry(configuration, configureServices)` → `.ConfigureResource()` → `.ConfigureLogging()` / `.ConfigureTrace()` / `.ConfigureMetric()`.
- Plug-in (`ITraceInstrumentation`, enricher, …) đăng ký **trong** callback `configureServices` (trước `Build()`).
- `app.UseJarvisOpenTelemetry()` khi cần tag trace / log scope từ `IEnrich*`.
- Config theo signal: `OTEL:Tracing`, `OTEL:Metric`, `OTEL:Logging`.
- `HttpTraceEnrichment`: allowlist header — không capture toàn bộ header.
- Không hard-code OTLP secrets; dùng env / secret store.
- Jarvis logging **không** `ClearProviders` — Serilog/NLog thêm riêng.
- Options snapshot lúc startup — đổi config runtime cần restart.

## Templates

- [templates/telemetry-program-setup.cs](../templates/telemetry-program-setup.cs) — `Program.cs` tối thiểu
- [templates/telemetry-enrich-service.cs](../templates/telemetry-enrich-service.cs) — `IEnrichTraceService` / `IEnrichLogService`
- [templates/telemetry-otel-appsettings.json](../templates/telemetry-otel-appsettings.json) — mẫu section `OTEL`

## Providers (atomic)

Chỉ đọc provider cần dùng:

| Provider | Path |
|---|---|
| Enrich trace/log | [providers/telemetry-enrich/SKILL.md](../providers/telemetry-enrich/SKILL.md) |
| Redis trace | [providers/telemetry-redis/SKILL.md](../providers/telemetry-redis/SKILL.md) |
| EF Core trace | [providers/telemetry-entityframework/SKILL.md](../providers/telemetry-entityframework/SKILL.md) |
| Custom trace plug-in | [providers/telemetry-trace-plugin/SKILL.md](../providers/telemetry-trace-plugin/SKILL.md) |
| Custom metric plug-in | [providers/telemetry-metric-plugin/SKILL.md](../providers/telemetry-metric-plugin/SKILL.md) |
| Custom log exporter | [providers/telemetry-logging-plugin/SKILL.md](../providers/telemetry-logging-plugin/SKILL.md) |

## Biến môi trường OTLP (tham chiếu)

| Mục đích | Ví dụ |
|---|---|
| OTLP chung | `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS` |
| Trace | `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` |
| Metrics | `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT` |
| Logs | `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT` |
| Resource | `OTEL_RESOURCE_ATTRIBUTES`, `OTEL_SERVICE_NAME` |

## Output bắt buộc

- Thay đổi `Program.cs`
- `appsettings.json` section `OTEL` (khi đổi config)
- Checklist: OTLP endpoint/env, sampling, allowlist header, plug-in singleton
- Code C# theo [minipower-backend-convention-dotnet](../../minipower-backend-convention-dotnet/SKILL.md) — `dotnet format --verify-no-changes` sạch trên file đã chạm
- File đặt đúng layer + hướng phụ thuộc theo [minipower-backend-architecture-dotnet](../../minipower-backend-architecture-dotnet/SKILL.md) — `dotnet test -c Debug` xanh, kể cả `{Product}.ArchitectureTests`

## Background worker

Kế thừa `Jarvis.OpenTelemetry.HostedServices.BaseWorker` — cron + trace/log scope mỗi tick. Chi tiết: [reference/telemetry.md](../reference/telemetry.md#background-worker-cron).

## Checklist production

- Sampling: `Tracing:Sampler` + `TraceIdRatio` hợp lý
- PII: allowlist header chặt
- Cardinality: tag ổn định
- Noise: `ExcludedPathPrefixes` cho `/health`, `/swagger`
- Secrets: OTLP headers qua env, không commit
