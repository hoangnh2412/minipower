# minipower-test-strategy

Chiến lược test tự động và test case DOC-16 cho vai **QC — Test Automation**: mỗi AC có test tự động trỏ về, test chạy trong CI. Không có test tự động là chưa kiểm.

Lá đơn lẻ, loại việc `test` (ADR-047 QĐ-1). Agent vai không gọi agent khác; chuyển bước qua agent chính theo workflow đã duyệt (ADR-047 QĐ-4 · ADR-043).

## Workflow

| Workflow | Làm gì | Ghi vào |
|---|---|---|
| [strategy](workflows/strategy.md) | chọn tầng cho từng AC, ai viết tầng nào, lệnh chạy, môi trường, ngưỡng hiệu năng | `tc.md` §5 · §6 |
| [test-case](workflows/test-case.md) | AC → test case (ca thường, ca âm, ca biên) → test tự động → kết quả CI | `tc.md` §2 · `autotest/` · file bước `NN-test.md` |

## Ai viết tầng nào

| Tầng | Ai viết |
|---|---|
| unit | DEV backend / frontend / mobile |
| API · UI · hiệu năng | QC, dưới `autotest/` |

## Test case trông thế nào

Mỗi dòng catalog trong `docs/{module}/{feature}/tc.md` có TC ID, AC nó kiểm, và test tự động chạy nó:

| TC ID | AC | Mô tả | Test tự động | Trạng thái |
|---|---|---|---|---|
| `HSO-TC-002` | `HSO-AC-005` | Người không có quyền duyệt → 403 | `autotest/api/ho-so.spec.ts#HSO-TC-002` | Fail |

Trạng thái lấy từ CI. Ca không tự động được: ghi lý do + đề xuất, người duyệt quyết — luật ở [SKILL.md](SKILL.md).

## Ranh giới

- Soát bộ test → [minipower-review-quality-control](../minipower-review-quality-control/README.md) (`own-tc` · `own-autotest`).
- Viết FR / AC → [minipower-analyze-srs](../minipower-analyze-srs/README.md). Deploy / runbook → [minipower-ops-deploy](../minipower-ops-deploy/README.md).
- Gắn lệnh test vào pipeline → vai DevSecOps. Code test theo stack: lá `minipower-test-automation-{stack}` chưa có.

## Prompt mẫu

```text
Lập chiến lược test cho docs/hso/duyet-ho-so theo minipower-test-strategy, workflow strategy.
Viết test case + test tự động cho HSO-AC-005 theo minipower-test-strategy, workflow test-case.
```
