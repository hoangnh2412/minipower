/**
 * Minipower — đường dẫn trong dự án đích (ADR-047 đợt 3).
 *
 * Các mẫu `rules.json → doc_paths` (`docs/…`, `design/…`) là đường dẫn **tương đối gốc dự án**,
 * nên chỉ được so trên đường dẫn đã đưa về dạng đó — so trên chuỗi thô thì `docs/` / `design/`
 * nằm giữa một URL (`figma.com/design/…`) hay sâu trong code (`frontend/src/design/…`) khớp oan,
 * và auto-routing chặn oan cả prompt (exit 2).
 */

import { isAbsolute, relative } from "node:path"

/** `scheme://…` (http, https, file, …) — địa chỉ, không phải file trong dự án. */
const URL_RE = /^[a-z][a-z0-9+.-]*:\/\//i

/**
 * Đường dẫn → dạng tương đối gốc dự án, dấu `/`, bỏ `./` đầu. URL, path tuyệt đối nằm ngoài
 * `root`, path có `..` thoát ra ngoài, chuỗi rỗng → null (không phải file của dự án).
 * @param {string|null|undefined} path
 * @param {string} root gốc dự án (tuyệt đối)
 * @returns {string|null}
 */
export function projectRelative(path, root) {
  const raw = String(path || "").trim()
  if (!raw || URL_RE.test(raw)) return null
  let rel = raw
  if (isAbsolute(raw) || /^[A-Za-z]:[\\/]/.test(raw)) {
    rel = relative(root, raw)
    if (!rel || isAbsolute(rel)) return null
  }
  rel = rel.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "").replace(/\/+$/, "")
  if (!rel || rel === ".." || rel.startsWith("../")) return null
  return rel
}

/**
 * Chữ trong prompt trông như đường dẫn (`@docs/ord/dat-hang/fr.md` của Claude Code): tách theo
 * khoảng trắng, bỏ `@` / nháy / ngoặc đầu, dấu câu cuối; chỉ giữ chữ có `/` hoặc `\` và không phải URL.
 * @param {string|null|undefined} prompt
 * @returns {string[]}
 */
export function promptPaths(prompt) {
  return String(prompt || "")
    .split(/\s+/)
    .map((t) => t.replace(/^[@"'`(<[]+/, "").replace(/[)"'`>\],.;:!?…]+$/, ""))
    .filter((t) => /[/\\]/.test(t) && !URL_RE.test(t))
}
