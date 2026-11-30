/**
 * Docgraph — Bảng tổng tài liệu dùng chung.
 *
 * Sinh `docs/_shared/doc-registry.md` từ mọi `docs/_shared/**\/_index.md` (`kind: doc-index`).
 * Tất định: không ngày giờ, tài liệu xếp theo thư mục, mục giữ thứ tự trong `_index.md`
 * → chạy hai lần cho cùng kết quả, `--check` so được.
 * Đọc thẳng file (không qua DB) để không phụ thuộc lần `docgraph:index` trước.
 */

import { existsSync } from "node:fs"
import { join, relative, sep } from "node:path"

import { parseDocIndex, DOC_INDEX_FILE } from "./parser.js"
import { walk } from "./indexer.js"

export const SHARED_DIR = "docs/_shared"
export const REGISTRY_FILE = "docs/_shared/doc-registry.md"

/**
 * Đọc mọi đầu mục dưới `docs/_shared/`.
 * @param {string} root
 * @returns {{ index: object, sections: object[] }[]} xếp theo thư mục tài liệu
 */
export function collectDocIndexes(root) {
  const out = []
  for (const abs of walk(join(root, ...SHARED_DIR.split("/")), n => n === DOC_INDEX_FILE)) {
    const rel = relative(root, abs).split(sep).join("/")
    const di = parseDocIndex(abs, rel)
    if (di) out.push(di)
  }
  return out.sort((a, b) => (a.index.doc < b.index.doc ? -1 : a.index.doc > b.index.doc ? 1 : 0))
}

/**
 * Dựng nội dung bảng tổng.
 * @param {string} root
 * @returns {{ content: string, docs: number, sections: number }|null} null khi không có `docs/_shared/`
 */
export function buildRegistry(root) {
  if (!existsSync(join(root, ...SHARED_DIR.split("/")))) return null
  const indexes = collectDocIndexes(root)
  return {
    content: renderRegistry(indexes),
    docs: indexes.length,
    sections: indexes.reduce((n, d) => n + d.sections.length, 0),
  }
}

/**
 * @param {{ index: object, sections: object[] }[]} indexes
 * @returns {string}
 */
export function renderRegistry(indexes) {
  const lines = [
    "# Bảng tổng tài liệu dùng chung",
    "",
    "> Sinh tự động bởi `npm run docgraph:registry` từ các `docs/_shared/**/_index.md` — **không sửa tay**.",
    "> Đổi đầu mục: PM sửa `_index.md` của tài liệu rồi chạy lại lệnh; `npm run docgraph:registry -- --check` báo lệch.",
    "",
  ]

  if (!indexes.length) {
    lines.push("_Chưa có tài liệu nào có `_index.md`._")
    return lines.join("\n") + "\n"
  }

  lines.push(
    "| Tài liệu | Thư mục | Vai viết mặc định | Số mục | Xong |",
    "|---|---|---|---|---|",
  )
  for (const { index, sections } of indexes) {
    const done = sections.filter(s => s.status === "done").length
    lines.push(row([
      index.title || "—",
      `\`${folder(index.doc)}/\``,
      index.writer_default || "—",
      String(sections.length),
      String(done),
    ]))
  }

  for (const { index, sections } of indexes) {
    lines.push("", `## ${cell(index.title || folder(index.doc))} — \`${folder(index.doc)}/\``, "")
    if (!sections.length) {
      lines.push("_Chưa có mục nào._")
      continue
    }
    lines.push(
      "| # | Mục | File | Vai viết | Hạn | Trạng thái |",
      "|---|---|---|---|---|---|",
    )
    for (const s of sections) {
      const writer = s.writer
        || (index.writer_default ? `${index.writer_default} *(mặc định)*` : "— *(chưa gán)*")
      lines.push(row([
        String(s.seq),
        s.title || "—",
        `\`${s.file}\``,
        writer,
        s.due || "—",
        s.status || "—",
      ]))
    }
  }

  return lines.join("\n") + "\n"
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Thư mục tài liệu, tương đối `docs/_shared/`. */
function folder(doc) {
  return doc.startsWith(`${SHARED_DIR}/`) ? doc.slice(SHARED_DIR.length + 1) : doc
}

function cell(v) {
  return String(v).replace(/\|/g, "\\|")
}

function row(cells) {
  return `| ${cells.map(cell).join(" | ")} |`
}
