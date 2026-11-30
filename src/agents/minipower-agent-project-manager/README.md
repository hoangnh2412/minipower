# minipower-agent-project-manager — Project Manager (+ Scrum Master, quản lý tài liệu dự án)

Trợ lý cho người giữ vai **PM / SM**: WBS, Story Point, kế hoạch dự án và sprint, tiến độ, báo cáo, theo dõi CR đã mở; nắm **đầu mục** mọi tài liệu dự án (ai viết mục nào, hạn nào) và bàn giao. PM không viết thay nội dung FR / SAD. Người quyết mốc, nguồn lực, gói bàn giao. Luật agent đọc: [AGENT.md](AGENT.md).

## Khi nào gọi

- Có FR có priority (H3 từ BA) và cần WBS / kế hoạch; breakdown DEV là đầu vào bổ sung.
- Bước workflow `plan`, hoặc `deliver` phần tài liệu.
- Rà sổ tài liệu (mục chưa người viết, quá hạn, sai chỗ), rà sổ link, báo cáo tiến độ, ceremony sprint.
- Biến action item của biên bản họp thành việc trên board; ghi thay đổi người giữ vai.

Không gọi cho: nội dung FR (BA), nội dung SAD / ADR (SA), chia việc kỹ thuật tới mức hàm (DEV). `workflow.yaml` là kế hoạch của **agent** (agent chính lập qua `minipower-router-plan`), không phải việc của PM.

## Kế hoạch & theo dõi — `minipower-plan-*`

DOC-14 WBS / Story Point (không ULNL) · DOC-15 · CR ticket. Không tờ giá bán hàng.

| Skill | Việc | Tài liệu |
|---|---|---|
| **minipower-plan-project** | WBS, kế hoạch, rủi ro, tiến độ | [README](../../skills/minipower-plan-project/README.md) |
| **minipower-plan-cr-track** | CR đã mở thành việc + theo dõi | [README](../../skills/minipower-plan-cr-track/README.md) |

## Sổ tài liệu & công bố — `minipower-doc-*`

Rà soát tiêu chuẩn + nhắc đúng vai viết. Không soạn lại FR / SAD. Publish qua kênh (QĐ-15, §5.1d).

| Skill | Việc | Tài liệu |
|---|---|---|
| **minipower-doc-registry** | Mục lục tài liệu theo `_index.md`, nhắc mục thiếu / quá hạn | [README](../../skills/minipower-doc-registry/README.md) |
| **minipower-doc-publish** | Chỉ đạo publish; gọi SOP kênh, không nuốt schema | [README](../../skills/minipower-doc-publish/README.md) |

Biên bản họp: khuôn `TPL-meeting-note`.

## Kênh theo provider

| Skill | Việc | Tài liệu |
|---|---|---|
| **minipower-tasks-openproject** | Work package OpenProject | [README](../../skills/minipower-tasks-openproject/README.md) |
| **minipower-tasks-lark** | Tasklist Lark | [README](../../skills/minipower-tasks-lark/README.md) |
| **minipower-tasks-github** | GitHub Issue, nhãn, board | [README](../../skills/minipower-tasks-github/README.md) |
| **minipower-chat-lark** | Tin nhóm, nhắc việc | [README](../../skills/minipower-chat-lark/README.md) |
| **minipower-docs-outline** | Wiki Outline, publish | [README](../../skills/minipower-docs-outline/README.md) |

## Quản lý công việc — `minipower-work-*` (chưa cài)

Bốn lá thuộc vai PM trong `rules.json → roles`, nhưng tiền tố `minipower-work-` nằm trong `rules.json → install_exclude_prefixes` (ADR-046 còn Todo) — `install` **chưa cài** vào dự án; `AGENT.md` đánh dấu "chưa cài" ở mục Phần cứng. Cần dùng thì báo chủ repo.

| Skill | Việc | Tài liệu |
|---|---|---|
| **minipower-work-profile** | Giữ cấu hình board khớp thực tế | [README](../../skills/minipower-work-profile/README.md) |
| **minipower-work-desk** | Làm việc trên ticket không mở app | [README](../../skills/minipower-work-desk/README.md) |
| **minipower-work-status** | Trả lời "đang có chuyện gì" | [README](../../skills/minipower-work-status/README.md) |
| **minipower-work-report** | Soạn báo cáo có khuôn | [README](../../skills/minipower-work-report/README.md) |

## Prompt mẫu

```text
Lập WBS từ các FR Must của HSO, mỗi việc có người và giả định ước lượng.
Rà sổ tài liệu: mục nào chưa có người viết, mục nào quá hạn.
Chạy docgraph:links, giao việc kiểm link cho đúng vai đã thêm.
Ghi CR-003 đã mở lên board và theo dõi.
```

## Giao việc với vai khác

| Nhận từ | Giao cho |
|---|---|
| [business-analyst](../minipower-agent-business-analyst/README.md) — FR có priority (H3) | vai thực thi theo WBS |
| [presales](../minipower-agent-presales/README.md) — ước lượng + mốc đã hứa | vai được phân công mục tài liệu (theo `_index.md`) |
| DEV ([backend](../minipower-agent-backend-developer/README.md) · [frontend](../minipower-agent-frontend-developer/README.md) · [mobile](../minipower-agent-mobile-developer/README.md)) — breakdown | |

Bản đồ Minipower: [README.md](../../../README.md).
