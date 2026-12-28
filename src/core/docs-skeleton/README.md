# Hồ sơ tài liệu dự án — Skeleton

Khung `docs/` **generic** của dự án khách — không gắn ngành, module hay dự án cụ thể. Cấu trúc theo quy ước [docgraph](../docgraph/convention.md): tài liệu sống ở `docs/`, docgraph index frontmatter để đi chuỗi UC → FR → AC → TC, không cần bảng trace viết tay.

## Cấu trúc

```text
docs/
├── _shared/                  # tầng 1: cross-module — PM nắm đầu mục, các vai viết nội dung
│   ├── vision/ · stakeholder/ · brd/            # DOC-01 · 02 · 03
│   ├── sad/ · integration/ · db/ · api/ · nfr/  # DOC-08 · 10 · 11 · 12 · 13
│   ├── wbs/ · project-plan/                     # DOC-14 · 15
│   ├── deploy/ · runbook/                       # DOC-17 · vận hành
│   ├── guide/user-guide/ · guide/admin-guide/   # hướng dẫn bàn giao
│   ├── adr/ · changes/ · incidents/ · presales/ # mỗi mục một file, không cần _index
│   └── doc-registry.md                          # bảng tổng — sinh tự động từ các _index.md
├── _governance/              # quy tắc riêng dự án: lessons · business-glossary · doc-versioning
├── _template/
│   ├── feature/              # khuôn một feature: br · uc · fr · ac · nfr · sad · tc
│   ├── module/               # khuôn file module-level: README · sad · db · api · nfr
│   └── project/              # khuôn một mục `NN-slug.md` của tài liệu tầng dự án: section.md
└── {module}/                 # mỗi module một folder (không bắt đầu bằng `_`)
    ├── README.md                                # cửa vào module: sổ feature + bản đồ tài liệu
    ├── sad.md · db.md · api.md · nfr.md         # tầng 2: module-level — xuyên feature, riêng module
    └── {feature}/                               # tầng 3: feature-specific — copy từ _template/feature/
        └── br.md · uc.md · fr.md · ac.md · nfr.md · sad.md · tc.md
```

| Folder | Nội dung | Ai ghi |
|--------|----------|--------|
| `_shared/<tài liệu>/` | Mỗi tài liệu một folder, mỗi mục một file `NN-slug.md` (khuôn `_template/project/section.md`); đầu mục ở `_index.md` (khuôn `TPL-doc-index`) | `_index.md`: PM · file mục: vai được giao, chưa giao thì `writer_default` |
| `_shared/doc-registry.md` | Bảng tổng mọi tài liệu — **không ghi tay** | máy (sinh từ `_index.md`) |
| `_governance/` | [Sổ bài học](_governance/lessons.md) · [business glossary](_governance/business-glossary.md) · [doc versioning](_governance/doc-versioning.md) · `*-convention.md` riêng dự án | người (agent đề xuất) |
| `{module}/` | `README.md` (cửa vào: sổ feature + bản đồ tài liệu) + file module-level (sad · db · api · nfr) xuyên feature, riêng module — copy từ `_template/module/` | PM (README) · SA (sad/db/api) · BA (nfr) |
| `{module}/{feature}/` | Artifact theo feature, frontmatter `id` · `kind` · `module` · `feature` · `version` · `status` · `traces` | theo `kind`: BA (br/uc/fr/ac/nfr) · SA (sad) · QC (tc) |

DOC-NN sống ở đâu: `rules.json → doc_paths` (vd DOC-06 → `docs/{module}/*/fr.md`, DOC-03 → `docs/_shared/brd/`). Prototype (DOC-19) ở `design/{module}/`, ngoài `docs/`.

## Cách dùng

1. **Tạo module** — tạo folder `docs/{module}/` (viết thường, không tiền tố). Mã module viết hoa (`{MOD}`, 3–6 ký tự) dùng trong ID. Copy `_template/module/` → `docs/{module}/`; `README.md` và `sad.md` **bắt buộc** (luật `doc-missing-file`), `db` · `api` · `nfr` giữ khi có nội dung.
2. **Tạo feature** — copy `_template/feature/` → `docs/{module}/{feature}/`, chỉ giữ file cần dùng, và thêm **một dòng** cho feature đó vào sổ feature ở `docs/{module}/README.md`.
3. **Quy ước ID** — `{MOD}-{BR|UC|FR|AC|NFR|CMP|TC}-NNN`; sau khi sửa file gọi `docgraph_index` để index lại.
4. **Tài liệu dùng chung** — PM thêm / gán mục trong `_index.md`; vai được giao copy `_template/project/section.md` thành file mục `NN-slug.md` cạnh nó (mục cần nhiều file: hậu tố chữ `05a` · `05b`, không thư mục con).

## Thay đổi

Sửa tại chỗ: cập nhật nội dung, tăng `version` trong frontmatter, `docgraph_impact` để báo các vai bị kéo theo. CR (`_shared/changes/`) chỉ mở khi người yêu cầu.
