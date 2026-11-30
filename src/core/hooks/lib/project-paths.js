/**
 * Minipower — đường dẫn trong dự án đích (ADR-047 đợt 3).
 *
 * Các mẫu `rules.json → doc_paths` (`docs/…`, `design/…`) là đường dẫn **tương đối gốc dự án**,
 * nên chỉ được so trên đường dẫn đã đưa về dạng đó — so trên chuỗi thô thì `docs/` / `design/`
 * nằm giữa một URL (`figma.com/design/…`) hay sâu trong code (`frontend/src/design/…`) khớp oan,
 * và auto-routing chặn oan cả prompt (exit 2).
 */

import { isAbsolute, relative, resolve } from "node:path"

/** `scheme://…` (http, https, file, …) — địa chỉ, không phải file trong dự án. */
const URL_RE = /^[a-z][a-z0-9+.-]*:\/\//i

/**
 * Đường dẫn → dạng tương đối gốc dự án, dấu `/`, đã chuẩn hoá: `\` → `/`, rồi resolve theo `root`
 * và tính lại tương đối — `.` / `..` / `//` ở giữa được gộp trước khi ai so glob
 * (`backend/../memory/x.md` → `memory/x.md`, không còn khớp oan `backend/**`). URL, path tuyệt đối
 * nằm ngoài `root`, path `..` thoát ra ngoài, chuỗi rỗng, chính gốc → null (không phải file của dự án).
 * @param {string|null|undefined} path
 * @param {string} root gốc dự án (tuyệt đối)
 * @returns {string|null}
 */
export function projectRelative(path, root) {
  const raw = String(path || "").trim()
  if (!raw || URL_RE.test(raw)) return null
  const slashed = raw.replace(/\\/g, "/")
  const abs = isAbsolute(slashed) || /^[A-Za-z]:\//.test(slashed) ? slashed : resolve(root, slashed)
  const rel = relative(root, abs).replace(/\\/g, "/")
  if (!rel || isAbsolute(rel) || /^[A-Za-z]:\//.test(rel) || rel === ".." || rel.startsWith("../")) return null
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
