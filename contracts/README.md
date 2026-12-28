# Contracts — hợp đồng phối hợp giữa skill và agent theo vai

Tách từ `COORDINATION.md` (draft v0.1) ngày 2026-08-25 — **mỗi chủ đề một file, mỗi file tự khai trạng thái** (ADR-022 QĐ-10). Sửa hợp đồng tại đúng file chủ đề; skill / agent không định nghĩa lại.

> Mục tiêu: nhiều skill và agent theo vai (mỗi agent phục vụ một **vai trò** trong công ty — ADR-047) **hoạt động và phối hợp được với nhau** — kể cả khi chạy trên **repo khác nhau** (repo tài liệu vs repo code). Nền tảng: 5 primitive điều phối của hạ tầng (`src/core/`) (trace, memory, decision-log, ownership, sync) nâng thành chuẩn chung cho mọi skill và agent.

## Chỉ mục

| File | Loại | Trạng thái | Nội dung |
|---|---|---|---|
| [trace-spine.md](trace-spine.md) | **Luật** | 🟡 Một phần sống | Xương sống ID; kéo dài xuống `CMP`/`TC`/`DEPLOY`; luật "mọi artifact trace về FR/AC" |
| [handoff.md](handoff.md) | **Giao thức** | 🟢 Per-module **đã sống** | H0 + 6 boundary H1–H6, producer / consumer theo id vai, input tối thiểu, bàn giao theo module |
| [shared-conventions.md](shared-conventions.md) | **Quy ước** | 🟡 Sống trong `src/core/` | memory · decision-log · versioning · ownership dùng chung · luật ứng xử của agent (bảo mật artifact · viết code · viết tài liệu · thông tin có hạn sử dụng) |
| [cross-repo-bridge.md](cross-repo-bridge.md) | **Cơ chế** | ⚪ Thiết kế | Pin `docs@tag` + back-reference; kích hoạt khi docs tách repo |
| [pack-manifest.md](pack-manifest.md) | **Schema** | 🟣 Bỏ (ADR-047) | Bản ghi: manifest pack đã bỏ — đầu vào / đầu ra đọc từ lá, đơn vị cài là agent |
| [doc-mode.md](doc-mode.md) | **Bảng** | 🟢 Sinh từ `rules.json` | DOC × phase × loại việc (tiền tố skill) |

## Nguyên tắc nền

| # | Nguyên tắc | Ý nghĩa |
|---|------------|---------|
| 1 | **Skill ≠ vai** | Skill không thuộc vai nào, nhóm theo loại việc (ADR-047 QĐ-1); vai là agent tham chiếu một tập con skill (QĐ-2). Skill nhiều vai dùng thì giữ một bản, không chép theo vai. |
| 2 | **ID là tiền tệ** | Mọi phối hợp diễn ra qua **ID ổn định**, không qua "đọc lại toàn bộ tài liệu". Artifact nào cũng trace được về một FR/AC. |
| 3 | **Handoff có tên + mức tối thiểu** | Bàn giao xảy ra tại **boundary có tên** (H0…H6), mỗi boundary khai báo producer / consumer (id vai) và *input tối thiểu* — không chờ "xong hết". |
| 4 | **Một ngôn ngữ chung** | memory schema · decision-log schema · versioning · ownership giống nhau ở mọi skill và agent. |
| 5 | **Liên repo qua con trỏ pin, không copy tay** | Artifact vượt biên repo bằng version pin (tag/submodule/rsync) + back-reference, không chỉnh tay hai nơi. |

## Việc còn lại

- [ ] Mở rộng trace spine: nối `CMP/DEPLOY` vào chuỗi trace của docgraph (`docgraph_chain`) — `TC` đã nối (cạnh `tests` TC → AC, [convention](../src/core/docgraph/convention.md#chiều-trace))
- [ ] Ghi boundary H4/H6 vào README agent `solution-architect` + `devsecops` / `quality-control`
- [ ] `traceability/from-docs.md` mẫu ở phía repo code

---

*Liên quan:* [pipeline](../src/core/docs/pipeline.md) · [parallel-work](../src/core/docs/parallel-work.md) · [decision-log](../src/core/docs/decision-log.md) · [backend publish](../src/agents/minipower-agent-backend-developer/README.md#publish-skill-sang-repo-consumer)
