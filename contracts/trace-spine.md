# Trace spine — xương sống ID (LUẬT)

**Trạng thái:** 🟡 Một phần sống — luật `UC→FR→AC→Test` + `docgraph:check` đang chạy thật trong `src/core/docgraph/`; test case `{MOD}-TC-NNN` đã sống (`minipower-test-strategy` + `docgraph:check`); hai ID mở rộng (`CMP`/`DEPLOY`) **chưa áp dụng** — bật khi skill code cắm vào spine.

Skill tài liệu trace `Goal → … → AC → Test`. Contract **kéo dài xuống code + ops** để skill downstream (backend, frontend, test, ops) cắm vào cùng một xương sống.

```text
Goal → Stakeholder → BR → UC → FR → AC ─┬→ Design → Code → Test → Deploy
DOC-01   DOC-02    04   05   06   07    │  09/11/12  CMP   TC     17
                                         └→ NFR(13) ───────────→ Test
```

## 1. ID hiện có — giữ nguyên

| ID | Ý nghĩa | Nguồn |
|----|---------|-------|
| `DOC-NN` | Tài liệu chuẩn (01–18) | `src/core/templates/` |
| `{MOD}-UC-NNN` · `-FR-` · `-BR-` · `-AC-` | Artifact theo module | [minipower-analyze-srs](../src/skills/minipower-analyze-srs/SKILL.md) |
| `DEC-{PHASE}-NNN` | Quyết định + phương án bị loại | [decision-log.md](../src/core/docs/decision-log.md) |
| `ADR-NNN` | Quyết định kiến trúc formal | DOC-09 |

## 2. ID thêm mới — cho downstream trace ngược

| ID | Ý nghĩa | Ai tạo | Trace về |
|----|---------|--------|----------|
| `{MOD}-CMP-NNN` | Component / module code | `backend-developer` · `frontend-developer` · `mobile-developer` | `{MOD}-FR-*` |
| `{MOD}-TC-NNN` | Test case (khuôn DOC-16, `docs/{module}/{feature}/tc.md`) | `quality-control` | `{MOD}-AC-*` |
| `{MOD}-DEPLOY-NNN` | Đơn vị triển khai (service, job, pipeline) | `devsecops` | DOC-17 · `{MOD}-CMP-*` |

**Luật chung:** *mọi artifact trace được về một FR/AC.* Ví dụ ràng buộc thực thi:
- Commit/PR ở repo code nhắc ID upstream: `feat(billing): retry policy — BILL-FR-021`.
- Test nhắc AC: `BILL-TC-004 → BILL-AC-005`.

---

*Liên quan:* [handoff.md](handoff.md) (bàn giao tại boundary) · [pack-manifest.md](pack-manifest.md) (đã bỏ — ADR-047)
