# Changelog — minipower-review-devsecops

## 2.0.2 · 2026-12-23

- Quy ước tên folder workflow đổi sang `WF-yyyyMMddHHmm-slug` (timestamp UTC lúc tạo) thay cho số tuần tự (#37) — chỉ đổi câu chữ, không đổi output của lá.

## 2.0.1 · 2026-11-30

- Đổi tên "doc-graph" thành "docgraph" trong văn bản (lệnh `doc:*` → `docgraph:*`, tool MCP `doc_graph_*` → `docgraph_*`, đường dẫn `src/core/doc-graph/` → `src/core/docgraph/`) — không đổi hành vi hay output của lá.

## 2.0.0 · 2026-11-30

- `Vị trí` viết chuẩn (`{đường dẫn}#{ID}` hoặc `#§{số mục}`) để agent chính gộp góp ý trùng được — lượt review thật: ba vai nêu cùng chỗ bằng ba cách viết, không gộp được (ADR-047 5.R).
- `consume-sad-nfr`: artifact thêm `docs/*/*/sad.md` · `docs/_shared/api/**`, check thêm "bảo mật thiết kế": tiêu chí `bảo-mật-thiết-kế` của DevSecOps soát artifact SA viết — fan-out chọn vai chủ theo vùng ghi nên DevSecOps chỉ được giao ở vai tiêu thụ (ADR-047 đợt 5).

- Review theo vai chủ / vai tiêu thụ (ADR-047 QĐ-6, đợt 5). Chiều **Bảo mật thiết kế** dời sang `workflows/own-security-design.md` (`bảo-mật-thiết-kế`), chữ tiêu chí giữ nguyên.
- Thêm bốn workflow vai chủ cho phần còn lại của `review_owns`: `own-pipeline` (`pipeline-có-cổng-test` · `secret-không-trong-repo` · `migration-chạy-production-an-toàn`) · `own-monitoring` (`giám-sát-có-cảnh-báo`) · `own-deploy` (`rollback-có-kịch-bản`) · `own-ops-db` (`script-db-có-rollback` · `restore-đã-kiểm`).
- Thêm bốn workflow vai tiêu thụ theo `review_consumes`: `consume-sad-nfr` · `consume-db` · `consume-ef-migration` · `consume-code`. Bỏ dòng "không review code" — DevSecOps nay soát code ở góc cấu hình, secret, log.
- Bỏ luật "một subagent / chiều": fan-out nay là một subagent / vai, agent chính gộp góp ý trùng theo `Vị trí`.
- Output đổi (major): bảng góp ý `| # | Mức | Vị trí | Tiêu chí | Góp ý | Đề xuất |`, mức phải sửa / nên sửa / ghi chú, dòng cuối đề xuất kết luận đạt / chưa đạt — người duyệt ký. `description` viết lại theo vai.

## 1.0.2 · 2026-11-30

- README: câu "không agent bàn giao agent" → agent vai không gọi agent khác, chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4).

## 1.0.1 · 2026-11-30

- Đường dẫn convention riêng của dự án và prompt mẫu trỏ theo cây dự án docgraph (`docs/_governance/`, `docs/{module}/{feature}/sad.md`) — ADR-047 đợt 3; tiêu chí không đổi.

## 1.0.0 · 2026-11-30

- Lá mới, tách từ `minipower-architecture-review` (nay [minipower-review-solution-architect](../minipower-review-solution-architect/SKILL.md)) theo ADR-047 QĐ-1: nhận nguyên chiều **Bảo mật thiết kế** — bảng tiêu chí, góp ý điển hình, format output; chữ của tiêu chí giữ nguyên. <!-- nhắc có chủ đích: tên cũ, bản ghi tách lá -->
