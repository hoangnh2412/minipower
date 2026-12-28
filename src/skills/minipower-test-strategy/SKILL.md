---
name: minipower-test-strategy
description: Chiến lược test tự động, test case DOC-16 trỏ AC, test chạy CI. Dùng khi QA, QC, kiểm thử, test strategy — không pass giả, không viết FR.
metadata:
  workflow: github
  version: 3.0.3
---

# minipower-test-strategy

Chiến lược test và test case DOC-16 của vai `quality-control` — **chứng minh bằng test tự động** rằng hệ thống đáp ứng AC + NFR, chạy lại được trong CI. Không có test tự động = chưa kiểm. Không viết FR / AC, không sửa code sản phẩm. Deploy / runbook → [minipower-ops-deploy](../minipower-ops-deploy/SKILL.md).

**Tiền đề (H5):** `docs/{module}/{feature}/ac.md` có AC đo được. AC mơ hồ → trả BA, không tự đoán. Thiếu dữ liệu, môi trường test hay ngưỡng NFR → hỏi trọn gói một lượt ([minipower-router-readiness](../minipower-router-readiness/SKILL.md)).

## Workflow

| Việc | Workflow | Ghi vào |
|---|---|---|
| Chiến lược: tầng, ai viết, lệnh chạy, môi trường, ngưỡng hiệu năng | [workflows/strategy.md](workflows/strategy.md) | `tc.md` §5 · §6 |
| AC → test case → test tự động → kết quả CI | [workflows/test-case.md](workflows/test-case.md) | `tc.md` §2 · `autotest/` · file bước `NN-test.md` |

## Tầng test

| Tầng | Ai viết | Ở đâu | Thành TC trong `tc.md` |
|---|---|---|---|
| unit | DEV backend / frontend / mobile | cạnh code sản phẩm | không — chiến lược chỉ ghi tầng unit phủ gì |
| API | QC | `autotest/` | có — Layer `BE/API` |
| UI | QC | `autotest/` | có — Layer `E2E` hoặc `FE` |
| hiệu năng | QC | `autotest/` | có — Layer `PERF`, cột `AC` trỏ thêm `{MOD}-NFR-…` có ngưỡng |

## Luật

- **Mỗi AC Must ≥ 1 TC; mỗi TC trỏ `{MOD}-AC-…`.** ID `{MOD}-TC-NNN` (khuôn DOC-16).
- **Mỗi TC một test tự động** dưới `autotest/` — ghi `{file}#{TC ID}`, tên test bắt đầu bằng TC ID để kết quả CI trỏ về TC. Lệnh chạy của tầng ghi ở §5 và chạy trong CI.
- **Ca âm, ca biên như ca thường** — bên cạnh ca `Happy`, mỗi AC có ca âm (Path `Unhappy` / `Validation`, theo `business-glossary` §6) và ca biên.
- **Không pass giả:** không `skip`, không assert rỗng.
- Định nghĩa đủ của hai luật trên là tiêu chí `ca-âm-ca-biên` và `không-pass-giả` của lá review (mục *Tự kiểm rồi review*).
- **Trạng thái lấy từ CI** — lần chạy CI gần nhất; chưa chạy CI thì để trống, không ghi `Pass`.
- Không kiểm thủ công: ca không tự động được → ghi lý do (vd cần thiết bị thật) + đề xuất cách tự động hoá, người duyệt quyết.
- **Platform autotest trước, tự viết sau** (mục *Platform trước* trong `AGENT.md` của vai). Lá code test theo stack `minipower-test-automation-{stack}` chưa có.
- **Ranh giới:** UI thiếu id ổn định → đề xuất DEV frontend; lỗi nghiệp vụ → BA; pipeline (`.gitlab-ci.yml`) là vùng DevSecOps — QC giao lệnh chạy, không sửa pipeline.

## Output

1. **`docs/{module}/{feature}/tc.md`** — khuôn `docs/_template/feature/tc.md` (DOC-16). Frontmatter `traces.tests` liệt kê mọi AC các TC trong file trỏ tới — docgraph tính phủ AC từ đây. Catalog §2 theo cột của `business-glossary` §5, thêm cột `AC` và `Test tự động`:

```markdown
| TC ID | AC | Mô tả | Kết quả mong muốn | Layer | Path | Priority | Test tự động | Trạng thái |
|-------|----|-------|-------------------|-------|------|----------|--------------|------------|
| HSO-TC-001 | HSO-AC-005 | Duyệt hồ sơ hợp lệ | hồ sơ `approved`, có dòng audit | BE/API | Happy | Must | `autotest/api/ho-so.spec.ts#HSO-TC-001` | Pass |
| HSO-TC-002 | HSO-AC-005 | Người không có quyền duyệt | 403, hồ sơ giữ nguyên | BE/API | Unhappy | Must | `autotest/api/ho-so.spec.ts#HSO-TC-002` | Fail |
| HSO-TC-003 | HSO-AC-006 | Ký số bằng USB token | chữ ký hợp lệ trên file | E2E | Happy | Must | không tự động được: cần thiết bị thật — đề xuất: HSM giả lập trên môi trường test | |
```

2. **`autotest/…`** — code test của TC, chạy bằng lệnh ở §5.
3. **File bước `workflows/WF-yyyyMMddHHmm-slug/NN-test.md`** — lần chạy CI (job, commit, số test chạy / đạt / đỏ) · TC đỏ và vai nhận · ca không tự động được chờ người duyệt quyết.

## Tự kiểm rồi review

- `docgraph_coverage`: 100% AC Must có TC · `docgraph_check` không còn `ac-no-test`.
- Mọi dòng catalog có cột `Test tự động` (đường dẫn test, hoặc lý do + đề xuất) · CI xanh trên các TC có test.
- Mọi dòng catalog TC có cột `AC` trỏ đúng `{MOD}-AC-…` — dòng thiếu AC ref = gap, phải bổ sung trước khi review.
- Review: [minipower-review-quality-control](../minipower-review-quality-control/SKILL.md) — `own-tc` + `own-autotest`. Tiêu chí review sống ở lá đó, không chép sang đây.

Hướng dẫn người: [README.md](README.md).
