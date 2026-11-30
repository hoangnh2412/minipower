# minipower-agent-frontend-developer — Frontend Developer (React / @platform/core)

Trợ lý cho người giữ vai **DEV frontend**: breakdown, scaffold, CRUD, form, navigation, tuỳ biến page kit không fork, review trước MR — kit `@platform/core` trước, tự viết sau. Người duyệt diff trước khi commit. Luật agent đọc: [AGENT.md](AGENT.md).

Loại việc `frontend` (`minipower-frontend-*`) — <!--f:leaves.by_type.frontend-->9<!--/f--> skill **lá-rời** dạy dựng frontend React theo kit UI chuẩn công ty `@platform/core` (React 19 · PrimeReact 11 · Tailwind · Zod + react-hook-form · axios). Lá-rời nghĩa là: mô tả việc bằng lời (*"thêm màn danh sách nhân viên"*, *"form tạo hợp đồng có validate"*) là skill tương ứng **tự kích hoạt** — không cần nhớ tên. Nhóm lá này nhận bàn giao tại **H4**: DOC-12 (API Spec) · DOC-19 (Prototype) + UC/FR/AC theo module. Mỗi skill có **README** (người dùng) và **SKILL.md** (agent); code mẫu nằm trong `templates/` của từng skill — tự đứng, thay placeholder rồi dùng.

## Khi nào gọi

- Prototype đã duyệt + API có — bước workflow `develop` / `plan` phần frontend, hoặc `fix` của `bugfix`. Chưa có API → mock theo luật M1 (nhánh tạm, không phải prototype).
- Cần breakdown kỹ thuật cho PM lập WBS.
- Trước khi mở MR → review diff.

Không gọi cho: đổi thiết kế (Designer), đổi API (SA), sửa chính kit `@platform/core`.

## Ba tầng — đọc trước khi chọn skill

```text
App host (main.tsx · App.tsx · .env)      ghép route + menu + NavigateBridge, cấu hình HTTP một lần
  ↑ import
Feature module (src/features/{feature}/)  pages · components · hooks · services · validation · types · routes · …
  ↑ import
@platform/core (kit)                      primitive PrimeReact · common · AdminLayout · lib (http, handleAction)
```

Skill viết cho **app host / module package import `@platform/core`**. Viết feature **bên trong** kit: cùng cấu trúc, chỉ đổi import `@platform/core` → đường tương đối tới `lib/` · `common/` — xem [architecture § Ba nơi đặt feature](../../skills/minipower-frontend-architecture-react/SKILL.md#ba-nơi-đặt-feature).

## Cài vào Cursor

Cách thường dùng: `node cli/minipower.mjs install --agents frontend-developer` — cài theo agent (ADR-047 QĐ-5): agent này + skill của vai (gồm `minipower-frontend-*`) + `minipower-router*` dùng chung; skill không nạp sẵn vào agent, agent gọi khi cần. Xem [README gốc § Hướng dẫn bắt đầu](../../../README.md#hướng-dẫn-bắt-đầu).

Cài tay vào Cursor: Cursor nhận skill tại **`.cursor/skills/{tên-skill}/SKILL.md`**. Repo `minipower` là **source of truth** — link hoặc copy vào workspace đang làm việc. Chạy lệnh **từ root workspace**, thay `/path/to/minipower` bằng path thực tế.

### macOS / Linux

```bash
mkdir -p .cursor/skills
SKILLS=/path/to/minipower/src/skills
for d in "$SKILLS"/minipower-frontend-*/; do
  ln -snf "$d" ".cursor/skills/$(basename "$d")"
done

test -f .cursor/skills/minipower-frontend-scaffold-react/SKILL.md && echo "OK"
```

### Windows — PowerShell

```powershell
New-Item -ItemType Directory -Force -Path .cursor\skills
$skills = "C:\path\to\minipower\src\skills"
Get-ChildItem -Directory $skills -Filter "minipower-frontend-*" | ForEach-Object {
  New-Item -ItemType SymbolicLink -Force `
    -Path (Join-Path ".cursor\skills" $_.Name) -Target $_.FullName
}

Test-Path .cursor\skills\minipower-frontend-scaffold-react\SKILL.md
```

Publish sang repo product (`{product}-frontend/.opencode/skills/`): cùng cách với backend — [backend § Publish skill sang repo consumer](../minipower-agent-backend-developer/README.md#publish-skill-sang-repo-consumer), thay `minipower-backend-*` bằng `minipower-frontend-*` và README bằng file này.

---

## Skills

| Skill | README | Mô tả |
|-------|--------|--------|
| **minipower-frontend-scaffold-react** | [README](../../skills/minipower-frontend-scaffold-react/README.md) | App host Vite + Tailwind v4 + PrimeReact gắn kit; gắn module có sẵn của kit (account, tenant, role…) |
| **minipower-frontend-architecture-react** | [README](../../skills/minipower-frontend-architecture-react/README.md) | Cây feature module, file đặt ở đâu, hướng import, lát cắt dọc thêm feature, lint kiến trúc |
| **minipower-frontend-convention-react** | [README](../../skills/minipower-frontend-convention-react/README.md) | Quy ước TS/React + `tsconfig` strict + ESLint ép lúc CI |
| **minipower-frontend-api-react** | [README](../../skills/minipower-frontend-api-react/README.md) | `services/` + `call*`, tham số danh sách ↔ `PagedListRequest`, unwrap, lỗi, mock khi backend chưa có |
| **minipower-frontend-form-react** | [README](../../skills/minipower-frontend-form-react/README.md) | Zod schema + `use*Form` (react-hook-form) + component form + submit qua `handleAction` |
| **minipower-frontend-crud-react** | [README](../../skills/minipower-frontend-crud-react/README.md) | Màn danh sách / tạo-sửa / chi tiết — mẫu theo route hoặc theo dialog |
| **minipower-frontend-navigation-react** | [README](../../skills/minipower-frontend-navigation-react/README.md) | `*_ROUTES`, `configure*Navigate` + NavigateBridge, menu lọc quyền, AdminLayout |
| **minipower-frontend-customization-react** | [README](../../skills/minipower-frontend-customization-react/README.md) | Tuỳ biến page có sẵn của kit không fork — slot `content`, `callback`, controlled |
| **minipower-review-frontend-developer-react** | [README](../../skills/minipower-review-frontend-developer-react/README.md) | Review PR TypeScript/React trước khi mở MR |
| **minipower-frontend-plan-react** | [README](../../skills/minipower-frontend-plan-react/README.md) | Breakdown kỹ thuật + độ phức tạp, input cho PM lập WBS |
| **minipower-vcs-gitlab** | [README](../../skills/minipower-vcs-gitlab/README.md) | MR, pipeline GitLab; commit / push sau preview |

## Không thuộc nhóm lá này

| Việc | Đi đâu |
|---|---|
| API backend .NET (controller, handler, EF) | [backend-developer](../minipower-agent-backend-developer/README.md) |
| Viết DOC-12 API Spec, DOC-19 prototype | [solution-architect](../minipower-agent-solution-architect/README.md) · [business-analyst](../minipower-agent-business-analyst/README.md) — frontend **đọc**, không viết |
| Prototype / wireframe để duyệt luồng màn hình | [designer](../minipower-agent-designer/README.md) (DOC-19) — làm trước khi code. Mock trong skill `api` chỉ là chỗ đứng tạm cho code thật khi DOC-12 đã có mà backend chưa chạy, **không** dùng làm prototype |
| Test strategy / autotest | [quality-control](../minipower-agent-quality-control/README.md) |
| Sửa chính kit `@platform/core` | Repo kit — skill ở đây chỉ **dùng** kit; thiếu điểm mở rộng thì đề xuất lên kit, không fork |

## Dự án đích dùng thế nào

Dự án giữ convention UI / frontend **riêng** trong `docs/_governance/` (màu thương hiệu, phím tắt, pattern màn hình sản phẩm) và trỏ về skill minipower cho phần chung: `[code] message`, số căn phải, một component chính một file, strict `tsc` + ESLint R1–R7 + M1. Review trước PR: `minipower-review-frontend-developer-react` trên diff — mẫu như backend (ADR-041 QĐ-9).

## Prompt nhanh

```text
@.opencode/skills/minipower-frontend-scaffold-react/workflows/scaffold.md
Dựng frontend cho Acme, kit cài từ registry, backend chạy https://localhost:7006
```

```text
@.opencode/skills/minipower-frontend-architecture-react/workflows/add-feature.md
Thêm feature quản lý nhân viên (Employee): danh sách + tạo/sửa + chi tiết, API v1/hrm/employees theo DOC-12
```

```text
@.opencode/skills/minipower-review-frontend-developer-react/SKILL.md
Review diff frontend so với develop
```

## Giao việc với vai khác

| Nhận từ | Giao cho |
|---|---|
| [designer](../minipower-agent-designer/README.md) — prototype đã duyệt | [quality-control](../minipower-agent-quality-control/README.md) — build trên môi trường test |
| [solution-architect](../minipower-agent-solution-architect/README.md) — API contract | [devsecops](../minipower-agent-devsecops/README.md) — build artifact (H6) |
| [project-manager](../minipower-agent-project-manager/README.md) — việc theo WBS | |

Bản đồ Minipower: [README.md](../../../README.md).
