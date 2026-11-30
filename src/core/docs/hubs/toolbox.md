> Giữ hub — quyết định chủ repo 2026-11-30 (ADR-047 đợt 4): `minipower-toolbox-*` là đồ nghề của maintainer repo minipower, không thuộc vai nào và không cài vào dự án khách (`install_exclude_prefixes`) — không có agent để gộp vào.

# toolbox — công cụ làm ra chính Minipower (`minipower-toolbox-*`)

Loại việc cho **maintainer repo minipower**: dựng skill lá mới, soát skill có sẵn cho đúng chuẩn, giữ backlog của repo. Đây là đồ nghề **để làm ra các skill khác** — nó không phục vụ dự án đích, không nằm trên spine H1–H6, không được publish sang repo product, và `minipower install` không cài nó (tiền tố nằm trong `rules.json → install_exclude_prefixes`).

Skill là **lá-rời** — mô tả việc bằng lời (*"tạo skill cho việc gửi email"*) là skill tự kích hoạt, không cần nhớ tên.

## Skill

| Skill | Tài liệu | Việc |
|---|---|---|
| **minipower-toolbox-skill-author** | [skills/minipower-toolbox-skill-author/README.md](../../../skills/minipower-toolbox-skill-author/README.md) | Viết và soát skill lá-rời Minipower — chọn loại việc, dựng cây file `src/skills/<tên>/`, đặt `description` kích hoạt được, cập nhật hub + README gốc |
| **minipower-toolbox-backlog** | [skills/minipower-toolbox-backlog/README.md](../../../skills/minipower-toolbox-backlog/README.md) | Tạo và quản lý issue của chính repo Minipower theo khuôn riêng — form và nhãn đọc sống, ghi qua `minipower-tasks-github` |

## Sẽ có — viết dần, không tạo folder rỗng (ADR-022 QĐ-7 luật 2)

| Skill dự kiến | Việc |
|---|---|
| `minipower-toolbox-adr` | Viết ADR theo `issues/archive/TEMPLATE.md` + cập nhật index trong cùng commit |

Chưa có nội dung thật thì **chưa tạo thư mục** — dòng trên là ý định, không phải cam kết.

## Ranh giới — cái gì KHÔNG vào đây

| Việc | Thuộc về |
|---|---|
| Skill tác động lên tài liệu/pipeline dự án đích (DOC, trace, gate) | [`minipower-router*`](../../../agents/README.md#skill-dùng-chung-agent-chính) — dispatcher + gate |
| Skill dựng code .NET | [`minipower-backend-*`](../../../agents/minipower-agent-backend-developer/README.md) |
| Skill vận hành hạ tầng | [`minipower-ops-*`](../../../agents/minipower-agent-devsecops/README.md) |
| Kiến thức nền đọc-để-hiểu (DDD, testing, clean architecture) | [`staging/`](../../../../staging/) — tài liệu chờ chuẩn hoá, không phải skill |

Phép thử: *skill này có được cài vào workspace dự án khách hàng không?* Có → không thuộc `toolbox`.

## Cài vào Cursor

Chỉ cài **trong workspace repo minipower**, bằng tay — đây là đồ nghề nội bộ, `minipower install` bỏ qua nó.

```bash
# chạy từ root repo minipower
mkdir -p .cursor/skills
for d in src/skills/minipower-toolbox-*/; do
  ln -snf "$PWD/$d" ".cursor/skills/$(basename "$d")"
done

# kiểm tra
test -f .cursor/skills/minipower-toolbox-skill-author/SKILL.md && echo OK
```

Không rsync lá `minipower-toolbox-*` sang `{product}-backend/.opencode/` — repo product không tạo skill minipower.

## Liên quan

- Bản đồ Minipower: [README.md](../../../../README.md)
- Quy ước đặt tên & thư mục: [AGENTS.md](../../../../AGENTS.md)
- Quyết định mở nhóm này: `ADR-027` (xem [issues/archive/ADRs-README.md](../../../../issues/archive/ADRs-README.md))
