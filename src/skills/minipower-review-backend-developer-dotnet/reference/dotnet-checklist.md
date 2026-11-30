# Checklist C#/.NET

Chi tiết của tiêu chí `checklist-dotnet` ([workflows/own-backend-code.md](../workflows/own-backend-code.md)). Chỉ ghi góp ý khi diff chạm mục và có đường thực thi cụ thể.

Đặc biệt kiểm tra trong C#/.NET:

* async/await correctness
* CancellationToken propagation
* ConfigureAwait usage (nếu relevant — ưu tiên library/shared code, không bắt buộc trong ASP.NET Core app host)
* IDisposable/IAsyncDisposable
* thread safety
* race condition
* EF Core tracking/query/materialization
* N+1 query
* LINQ multiple enumeration
* deferred execution issue
* transaction boundary
* nullable reference safety
* DateTime vs UTC
* timezone issue
* serialization/deserialization
* DI lifetime mismatch
* logging structured template
* exception handling
* controller có `try`/`catch`, `throw`, hoặc trả lỗi tay (`BadRequest` / `NotFound` / `Unauthorized` / `StatusCode(4xx/5xx)` / `Problem`) — middleware đã bắt; guard / "không tìm thấy" / phạm vi phải là Application ném `BusinessException` có mã ([convention § 3.1](../../minipower-backend-convention-dotnet/reference/coding-convention.md#31-api-platform--businessexception-và-apiresponsewrappermiddleware))
* mã lỗi sai format Platform — không đủ 5 chữ số / dạng chữ (`int.Parse` ném), trùng mã giữa hai class `IErrorCode` (catalog `ErrorCodeHelper` vỡ), sai dải (module cấp mã trong `99xxx`, sản phẩm dùng `9xxxx`), class mã không implement `IErrorCode` ([convention § 14.1](../../minipower-backend-convention-dotnet/reference/coding-convention.md#141-dải-mã-lỗi))
* service / handler ném `InvalidOperationException` / `KeyNotFoundException` / `ArgumentException` cho lỗi nghiệp vụ đi ra API ⇒ 500 lộ `ex.Message` — đổi sang họ `BusinessException` có mã
* fallback mới thêm không có DEC / người OK — default im lặng, `catch` rồi đi tiếp, retry / đường phụ tự chế ([shared-conventions § Viết code](../../../../contracts/shared-conventions.md#viết-code--luật-ứng-xử-của-agent))
* allocation không cần thiết
* boxing/unboxing
* memory leak
* NativeAOT compatibility (nếu có)

Validation & Domain:

* min/max range
* null handling
* enum validation
* decimal precision
* pagination limits
* overflow/underflow
* consistency giữa fields liên quan
* date/time range
* timezone consistency
* localization/culture issue

## Security

* SQL injection
* command injection
* path traversal
* unsafe deserialization
* sensitive data exposure
* authentication/authorization issue
* missing permission check
* insecure logging
* insecure configuration

## Test

Chỉ đề xuất thêm test khi:

* logic mới
* bug fix
* edge case quan trọng
* regression risk cao
