/**
 * Minipower — đường dẫn trong dự án đích (ADR-047 đợt 3).
 *
 * Các mẫu `rules.json → doc_paths` (`docs/…`, `design/…`) là đường dẫn **tương đối gốc dự án**,
 * nên chỉ được so trên đường dẫn đã đưa về dạng đó — so trên chuỗi thô thì `docs/` / `design/`
 * nằm giữa một URL (`figma.com/design/…`) hay sâu trong code (`frontend/src/design/…`) khớp oan,
 * và auto-routing chặn oan cả prompt (exit 2).
 */

import { existsSync, lstatSync, statSync } from "node:fs"
import { dirname, isAbsolute, join, relative, resolve } from "node:path"

/** `scheme://…` (http, https, file, …) — địa chỉ, không phải file trong dự án. */
const URL_RE = /^[a-z][a-z0-9+.-]*:\/\//i

/**
 * Dấu mốc gốc dự án (#71): thư mục `minipower install` dựng, và là nơi hook đang chạy từ đó
 * (`node .minipower/core/hooks/bin/…`) — hook chạy được tức là nó có.
 */
const MARKER = ".minipower"

/** Trần số cấp cha được lần ngược, đếm từ thư mục chứa file (#71 — "tránh tìm quá rộng"). */
export const MAX_PARENT_LEVELS = 8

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
 * Đường dẫn tuyệt đối của `path`, dấu `/` chuẩn hoá. `cwd` CHỈ để nở đường dẫn viết tắt
 * (`docs/fr.md`) — từ #71 nó thôi làm nguồn của gốc dự án.
 * @returns {string|null} null = URL / chuỗi rỗng, không phải file
 */
export function toAbsolute(path, cwd) {
  const raw = String(path || "").trim()
  if (!raw || URL_RE.test(raw)) return null
  const slashed = raw.replace(/\\/g, "/")
  return isAbsolute(slashed) || /^[A-Za-z]:\//.test(slashed) ? resolve(slashed) : resolve(cwd, slashed)
}

/**
 * Dấu vết bản cài ở `root` — điều kiện thứ hai của #71. KHÔNG dùng để loại một gốc: thiếu dấu vết thì
 * vẫn nhận gốc rồi kêu lên, vì "không nhận ra gốc" chính là con bệnh đang vá (mọi cổng im lặng cho qua).
 * @returns {string[]} chỗ thiếu; rỗng = đủ dấu vết, im lặng
 */
function markerIssues(root) {
  const mp = join(root, MARKER)
  const out = []
  const core = lstatSync(join(mp, "core"), { throwIfNoEntry: false })
  if (!core) out.push(`${MARKER}/core thiếu`)
  else if (!core.isSymbolicLink()) out.push(`${MARKER}/core không phải link tới repo nguồn`)
  if (!existsSync(join(mp, "VERSION"))) out.push(`${MARKER}/VERSION thiếu`)
  if (!existsSync(join(root, "AGENTS.md"))) out.push("AGENTS.md thiếu")
  return out
}

/**
 * Gốc dự án của `path` — **suy từ chính đường dẫn đang xử**, không nhận từ bên ngoài (#71).
 *
 * Vì sao đổi: gốc cũ lấy từ nơi tiến trình đang đứng (`projectRoot()` = `MP_PROJECT_ROOT` / `cwd`),
 * nên nó và đường dẫn client gửi là hai nguồn độc lập, **lệch chữ được** — dự án nằm dưới lối tắt thư
 * mục (macOS `/var` → `/private/var`, junction trên Windows), hoặc phiên chạy từ một thư mục con.
 * Lệch thì `projectRelative()` trả null, mà null đang mang hai nghĩa bị nhập một ("ngoài dự án" = cho
 * qua đúng · "không quy được về gốc" = KHÔNG được cho qua im lặng) ⇒ `protectedHit` không chặn,
 * `isMinipowerProject` thoát sớm ⇒ cả bốn bậc im lặng cho qua, kể cả vùng khoá cứng.
 * Lần ngược lên thì gốc và phần còn lại **cắt ra từ cùng một chuỗi** — không còn phép trừ hai nguồn.
 *
 * @param {string|null|undefined} path đường dẫn tool định ghi
 * @param {string} cwd chỗ đứng của tiến trình, chỉ để nở đường dẫn viết tắt
 * @returns {{root: string|null, issues: string[], capped: boolean}}
 *   `root` null + `capped` false → ngoài mọi dự án minipower (nghĩa DUY NHẤT còn lại, im lặng đúng).
 *   `root` null + `capped` true → chạm trần {@link MAX_PARENT_LEVELS} cấp cha mà chưa gặp dấu mốc —
 *   **phải kêu lên**, không được lặng lẽ kết luận "ngoài dự án" (đó là chính con bệnh đang vá).
 *   `root` khác null + `issues` khác rỗng → nhận gốc, kèm chỗ thiếu của bản cài.
 */
export function findProjectRoot(path, cwd) {
  const abs = toAbsolute(path, cwd)
  if (!abs) return { root: null, issues: [], capped: false }
  const found = walkUpToMarker(dirname(abs))
  return found.root ? { root: found.root, issues: markerIssues(found.root), capped: false } : found
}

/**
 * Thư mục mang dấu mốc, lần ngược từ `startDir` lên — **nơi DUY NHẤT** luật "gốc dự án ở đâu" được thi
 * hành (#71). Hai lối vào dùng chung lõi này, khác nhau ở chỗ bắt đầu:
 *   - {@link findProjectRoot} — bắt đầu từ thư mục chứa **đích ghi** (client gửi đường dẫn đầy đủ);
 *   - {@link markerRoot} — bắt đầu từ **chỗ đứng của tiến trình**, cho đường dẫn trong prompt: `docs/fr.md`
 *     người gõ là "tương đối GỐC DỰ ÁN", mà đường dẫn tương đối thì không có gì để lần ngược.
 * @param {string} startDir
 * @returns {{root: string|null, issues: string[], capped: boolean}}
 */
function walkUpToMarker(startDir) {
  // level 0 = chính `startDir`, rồi tối đa MAX_PARENT_LEVELS cấp cha
  let dir = startDir
  for (let level = 0; level <= MAX_PARENT_LEVELS; level++) {
    const st = statSync(join(dir, MARKER), { throwIfNoEntry: false })
    if (st && st.isDirectory()) return { root: dir, issues: [], capped: false }
    const up = dirname(dir)
    if (up === dir) return { root: null, issues: [], capped: false } // tới gốc ổ đĩa: đúng là ngoài dự án
    dir = up
  }
  return { root: null, issues: [], capped: true }
}

/**
 * Gốc dự án suy từ chỗ đứng của tiến trình — cho mọi hook đọc đường dẫn trong **prompt / attachment**
 * (auto-routing · prereq-gate · token-guard) và đọc **file cấu hình** của dự án (`profile.json`,
 * `clients.json`). Vá cùng một bệnh với {@link findProjectRoot}: phiên mở từ một thư mục con thì `cwd`
 * không phải gốc, `projectRelative` trả null, mẫu `docs/{module}/` không khớp gì ⇒ cổng **không phản ứng**
 * mà người không biết. Ở đây không lần ngược từ đường dẫn được, vì đường dẫn trong prompt là tương đối
 * gốc dự án, nên lần ngược từ `cwd`.
 * @param {string} cwd
 * @returns {string|null} null = không gặp dấu mốc trong tầm (dự án không dùng minipower — người gọi giữ `cwd`)
 */
export function markerRoot(cwd) {
  return walkUpToMarker(resolve(cwd)).root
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
