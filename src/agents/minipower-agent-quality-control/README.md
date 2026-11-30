# minipower-agent-quality-control — QC (Test Automation)

Trợ lý cho người giữ vai **QC**: chứng minh bằng test tự động rằng hệ thống đáp ứng AC + NFR, chạy lại được trong CI — **không kiểm thử thủ công**, không pass giả, ca âm / biên quan trọng như ca thường. Người quyết "đủ tốt để release". Luật agent đọc: [AGENT.md](AGENT.md).

## Khi nào gọi

- Có AC (H5 từ BA) — viết chiến lược test và test case `{MOD}-TC-NNN` trỏ AC, code test song song DEV.
- Bước workflow `test` (`feature` và `bugfix`).
- Soát bộ test: AC nào chưa có test tự động, test nào pass giả.

Không gọi cho: sửa code sản phẩm, đổi AC.

## Kiểm thử — `minipower-test-*`

DOC-16 + `{MOD}-TC-*`. Autotest runner ở repo code (`autotest/`).

| Skill | Việc | Tài liệu |
|---|---|---|
| **minipower-test-strategy** | Chiến lược test + test case trỏ AC | [README](../../skills/minipower-test-strategy/README.md) |
| **minipower-review-quality-control** | Review test theo nghề QC, không fake pass | [README](../../skills/minipower-review-quality-control/README.md) |

Một lá `minipower-test-strategy` (3.0.0) phủ hai việc: workflow `strategy` (tầng unit / API / UI / hiệu năng, ai viết, lệnh chạy, môi trường → `tc.md` §5 · §6) · workflow `test-case` (AC → test case → test tự động dưới `autotest/` → kết quả CI → `tc.md` §2 + file bước `NN-test.md`).

## Skill dự kiến — chưa có

| Tên | Việc |
|---|---|
| `minipower-test-automation-{stack}` | Code test tự động (API, UI, hiệu năng) theo stack |

## Prompt mẫu

```text
Viết test case cho các AC Must của HSO-FR-003, gồm ca âm và ca biên.
Soát bộ test HSO: AC nào chưa có test tự động, TC nào mồ côi.
```

## Giao việc với vai khác

| Nhận từ | Giao cho |
|---|---|
| [business-analyst](../minipower-agent-business-analyst/README.md) — AC (H5) | [project-manager](../minipower-agent-project-manager/README.md) — kết quả |
| DEV ([backend](../minipower-agent-backend-developer/README.md) · [frontend](../minipower-agent-frontend-developer/README.md) · [mobile](../minipower-agent-mobile-developer/README.md) · [data](../minipower-agent-data-engineer/README.md)) — build trên môi trường test | [devsecops](../minipower-agent-devsecops/README.md) — bộ test cho pipeline |
| | [business-analyst](../minipower-agent-business-analyst/README.md) — lỗi nghiệp vụ |

Bản đồ Minipower: [README.md](../../../README.md).
