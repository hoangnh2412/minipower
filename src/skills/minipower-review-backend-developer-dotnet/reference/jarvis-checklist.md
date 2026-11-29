# Jarvis framework checklist

Khi PR chạm `Jarvis.*` / layer extension — duyệt thêm các mục dưới đây (không thay checklist C# chung).

Bản đồ skill: [minipower-backend-scaffold-dotnet/templates/SKILLS.md](../../minipower-backend-scaffold-dotnet/templates/SKILLS.md). Chỉ flag issue có path trong diff.

## Layer & composition

* `Program.cs` / Host mỏng — logic DI nằm `*LayerExtension`, không reference Infrastructure implementation từ Domain/Application.
* Application không reference Infrastructure; Host → Application + Infrastructure.
* Scaffold/add module qua skill `*-dotnet` trong `.opencode/skills/` — không nhân đôi logic trong repo product.

## DI & thứ tự đăng ký

* **`AddJarvisCaching()` trước `AddEntityFramework()`** — thiếu → EF connection resolver cache sai ([minipower-backend-caching-dotnet](../../minipower-backend-caching-dotnet/SKILL.md), [minipower-backend-entityframework-dotnet](../../minipower-backend-entityframework-dotnet/SKILL.md)).
* `AddCoreDbContext` sau `AddEntityFramework`; overload 2 generic khi per-tenant connection.
* `AddJarvisOpenTelemetry(..., configureServices)` **trước** `Build()`; plug-in trong callback, không sau `Build()` ([minipower-backend-observability-dotnet › telemetry](../../minipower-backend-observability-dotnet/workflows/telemetry.md)).

## Multitenancy & UoW (EF)

* Sau `SwitchDbContextAsync` → **`GetRepositoryAsync` lại** — repository cũ giữ DbContext/tenant sai ([minipower-backend-entityframework-dotnet](../../minipower-backend-entityframework-dotnet/README.md)).
* UoW `SetTenantId`: `_switchedTenantId` / `ITenantIdResolverFactory` — **không** đọc `ICurrentTenantAccessor` nhầm scope.
* Batch Master + tenant: scope/UoW **riêng** mỗi tenant — không một UoW cho Master và tenant.
* Job/background: `CreateAsyncScope` → `SwitchDbContextAsync` → repo lại khi không có HTTP tenant.

## OpenTelemetry

* `ITraceInstrumentation` / `IMetricInstrumentation` / `ILoggingExporter` / exporter plug-in: **Singleton** — Scoped gây lỗi hoặc state không an toàn khi build provider.
* `app.UseJarvisOpenTelemetry()` khi dùng `IEnrichTraceService` / `IEnrichLogService`.
* `HttpTraceEnrichment`: **allowlist** header — không capture cookie/token/PII lên span.
* OTLP secret/headers: env hoặc secret store — không commit appsettings.
* Sampling / `ExcludedPathPrefixes` hợp lý với traffic (không `AlwaysOn` mù quáng trên prod lớn).

## Authentication & API

* `UseAuthentication()` → `UseAuthorization()` **trước** `MapControllers`.
* PackageId `Jarvis.Authentications.*` (có **s**) khớp reference.
* API Key: `IApiKeyProvider`; keys không hard-code trong repo ([minipower-backend-authentication-dotnet](../../minipower-backend-authentication-dotnet/README.md)).
* Swagger `SecuritySchemes` khớp scheme runtime ([minipower-backend-swashbuckle-dotnet](../../minipower-backend-swashbuckle-dotnet/README.md)).

## Caching & Redis

* `GetOrSetAsync` / `RemoveAsync` sau write — cache-aside đúng; `null` loader không ghi cache.
* Redis trace: `IConnectionMultiplexer` đăng ký **trước** instrumentation ([minipower-backend-observability-dotnet/providers/telemetry-redis](../../minipower-backend-observability-dotnet/providers/telemetry-redis/SKILL.md)).

## Khác

* SMTP / connection string / API keys trong config — placeholder + secret ngoài repo ([minipower-backend-notification-dotnet](../../minipower-backend-notification-dotnet/README.md)).
* Health: readiness vs liveness — không nhầm dependency ([minipower-backend-observability-dotnet § Health check](../../minipower-backend-observability-dotnet/README.md#health-check)).

## Pipeline & bootstrap Host

* `ApiResponseWrapper` `Includes` khớp route API thực tế.
* Thứ tự pipeline: `UseCoreCors` → `UseCoreMiddleware<ApiResponseWrapperMiddleware>` → `MapControllers`. Đặt `UseCoreMiddleware` **sau** `MapControllers` ⇒ middleware không chạy — build vẫn xanh, lỗi chỉ lộ lúc gọi API.
* Bỏ `AddCoreDomain()` khi app dùng `IWorkContext` / enricher tenant ⇒ `IWorkContext` **null lúc chạy**, enricher im lặng hỏng.
* `Jarvis.Mvc` kéo transitive `Jarvis.Common` + `Jarvis.DDD.Domain.Shared` + `Jarvis.OpenTelemetry` — soát khi PR thêm package trùng vai.

## Kiến trúc

* File đặt đúng layer, hướng phụ thuộc đúng chiều ([minipower-backend-architecture-dotnet](../../minipower-backend-architecture-dotnet/README.md)). Phần máy kiểm được đã có `{Product}.ArchitectureTests` lo — review chỉ soát phần **mềm**: entity public setter, `DateTime.Now` trong Domain, repository trả `IQueryable`, một transaction sửa nhiều aggregate root, ranh giới aggregate.
