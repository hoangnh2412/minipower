# minipower-agent-business-analyst — Business Analyst (+ Product Owner)

Trợ lý cho người giữ vai **BA / PO**: khảo sát, vision, BRD, rồi BR / UC / FR / AC / NFR theo feature, nối nhau bằng ID truy vết được (UC → FR → AC). Agent chuẩn bị và phản biện — người chốt phạm vi, người chấp nhận AC. Luật agent đọc: [AGENT.md](AGENT.md).

## Khi nào gọi

- Có phạm vi đã ký (H0 từ presales) và cần khảo sát / viết yêu cầu cho một module, một feature.
- Bước workflow `discovery` hoặc `requirements` — agent chính giao theo `workflow.yaml`.
- Khách đổi ý về một yêu cầu đã có → sửa tại chỗ, tăng `version`, báo vai bị kéo theo; CR chỉ khi người nói "mở CR".
- Cần biết một thay đổi chạm FR / AC nào (góc nghiệp vụ).

Không gọi cho: chọn công nghệ (SA), vẽ màn hình (Designer), ước lượng giờ (PM), viết test (QC).

## Khảo sát — `minipower-discovery-*`

Loại việc khảo sát: output một bản, presales và phân tích cùng đọc. **Không** FR / AC / giá.

| Skill | Việc | Tài liệu |
|---|---|---|
| **minipower-discovery-survey** | Khảo sát → vision, stakeholder, BRD; dừng trước FR | [README](../../skills/minipower-discovery-survey/README.md) |
| **minipower-review-business-analyst** | Review gói khảo sát — workflow `own-discovery` | [README](../../skills/minipower-review-business-analyst/README.md) |

Template SSOT: [DOC-01…03](../../core/templates/README.md). Ingest lớn: tên `minipower-discovery-ingest` trong catalog — **chưa có skill** (ADR-016 Confirm).

## Phân tích — `minipower-analyze-*`

UC / FR / BR / AC / SRS / NFR / prototype + nội dung CR. Template DOC-04…07, 13, 19 ở `src/core/templates/` (một SSOT).

| Skill | Việc | Tài liệu |
|---|---|---|
| **minipower-analyze-srs** | Viết UC / FR / BR / AC / SRS / NFR / prototype | [README](../../skills/minipower-analyze-srs/README.md) |
| **minipower-review-business-analyst** | Review BA theo vai — workflow `own-requirements` | [README](../../skills/minipower-review-business-analyst/README.md) |
| **minipower-analyze-cr** | Nội dung CR với khách (đổi FR / AC) — chỉ khi người yêu cầu mở CR | [README](../../skills/minipower-analyze-cr/README.md) |
| **minipower-analyze-impact** | Đánh giá impact góc nhìn nghiệp vụ | [README](../../skills/minipower-analyze-impact/README.md) |
| **minipower-docs-outline** | Tra / đăng tài liệu trên Outline | [README](../../skills/minipower-docs-outline/README.md) |

Lá catalog chưa tách file (`minipower-analyze-uc` …): gộp trong `minipower-analyze-srs` — chưa có folder riêng.

## Prompt mẫu

```text
Khảo sát painpoint module duyệt hồ sơ (HSO) — dừng trước FR.
Viết FR + AC cho feature duyet-ho-so của HSO, trace về UC đã có.
Khách đổi luật duyệt từ 1 cấp sang 2 cấp — sửa HSO-FR-003 tại chỗ và liệt kê artifact bị kéo theo.
Review gói yêu cầu HSO trước khi duyệt.
```

## Giao việc với vai khác

| Nhận từ | Giao cho |
|---|---|
| [presales](../minipower-agent-presales/README.md) — phạm vi đã ký (H0) | [solution-architect](../minipower-agent-solution-architect/README.md) — FR Must + NFR (H2) |
| [support](../minipower-agent-support/README.md) — yêu cầu sau go-live | [designer](../minipower-agent-designer/README.md) — UC + luồng |
| [project-manager](../minipower-agent-project-manager/README.md) — mục hướng dẫn được giao | [project-manager](../minipower-agent-project-manager/README.md) — FR có priority (H3) |
| | [quality-control](../minipower-agent-quality-control/README.md) — AC (H5) |

NFR theo feature thuộc BA; NFR xuyên hệ thống thuộc SA. Bản đồ Minipower: [README.md](../../../README.md).
