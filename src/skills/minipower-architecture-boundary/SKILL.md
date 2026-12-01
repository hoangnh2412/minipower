---
name: minipower-architecture-boundary
description: Xác định module sở hữu capability/feature/business object — trace 4 tầng TOGAF (Capability → Process → Application → Technical), áp câu phân xử, verdict cho SA. Dùng khi cân nhắc "cái này thuộc module nào", thêm module mới, tranh chấp ownership, xác định integration point.
metadata:
  workflow: github
  version: 0.1.0
---

# minipower-architecture-boundary

Xác định **module nào sở hữu** một capability, feature, hoặc business object — viết cho SA.

Phương pháp: trace 4 tầng TOGAF. Đọc tài liệu tham chiếu (§Tài liệu tham chiếu) trước khi phân tích.

## Khi nào dùng

- **"Cái này thuộc module nào?"** — một capability, feature, business object chưa rõ chỗ
- **"Có nên tạo module mới?"** — một năng lực nghiệp vụ mới xuất hiện
- **"Dữ liệu này ai sở hữu?"** — 2+ module đều tưởng mình là chủ
- **"Luồng A↔B đặt ở đâu?"** — cần chốt pattern giao tiếp giữa 2 module

## Input

Người cung cấp **một trong ba** dạng:

1. **Capability/Feature:** "Quản lý hạn mức phê duyệt" — cần xác định thuộc module nào
2. **Business Object:** "Biên bản nghiệm thu" — cần xác định ai là System of Record
3. **Integration:** "BIL cần đọc biểu phí từ FEE" — cần xác định pattern giao tiếp

## Quy trình — đúng 5 bước, không bỏ bước

### Bước 1 — Restate & phân loại

Diễn giải lại yêu cầu. Phân loại thuộc dạng nào (capability / ownership / integration). Người xác nhận trước khi tiếp.

### Bước 2 — Trace tầng 1 (Capability)

Áp 4 test:

| Test | Trả lời |
|---|---|
| *"Nếu không có năng lực này, doanh nghiệp mất khả năng gì?"* | |
| *"Năng lực này tồn tại độc lập với phần mềm?"* | |
| *"Có một người/bộ phận chịu trách nhiệm chính?"* | |
| *"Năng lực này sở hữu đối tượng dữ liệu riêng?"* | |

**Kết luận:** đây là capability thật / function của capability khác / technical concern.

### Bước 3 — Trace tầng 2 (Process)

- Capability này nằm trong Value Stream nào?
- Tại điểm nào trong chuỗi?
- Chuyển giao với capability nào ở bước trước/sau?

Nếu chưa có Value Stream cho luồng này → ghi vào output rằng cần bổ sung.

### Bước 4 — Trace tầng 3 (Application)

Tuỳ dạng input:

**Dạng Capability → Module:**

Áp 3 test:

```
1. Capability này phục vụ mục đích nghiệp vụ độc lập?
   → Không: function của module khác, không tạo module mới
2. Sở hữu đối tượng nghiệp vụ riêng mà không module nào khác sở hữu?
   → Không: phần mở rộng (extension) của module sở hữu đối tượng đó
3. Nếu tách module riêng, ranh giới dữ liệu rõ không?
   → Không: gộp vào module gần nhất
```

Tra danh mục module hiện tại — module nào gần nhất? Đã có feature tương tự chưa?

**Dạng Business Object → Owner:**

Áp 3 test:

| Test | Nếu "Có" → | Nếu "Không" → |
|---|---|---|
| *"Module biến mất → dữ liệu mồ côi?"* | Owner | Consumer |
| *"Dữ liệu tồn tại độc lập ngữ cảnh module?"* | Thuộc tầng thấp hơn | Thuộc module đang xét |
| *"Thôi vai trò → thông tin còn đúng?"* | Module gốc | Module vai trò |

**Dạng Integration → Pattern:**

Áp 3 câu:

| Câu hỏi | Trả lời |
|---|---|
| *"Thông tin này thuộc ai?"* | Owner cung cấp qua contract |
| *"Quyết định nghiệp vụ thuộc ai?"* | Module giữ business rule quyết |
| *"Điều phối thứ tự thuộc ai?"* | 2 module: bên gọi · 3+: lớp điều phối (workflow) |

Chốt pattern: Request/Response · Command · Domain Event · Orchestration.

### Bước 5 — Verdict

Trả lời rõ ràng:

```
Verdict: {capability/object/integration} thuộc module {MOD} ({tầng}).
Lý do: {câu phân xử nào quyết định, 2–3 dòng}.
Trace:
  Tầng 1 (Capability): {tên năng lực}
  Tầng 2 (Process): {value stream, vị trí trong chuỗi}
  Tầng 3 (Application): {module, owner, tầng}
  Tầng 4 (Technical): {.NET project / schema nếu biết}
Ảnh hưởng: {module khác bị đụng, nếu có}
Ghi nhận: {cần DEC mới? cần ADR? chỉ ghi vào module-arch? chỉ trả lời miệng?}
```

## Output — đúng 5 phần

1. **Restate & phân loại** — diễn giải lại, người xác nhận
2. **Trace tầng 1–2** — capability test + value stream position
3. **Trace tầng 3** — áp câu phân xử tương ứng (capability/ownership/integration)
4. **Verdict** — module + lý do + trace đầy đủ
5. **Action** — ghi DEC / ADR / cập nhật module-arch / chỉ trả lời miệng

## Tài liệu tham chiếu

Đọc **trước khi phân tích**, tìm trong dự án hiện tại:

1. **Phương pháp luận TOGAF 4 tầng** — file `togaf-4-layer-methodology.md` trong `docs/_shared/sad/` hoặc tương đương — câu phân xử, trace check, artifact template
2. **Danh mục module** — file `module-arch.md` — module hiện tại, feature, quy tắc then chốt, tầng, owner
3. **Quy tắc kiến trúc** — file `module-design-rules.md` — phụ thuộc, naming, kỷ luật tầng
4. **Decision log** — `memory/decision-log.md` — quyết định đã chốt (tránh mở lại)
5. **Open questions** — `memory/open-questions.md` — điểm còn mở (tránh chốt khi tiền đề chưa rõ)

Nếu dự án chưa có `togaf-4-layer-methodology.md`, dùng câu phân xử trong skill này (§Bước 2–4) — skill tự chứa đủ logic phân tích.

## Ranh giới

- **Không** viết SAD/ADR đầy đủ → [minipower-architecture-sad](../minipower-architecture-sad/SKILL.md)
- **Không** đánh giá impact một thay đổi cụ thể → [minipower-architecture-impact](../minipower-architecture-impact/SKILL.md)
- **Không** reverse-engineer code → [minipower-architecture-as-built](../minipower-architecture-as-built/SKILL.md)
- **Không** convention/layer .NET → [minipower-backend-architecture-dotnet](../minipower-backend-architecture-dotnet/SKILL.md)
- **Không** phân loại tenant/org → [minipower-architecture-tenant-org](../minipower-architecture-tenant-org/SKILL.md)

## Anti-patterns

- Chốt module mà không trace được lên capability (tầng 1)
- Tạo module mới khi chưa qua 3 test §Bước 4 (Capability → Module)
- Để 2 module cùng là System of Record cho 1 business object
- Chọn pattern integration mà không hỏi "quyết định nghiệp vụ thuộc ai"
- Mở lại quyết định đã `accepted` trong decision-log mà không có bằng chứng mới

Hướng dẫn người: [README.md](README.md).
