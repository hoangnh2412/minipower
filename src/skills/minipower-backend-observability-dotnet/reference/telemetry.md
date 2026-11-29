# Jarvis.OpenTelemetry — kiến trúc & tham chiếu

Phần tham chiếu của [workflows/telemetry.md](../workflows/telemetry.md): kiến trúc package, luồng bootstrap, background worker. Agent đọc khi chạy [telemetry-init](../workflows/telemetry-init.md) / [telemetry-add](../workflows/telemetry-add.md).

## Kiến trúc

| Thành phần | Vai trò |
|------------|---------|
| `Jarvis.OpenTelemetry` | Hosting, options, instrumentation mặc định, middleware |
| `Jarvis.OpenTelemetry.Instrumentation.StackExchangeRedis` | Redis trace qua `ITraceInstrumentation` (tùy chọn) |

```
Jarvis.OpenTelemetry/
├── Abstractions/       # IEnrichTraceService, ITraceInstrumentation, …
├── Configuration/      # OTEL:Tracing | Metric | Logging
├── Extensions/         # AddJarvisOpenTelemetry, UseJarvisOpenTelemetry
├── Hosting/            # JarvisOpenTelemetryHostBuilder
├── Instrumentations/
├── Middleware/         # TraceEnrichment, LogEnrichment
└── SemanticConventions/
```

## Luồng bootstrap

1. `AddJarvisOpenTelemetry(configuration, configureServices)` — bind `OTEL`, đăng ký enricher ASP.NET.
2. Fluent: `.ConfigureResource()` → `.ConfigureLogging()` / `.ConfigureTrace()` / `.ConfigureMetric()`.
3. Plug-in đăng ký **trong** `configureServices` (trước `Build()`).
4. `app.UseJarvisOpenTelemetry()` — tags từ `IEnrichTraceService` / log scope.

**Lưu ý:** không `ClearProviders` — Serilog/NLog thêm riêng. Options snapshot lúc startup.

## Bootstrap tối thiểu

```csharp
builder.Services
    .AddJarvisOpenTelemetry(builder.Configuration, services => { })
    .ConfigureResource()
    .ConfigureLogging()
    .ConfigureTrace()
    .ConfigureMetric();

app.UseJarvisOpenTelemetry();
```

Mẫu: [templates/telemetry-program-setup.cs](../templates/telemetry-program-setup.cs), [templates/telemetry-otel-appsettings.json](../templates/telemetry-otel-appsettings.json).

## Background worker (cron)

Kế thừa `Jarvis.OpenTelemetry.HostedServices.BaseWorker` — mỗi cron tick chạy trong DI scope riêng, có **Activity** (trace) và **log scope** (`WorkerName` tag).

```csharp
public sealed class MyJobWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<MyJobWorker> logger)
    : BaseWorker(scopeFactory, logger)
{
    protected override string CronExpression => "0 */5 * * *";

    protected override async Task ExecuteJobAsync(
        IServiceProvider serviceProvider,
        CancellationToken cancellationToken)
    {
        // Resolve scoped services (UoW, DbContext) từ serviceProvider
    }
}
```

Đăng ký: `builder.Services.AddHostedService<MyJobWorker>()`.

Job EF multitenancy: [minipower-backend-entityframework-dotnet/README.md](../../minipower-backend-entityframework-dotnet/README.md) — `CreateAsyncScope` → `SwitchDbContextAsync` → `GetRepositoryAsync` lại.

Scaffold Jarvis mặc định đã gọi `AddJarvisOpenTelemetry` trong `HostLayerExtension` — xem [minipower-backend-scaffold-dotnet](../../minipower-backend-scaffold-dotnet/README.md).

## Checklist production

- Sampling: `Tracing:Sampler` + `TraceIdRatio`
- PII: allowlist header (`HttpTraceEnrichment`)
- `ExcludedPathPrefixes`: `/health`, `/swagger`
- OTLP secrets qua env — không commit

## Providers

| Provider | SKILL |
|----------|-------|
| Enrich | [providers/telemetry-enrich/SKILL.md](../providers/telemetry-enrich/SKILL.md) |
| Redis | [providers/telemetry-redis/SKILL.md](../providers/telemetry-redis/SKILL.md) |
| EF | [providers/telemetry-entityframework/SKILL.md](../providers/telemetry-entityframework/SKILL.md) |
| Trace plug-in | [providers/telemetry-trace-plugin/SKILL.md](../providers/telemetry-trace-plugin/SKILL.md) |
