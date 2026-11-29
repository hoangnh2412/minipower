# minipower-backend-entityframework-dotnet

Skill tích hợp **Jarvis.EntityFramework** — repository, multitenancy, UoW. Agent đọc [SKILL.md](SKILL.md).

## Khi nào dùng

| Tình huống | Workflow |
|------------|----------|
| Chưa có EF Jarvis | [workflows/init.md](workflows/init.md) |
| Đổi mô hình DB / custom resolver | [workflows/add.md](workflows/add.md) + [patterns/](patterns/) |
| Đổi entity / model → migration mới, apply ngoài Host, script SQL | [workflows/migration.md](workflows/migration.md) — xem [§ Migration](#migration) |
| Bật `ConnectionStrings:AutoMigrate` trên Host | [workflows/auto-migrate.md](workflows/auto-migrate.md) — xem [§ Auto migrate](#auto-migrate) |

Scaffold `minipower-backend-scaffold-dotnet` đã wire Caching + EF trong Infrastructure — dùng skill khi đổi pattern hoặc project chưa Jarvis.

## Cách gọi

```text
@.opencode/skills/minipower-backend-entityframework-dotnet/patterns/single-db/SKILL.md

Cấu hình EF single DB multitenancy cho MyApp.
```

## Migration

Vòng đời EF Core migration **ngoài Host start**: tạo / xoá migration, apply bằng CLI hoặc CI, sinh script SQL cho production, bố trí thư mục `Migrations/` khi nhiều DbContext. Agent đọc [workflows/migration.md](workflows/migration.md).

> Skeleton — ruột đang chờ duyệt. Các workflow con `workflows/migration-*` chưa tạo.

| Tình huống | Hành động |
|---|---|
| Đổi entity / Fluent config, cần migration mới | Đọc workflows/migration.md § Quy tắc cốt lõi — luôn `dotnet ef migrations add`, không sửa migration cũ |
| Apply migration trên dev local / CI / DBA | `workflows/migration-apply.md` _(chưa tạo)_ |
| Cần script SQL cho production (`AutoMigrate` = false) | `workflows/migration-script.md` _(chưa tạo)_ |
| Nhiều DbContext, tách project migration | `reference/migration-layout.md` _(chưa tạo)_ |

Không dùng cho: apply lúc Host start → [§ Auto migrate](#auto-migrate); quyết `Migrations/` nằm layer nào → [minipower-backend-architecture-dotnet](../minipower-backend-architecture-dotnet/README.md).

```text
@.opencode/skills/minipower-backend-entityframework-dotnet/workflows/migration.md

Thêm cột Status cho Order trong AppDbContext — tạo migration mới, không sửa migration cũ.
```

Quy tắc (tóm tắt):

- Migration **chỉ thêm, không sửa** — kể cả thay đổi nhỏ nhất.
- Mỗi DbContext một migration (`--context`); nhiều DbContext → thư mục con `Migrations/Identity`, `Migrations/System` (tên DbContext bỏ hậu tố).
- Production apply bằng script idempotent, không `AutoMigrate`.
- _TBD — 1–2 dòng về xoá migration và đặt tên, sau khi anh chốt._

## Auto migrate

Auto migrate EF khi Host start — chỉ hai API `EnsureMigrateDb` / `EnsureMigrateTemplateDb` (`Platform.ORM.EntityFramework`). Agent đọc [workflows/auto-migrate.md](workflows/auto-migrate.md) — chọn API theo UoW vs tenant template + `ITenantEntity`. Chưa có EF Jarvis → [workflows/init.md](workflows/init.md) trước.

```text
@.cursor/skills/minipower-backend-entityframework-dotnet/workflows/auto-migrate.md

Thêm auto migrate Host cho MyApp — App UoW + tenant DbContext có ITenantEntity.
```

SSOT Jarvis: `jarvis/frameworks/Platform.ORM.EntityFramework/AppBuilderExtension.cs`, `jarvis/Sample/Program.cs`.

---

## Multitenancy & DbContext (tham chiếu)

## Hai mô hình cơ sở dữ liệu

### Shared database (nhiều tenant trên một DB)

- Một (hoặc vài) connection string chung; phân tách bằng cột `TenantId` (`Guid`) trên entity `ITenantEntity`.
- `BaseStorageContext` áp global query filter `TenantId == context.TenantId`.
- `BaseUnitOfWork` gọi `SetTenantId(Guid?)` từ `ITenantIdResolverFactory` sau mỗi lần factory tạo context.
- Resolver mặc định: header (`X-Tenant-Id`) → claim (`GroupSid`) → query (`tenantId`) → host.

### Dedicated database (một tenant — một DB)

- Connection string khác theo tenant (`ITenantConnectionStringResolver`, Master DB, config).
- Mỗi tenant: **DbContext instance mới** — không đổi connection trên context đã query.

## Đăng ký DI

```csharp
builder.AddJarvisCaching();   // bắt buộc trước EF
builder.AddCurrentTenant<CurrentTenantInfo>(); // hoặc AddTenantIdResolvers()
builder.AddEntityFramework();
builder.AddMultitenancyEntityFramework(); // opt-in dedicated tenant DB
builder.Services.AddCoreDbContext<MasterDbContext>(options =>
    options.UseNpgsql(configuration.GetConnectionString("MasterDbContext")));
builder.Services.AddCoreDbContext<TenantDbContext, DbTenantConnectionStringResolver<MasterDbContext, Tenant>>(options =>
    options.UseNpgsql("Host=localhost;Database=placeholder"));
```

- `AddTenantIdResolvers` / `AddCurrentTenant` đăng ký keyed `ITenantIdResolver`.
- `AddMultitenancyEntityFramework` + `AddCoreDbContext<TDb,TConn>`: interceptor + cached keyed connection resolver.
- Shared/master: `AddCoreDbContext<TDb>` trên `Platform.EntityFramework` (không interceptor).
- Mọi keyed connection resolver được bọc **`CachingTenantConnectionStringResolver`** (`Cache:Items:ConnectionString`).

## Unit of work

- Resolve tenant trên UoW: `_switchedTenantId` → `ITenantIdResolverFactory` — **không** đọc `ICurrentTenantAccessor` trong UoW khi `SetTenantId`.
- `ICurrentTenantAccessor` chỉ cho **mở connection** (interceptor).

### `SwitchDbContextAsync`

1. `SwitchDbContextAsync(tenantId)`
2. **`GetRepositoryAsync` lại** (repository cũ giữ context sai)
3. Query / `SaveChangesAsync`

Job/background không có HTTP tenant: `CreateAsyncScope` → `SwitchDbContextAsync` → `GetRepositoryAsync` lại.

## Master DB + batch nhiều tenant

Tách Master và tenant DbContext — không một UoW cho cả hai.

```csharp
var tenants = await masterDb.TenantConnections.ToListAsync(ct);

foreach (var tenant in tenants)
{
    await using var scope = scopeFactory.CreateAsyncScope();
    var uow = scope.ServiceProvider.GetRequiredService<IAppUnitOfWork>();
    var repo = await uow.GetRepositoryAsync<IOrderRepository>(ct);
    await repo.InsertManyAsync(orders, ct);
    await uow.CommitAsync(ct);
}
```

## Chọn mô hình

| Mô hình | Doc |
|---------|-----|
| Single DB + `TenantId` | [patterns/single-db/SKILL.md](patterns/single-db/SKILL.md) |
| Mỗi tenant một DB | [patterns/separate-tenant-db/SKILL.md](patterns/separate-tenant-db/SKILL.md) |
| Master + pool + DB riêng | [patterns/hybrid/SKILL.md](patterns/hybrid/SKILL.md) |
| Resolver tùy biến | [patterns/custom-di/SKILL.md](patterns/custom-di/SKILL.md) |
| Auto migrate khi start Host | [workflows/auto-migrate.md](workflows/auto-migrate.md) |
| Migration: tạo mới / apply / script / thư mục | [workflows/migration.md](workflows/migration.md) |
| Setup chung | [reference/setup.md](reference/setup.md) |

## Sample repo

| File | Nội dung |
|------|----------|
| `Sample/HostApplicationBuilderExtension.cs` | Master + tenant DbContext |
| `Sample/Program.cs` (`EnsureMigrateDb`, `EnsureMigrateTemplateDb`) | Auto migrate mẫu |
| `Sample/Controllers/MultitenancyEfTestController.cs` | HTTP + background job |

## Liên quan

- [minipower-backend-caching-dotnet/README.md](../minipower-backend-caching-dotnet/README.md) — cache connection string
- [minipower-backend-observability-dotnet/reference/telemetry.md](../minipower-backend-observability-dotnet/reference/telemetry.md#background-worker-cron) — `BaseWorker` + EF job
- [minipower-backend-scaffold-dotnet/README.md](../minipower-backend-scaffold-dotnet/README.md) — scaffold
