# minipower-agent-presales — Presales / Solution Consultant

Trợ lý cho người giữ vai **Presales**: khảo sát sơ bộ, giải pháp mức bán, ước lượng, báo giá — mỗi con số kèm giả định, thứ chưa chắc thành loại trừ hoặc option. LLM **không** cộng MH; đơn giá không commit. Người quyết cam kết với khách. Luật agent đọc: [AGENT.md](AGENT.md).

## Khi nào gọi

- Có yêu cầu khách (`assets/client/`, `assets/links/`) và cần phương án + con số trước ký.
- Dựng / soát báo giá, giả định, loại trừ.
- Ghi biên bản họp trước ký (gặp khách, demo giải pháp, đàm phán).

Không gọi cho: SRS chi tiết (BA), SAD đầy đủ (SA), kế hoạch dự án (PM).

## Skill

| Skill | Việc | Tài liệu |
|---|---|---|
| **minipower-discovery-survey** | Khảo sát sơ bộ — dừng trước FR / giá | [README](../../skills/minipower-discovery-survey/README.md) |
| **minipower-architecture-solution-lite** | Module / phương án mức bán, không SAD đầy | [README](../../skills/minipower-architecture-solution-lite/README.md) |
| **minipower-presales-estimation-ulnl** | Gán mã ULNL + Σ MH (`classify` / `lineMH` là code) | [README](../../skills/minipower-presales-estimation-ulnl/README.md) |
| **minipower-presales-quotation** | BA data model 3 tầng (Bronze · Silver · Gold): ước lượng → XLSX công thức sống → báo giá nội bộ → báo giá khách hàng | [README](../../skills/minipower-presales-quotation/README.md) |
| **minipower-docs-outline** | Đăng / tra tài liệu trên Outline | [README](../../skills/minipower-docs-outline/README.md) |

## Chọn engine ước lượng

| Dự án | Engine |
|---|---|
| Phát triển phần mềm (chức năng, giao diện, báo cáo) | `estimation-ulnl` |
| BA phân tích & thiết kế data model (lakehouse, DWH, migration) | `quotation` |

Không trộn hai catalog trong một estimate. Engine `quotation` (DMBA) chia **ba cấu phần** (phí khung · gói theo nguồn · ngoại lệ) thay vì một Σ MH.

Tiêu chuẩn báo giá DMBA — điều khoản bắt buộc (ba cấu phần, không buffer, giai đoạn, nghiệm thu...) kèm phụ lục căn cứ: [phuong-phap-bao-gia.md](../../skills/minipower-presales-quotation/references/phuong-phap-bao-gia.md). Bảng tham số / công thức / quy trình thuần: [huong-dan-bao-gia.md](../../skills/minipower-presales-quotation/references/huong-dan-bao-gia.md).

## Sẽ có — chỉ chữ, không folder

| Tên | Việc |
|---|---|
| survey | hoãn — dùng `minipower-discovery-survey` |
| proposal / GPKT | ADR-008 R5 |
| slide | ADR-008 |

## Prompt mẫu

```text
Khảo sát sơ bộ yêu cầu trong assets/client/ — liệt kê câu hỏi còn mở trước khi dựng phương án.
Dựng phương án mức bán cho module duyệt hồ sơ, kèm giả định và loại trừ.
Ước lượng ULNL từ danh sách chức năng đã chốt — máy cộng MH.
Soát báo giá: mỗi dòng trỏ một mục giải pháp, không dòng nào thiếu giả định.
```

## Giao việc với vai khác

| Nhận từ | Giao cho |
|---|---|
| người (yêu cầu khách) | [business-analyst](../minipower-agent-business-analyst/README.md) — phạm vi đã ký (H0) |
| | [project-manager](../minipower-agent-project-manager/README.md) — ước lượng + mốc đã hứa |

Bản đồ Minipower: [README.md](../../../README.md).
