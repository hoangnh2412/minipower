# Workflow: Tạo skill lá mới

Áp dụng khi **chưa có** skill nào phủ việc cần làm. Nếu đã có skill gần đúng → [extend-skill.md](extend-skill.md).

Mọi quyết định (lọc, tên, `description`, cây file, câu chữ) đi qua [SKILL.md § Gate người](../SKILL.md#gate-người--xác-nhận-trước-khi-viết) — đề xuất, dừng, chờ xác nhận, rồi mới ghi.

## Checklist

```text
- [ ] 0. Đã hỏi và được xác nhận mọi quyết định còn mở của lượt này
- [ ] 1. Lọc 3 câu hỏi — có đáng một skill riêng không, thuộc loại việc nào
- [ ] 2. Đặt tên + viết description trước khi viết ruột
- [ ] 3. Dựng cây file tối thiểu (SKILL.md + README.md + CHANGELOG.md)
- [ ] 4. Viết SKILL.md — orchestrator
- [ ] 5. Viết README.md — người
- [ ] 6. Tách workflows / providers / templates nếu SKILL.md phình
- [ ] 7. Cập nhật README agent của vai (lá không thuộc vai: src/agents/README.md · src/core/docs/channels.md · hub src/core/docs/hubs/) + README.md gốc
- [ ] 8. Validate: npm test + npm run link:check
```

## Bước 1 — Lọc 3 câu hỏi

Chạy bảng ở [SKILL.md § Bước 0](../SKILL.md#bước-0--việc-này-có-đáng-một-skill-riêng-không). Kết quả phải là **một trong ba**, viết ra thành lời, **chờ người xác nhận**, rồi mới gõ phím:

- *"Skill lá mới loại việc `backend`"* → tiếp bước 2.
- *"Chỉ là workflow của skill X"* → dừng, sang [extend-skill.md](extend-skill.md).
- *"Loại việc mới"* → tiếp bước 2, nhưng đọc thêm [§ Loại việc mới](#loại-việc-mới) ở cuối file — có việc kèm theo và **cần ADR trước**.

## Bước 2 — Tên + description (viết TRƯỚC ruột)

```text
minipower-{loại-việc}-{capability}[-{stack}]
```

| Ràng buộc | Kiểm bằng |
|---|---|
| kebab-case, ≤64 ký tự, tiền tố `minipower-` | `minipower-catalog.test.js` |
| `name` frontmatter ≡ tên thư mục | `minipower-catalog.test.js` |
| `description` không rỗng · `metadata.version` semver · có `CHANGELOG.md` | `minipower-catalog.test.js` |
| Đoạn thứ hai đúng loại việc · `description` **kích hoạt đúng lúc** | ❌ không máy nào kiểm — người soát |

Viết `description` bằng cách trả lời hai câu, nối lại:

1. **WHAT** — skill này làm gì, một câu, ngôi thứ ba.
2. **WHEN** — người dùng sẽ gõ những chữ nào khi cần nó? (tên package, endpoint, config key, triệu chứng, động từ nghiệp vụ). Nhét đúng những chữ đó vào.

Thử ngược: đọc `description` mà không nhìn tên skill — có đoán được lúc nào gọi không? Không → viết lại.

## Bước 3 — Cây file tối thiểu

```bash
SKILL_DIR=src/skills/minipower-{loại-việc}-{capability}
TPL=src/skills/minipower-toolbox-skill-author/templates
mkdir -p "$SKILL_DIR"
cp "$TPL/SKILL.md.tpl"     "$SKILL_DIR/SKILL.md"
cp "$TPL/README.md.tpl"    "$SKILL_DIR/README.md"
cp "$TPL/CHANGELOG.md.tpl" "$SKILL_DIR/CHANGELOG.md"
```

Chỉ ba file — `CHANGELOG.md` + `metadata.version` là luật cứng (ADR-044 §8.1). `workflows/`, `providers/`, `templates/`, `reference/` tạo sau, **khi có nội dung thật**.

## Bước 4 — SKILL.md (agent)

Điền theo [templates/SKILL.md.tpl](../templates/SKILL.md.tpl). Bốn phần không được thiếu:

| Phần | Nội dung |
|---|---|
| Frontmatter | `name` ≡ thư mục · `description` WHAT+WHEN |
| Bảng định tuyến | Tình huống → workflow / provider nào. Đây là *mục lục*, agent đọc để biết load tiếp file gì |
| Quy tắc cốt lõi | Thứ hay sai nhất, nói ngắn. Rule máy kiểm được thì **đừng nhắc bằng lời** — để analyzer/test báo |
| Output bắt buộc | Điều kiện *xong*, ưu tiên thứ chạy được (`dotnet build`, endpoint trả 200, `npm test`) |

Không viết Purpose / Role / Process chung chung — xem map ở [reference/anatomy.md](../reference/anatomy.md).

## Bước 5 — README.md (người)

Điền theo [templates/README.md.tpl](../templates/README.md.tpl). Mục **không được thiếu**: *"Không dùng cho: …"* trỏ sang skill đúng. Đây là thứ chặn skill mới ăn tranh việc của skill cũ.

## Bước 6 — Tách khi phình

| Dấu hiệu | Tách thành |
|---|---|
| SKILL.md có checklist nhiều bước | `workflows/{việc}.md` |
| Nhiều biến thể hạ tầng cùng một API (Redis / Memory / Postgres) | `providers/<name>/SKILL.md` |
| Nhiều **mô hình** loại trừ nhau (single-db / separate-db / hybrid) | `patterns/<name>/SKILL.md` |
| Snippet dài copy nguyên vào repo đích | `templates/` (đuôi **không** `.md` nếu có link giả) |
| Giải thích nền dài, ít khi cần | `reference/*.md` |

Nguyên tắc: agent chỉ load **một** file biến thể cho một task. Provider/pattern không lặp lại nội dung orchestrator.

## Bước 7 — Cập nhật README agent / hub

Thêm **một dòng** vào bảng Skill của README agent dùng lá (`src/agents/minipower-agent-{vai}/README.md`); lá không thuộc vai nào thì vào `src/agents/README.md` (dùng chung `minipower-router*`), `src/core/docs/channels.md` (kênh theo nhà cung cấp) hoặc hub còn giữ `src/core/docs/hubs/` (toolbox · work). Đúng dạng `leaf-types.test.js` canh (đường dẫn ví dụ tính từ README agent):

```markdown
| **minipower-{loại-việc}-{capability}** | {việc, một dòng} | [README](../../skills/minipower-{loại-việc}-{capability}/README.md) |
```

Rồi một dòng vào bảng cùng nhóm ở §Danh mục skill của `README.md` gốc — `minipower-catalog.test.js` canh link `skills/{tên}/`.

Thiếu một trong hai → `npm test` đỏ (mọi lá có dòng ở ít nhất một README agent hoặc hub, tên trong bảng phải là lá có thật).

## Bước 8 — Validate

```bash
cd src/core/hooks && npm test && npm run link:check
```

- `npm test` — name ≡ thư mục · kebab/≤64 · có description · version + CHANGELOG · bảng hub + README gốc khớp
- `npm run link:check` — **0 link gãy MỚI**; nếu cố ý đổi cấu trúc thì soát diff rồi `npm run link:check -- --update-baseline`

## Loại việc mới

Chỉ khi câu 2 của bảng lọc trả lời *có*. Không có thư mục loại việc — lá vẫn nằm phẳng trong `src/skills/`, loại việc chỉ là đoạn thứ hai của tên (ADR-047 QĐ-1). Ngoài skill, phải làm đủ — **thiếu bất kỳ mục nào là loại việc nửa vời**:

```text
- [ ] ADR mới (mã kế tiếp ở issues/archive/ADRs-README.md) + một dòng index, CÙNG commit
- [ ] Lá đầu tiên src/skills/minipower-{loại-việc}-{capability}/ — bước 1–8 ở trên
- [ ] README agent của vai dùng lá (`src/agents/minipower-agent-{vai}/README.md`) — không thuộc vai mà cần hub mới thì chủ repo duyệt + sửa `leaf-types.test.js` (hub còn giữ: toolbox · work): bảng skill, ranh giới "cái gì KHÔNG vào đây"
- [ ] README.md (root) — nhóm mới ở §Minipower có gì + §Danh mục skill
- [ ] AGENTS.md — tên loại việc ở đoạn mở đầu
- [ ] Luật riêng của loại việc (nếu có) → test trong src/core/hooks/test/leaf-types.test.js
```

Không tạo thư mục lá trước khi có skill thật (ADR-022 QĐ-7 luật 2).

## Anti-patterns

| ❌ | Vì sao |
|---|---|
| Tự chốt tên / `description` / cây / câu chữ rồi ghi | Gate người — người mới ký nội dung skill |
| Tên theo công cụ (`minipower-ops-grafana`) | Đổi công cụ là đổi tên skill; tên phải theo **việc** |
| Copy SKILL.md sang README.md | Hai đối tượng đọc khác nhau; bản sao lệch nhau sau lần sửa thứ hai |
| Tạo `workflows/` + `providers/` rỗng "cho đủ chuẩn" | Thư mục rỗng là lời hứa, agent vẫn phải mở ra mới biết trống |
| Viết "bắt buộc" cho thứ không FAIL được bằng máy | Chữ bắt buộc không có cổng phía sau làm mòn mọi chữ bắt buộc khác |
| Thêm skill nhưng quên dòng hub | `npm test` đỏ — và người không bao giờ tìm thấy skill |
