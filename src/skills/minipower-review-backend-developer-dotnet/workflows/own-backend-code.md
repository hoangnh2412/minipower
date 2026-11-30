# own-backend-code — diff backend C# / .NET

Vai chủ `backend-developer` · artifact: `backend/**` (code, EF model, migration EF, test) — diff của bước.

## Phạm vi

1. Mặc định `git diff <base>...HEAD` (base theo workflow hoặc người chỉ định, mặc định `main`). Người chỉ định file / path → review các file đó, vẫn đọc call chain trực tiếp khi cần hiểu impact.
2. Đọc toàn bộ hunk; mở file đầy đủ khi hunk cắt ngữ cảnh; theo call chain một cấp (caller / callee) khi thay đổi chạm contract, DI, transaction, auth, shared state.
3. Không lấy được diff → hỏi base / danh sách file trong một lượt, không đoán phạm vi.

## Tiêu chí

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `rủi-ro-production` | Vi phạm có kịch bản hỏng production cụ thể: lỗ hổng bảo mật · mất / hỏng dữ liệu · race / deadlock tái hiện được · logic sai trên luồng chính · breaking change API / schema / contract mà consumer phụ thuộc | mô tả được đường thực thi + impact thật; thứ tự ưu tiên Security → dữ liệu → concurrency → logic → breaking → performance | phải sửa |
| `checklist-dotnet` | Mục của [reference/dotnet-checklist.md](../reference/dotnet-checklist.md) (C# / .NET · validation & domain · security · test) và — khi diff chạm `Jarvis.*` / layer extension — [reference/jarvis-checklist.md](../reference/jarvis-checklist.md); vi phạm chưa tới mức kịch bản hỏng production | đối chiếu từng mục với diff; chỉ ghi mục diff chạm, có đường thực thi trong phạm vi | nên sửa |
| `đúng-layer` | File đúng layer, phụ thuộc đúng chiều (Application không reference Infrastructure; Host → Application + Infrastructure); `Program.cs` / Host mỏng, DI trong `*LayerExtension`. Phần mềm máy không bắt: entity public setter · `DateTime.Now` trong Domain · repository trả `IQueryable` · một transaction sửa nhiều aggregate root · ranh giới aggregate | `{Product}.ArchitectureTests` R1–R7 xanh (phần máy — [minipower-backend-architecture-dotnet](../../minipower-backend-architecture-dotnet/README.md)) · soát phần mềm trên diff | nên sửa |
| `dùng-platform-trước` | Năng lực Jarvis đã có (auth, cache, EF, tenant / org, blob, notification, realtime, OTEL, health) thì dùng, không tự viết; có điểm mở rộng thì mở rộng, không fork; thêm module qua lá `minipower-backend-*`, không nhân đôi logic trong repo product; tự viết thì có comment `shortcut: <giới hạn>, <khi nào nâng>` + một mục `memory/agents/backend-developer/platform-gaps.md` | tìm code tự viết trùng năng lực Jarvis · mỗi `shortcut:` trong diff ↔ một mục platform-gaps | nên sửa |

Một vi phạm một dòng góp ý: có kịch bản hỏng production ⇒ tiêu chí `rủi-ro-production`; còn lại ghi theo tiêu chí khớp nhất.

## Nguyên tắc

- Mỗi góp ý: failure scenario cụ thể · impact thật · file / hàm · đề xuất sửa ngắn (code mẫu nếu cần). Thiếu ngữ cảnh để kết luận → nói rõ cần gì trong `Góp ý`, không bịa.
- Không nitpick style / format / naming — `.editorconfig` + analyzer + `dotnet format` gác ([minipower-backend-convention-dotnet](../../minipower-backend-convention-dotnet/README.md)). Repo chưa có lớp máy đó → một góp ý *ghi chú* đề xuất dựng **một lần**, không lặp mỗi PR.
- Không ghi: formatting · naming nhỏ không ảnh hưởng domain · "có thể dùng pattern X" · lời khuyên clean code chung · sở thích cá nhân · vấn đề giả định không có đường thực thi · refactor lớn không cần thiết.
- Code ổn thì không cố tìm lỗi nhỏ: bảng trống + đề xuất `đạt`.
- Review mindset: theo risk · theo production impact · theo maintainability cost · correctness hơn clever code.
