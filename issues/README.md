# Issues — Hồ sơ công việc

Mỗi công việc đáng ghi lại (kế hoạch, nghiên cứu, quyết định thiết kế, checklist) là **một thư mục** `WRK-NNN-slug/` gắn với **một GitHub Issue**.

GitHub Issue = ticket ngắn, trạng thái, nhãn, bình luận. Thư mục WRK = hồ sơ dài — kế hoạch, phân tích, ghi chép chi tiết.

## Chỉ mục

| WRK | GitHub | Tiêu đề |
|---|---|---|
| [WRK-001](WRK-001-proposal-suite/issue.md) | [#24](https://github.com/hoangnh2412/minipower/issues/24) | Proposal Suite: GPKT · Báo giá · Timeline |
| [WRK-002](WRK-002-enforce-workflow/issue.md) | [#23](https://github.com/hoangnh2412/minipower/issues/23) (closed) | Bắt buộc impact/planning/workflow cho việc nhiều bước |
| [WRK-003](WRK-003-fix-workflow-gaps/issue.md) | [#25](https://github.com/hoangnh2412/minipower/issues/25) [#26](https://github.com/hoangnh2412/minipower/issues/26) [#27](https://github.com/hoangnh2412/minipower/issues/27) | Sửa 3 lỗ hổng workflow: triage-gate · AC→TC trace · audit trail review |
| [WRK-004](WRK-004-docgraph-index-trust/issue.md) | [#38](https://github.com/hoangnh2412/minipower/issues/38) | Docgraph — số liệu index phải tự khai độ tin cậy |
| [WRK-005](WRK-005-doc-framework-enforcement/issue.md) | [#53](https://github.com/hoangnh2412/minipower/issues/53) | Khung tài liệu và cơ chế ép khuôn — quyết định cho epic 3 đợt |

*Mã kế tiếp: **<!--f:issues.next_code-->WRK-006<!--/f-->***

## Quy ước

### Tên & mã

- Thư mục: `WRK-NNN-slug/` — **mã `WRK-NNN` bất biến**, đánh tăng dần, NNN ba chữ số (001, 002, …).
- `slug` kebab-case, ngắn gọn, mô tả nội dung.
- Thêm WRK = tạo thư mục + một dòng bảng chỉ mục + tăng "mã kế tiếp", **cùng commit**.
- Cross-ref bằng mã: `WRK-001`, không dùng đường dẫn file.

### File bên trong

| File | Vai trò | Bắt buộc |
|---|---|---|
| `issue.md` | Bối cảnh + mục tiêu + quyết định đã chốt. Link GitHub issue | ✅ |
| `plan.md` | Kế hoạch thi hành — task, tiêu chí, phụ thuộc | Khi cần |
| `research.md` | Phân tích, khảo sát, trade-off, spike, số liệu | Khi cần |
| `tasks.md` | Checklist công việc, ghi chú tiến độ, log điều chỉnh | Khi cần |

Chỉ `issue.md` bắt buộc. Tạo thêm file khi công việc cần.

### Trạng thái

**Không quản lý trạng thái ở đây.** GitHub Issue là nguồn chân lý:
- Issue open → công việc đang mở
- Issue closed → công việc đã xong hoặc huỷ

Thư mục WRK tồn tại = có hồ sơ chi tiết cho issue đó.

### Quan hệ với GitHub Issue

- **1 WRK = 1 GitHub Issue** (1:1). Trường `github:` trong frontmatter `issue.md` link đến issue number.
- Không phải mọi GitHub Issue cần WRK — chỉ tạo WRK khi issue cần hồ sơ dài (kế hoạch, nghiên cứu, quyết định).
- Issue đơn giản (typo, câu hỏi, ý tưởng chưa rõ) chỉ sống trên GitHub, không cần thư mục.

### Template

- `issue.md` → [`TPL-wrk-issue.md`](../src/core/templates/TPL-wrk-issue.md)
- `plan.md` → [`TPL-plan.md`](../src/core/templates/TPL-plan.md) (đã có, dùng chung)
- `research.md` → [`TPL-wrk-research.md`](../src/core/templates/TPL-wrk-research.md)
- `tasks.md` → [`TPL-wrk-tasks.md`](../src/core/templates/TPL-wrk-tasks.md)

## Archive

`archive/` chứa ADR cũ (done/cancel/pending) — giữ nguyên nội dung, chỉ dời chỗ. Không tạo ADR mới.
