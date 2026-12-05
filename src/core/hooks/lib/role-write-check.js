/**
 * Minipower role-write-check — lớp kiểm sau bước của vùng ghi, chạy được ở mọi client (ADR-047
 * đợt 4, nháp 12 vai §17 điểm 2). Agent chính chụp `snapshot` ngay trước khi gọi agent vai, gọi
 * lại `since` ngay khi agent vai trả về: file mới đổi / đổi nội dung sau snapshot mà ngoài vùng
 * ghi của vai (cùng luật lớp chặn trước — ./role-write-guard.js) → FAIL. Giao song song `∥` nhiều
 * bước cùng `at` → một snapshot chung, kiểm với hợp vùng ghi của các vai (`roles`).
 *
 * "Đang đổi" = khác HEAD (đã stage hoặc chưa) + chưa theo dõi, theo `git status --porcelain -z
 * --untracked-files=all --no-renames` (đổi tên = xoá + thêm). Mỗi file kèm hash nội dung, nên
 * file đã đổi trước snapshot chỉ bị tính khi agent vai đổi tiếp nội dung của nó; file trong
 * snapshot mà nay trùng HEAD (bị hoàn lại) cũng là một lần ghi. Thêm vào đó:
 *  - file điều khiển client (`CONTROL_FILES` / `CONTROL_DIRS` — hook, file trỏ agent, plugin, link
 *    `.minipower/core`) luôn được hash, kể cả khi `.gitignore` bỏ qua: agent vai sửa chúng (bằng Bash,
 *    không qua lớp chặn trước) → FAIL;
 *  - repo con (submodule, repo lồng chưa theo dõi): đi vào bằng git của chính nó, liệt kê file đổi;
 *    HEAD repo con đổi / repo con biến mất → không so được, exit 2; repo con mới → mọi file nó theo
 *    dõi tính là ghi mới; thư mục repo con mà git không đọc được → exit 2, không báo OK.
 * Snapshot đặt ở `.minipower/snap-<WF>-<bước>.json` (`SNAPSHOT_PREFIX`) — trong dự án (client không đòi duyệt
 * như khi ghi ra ngoài), không phải `.git/` (Claude Code chặn ghi vào `.git/`: hook / config đặt ở đó chạy ở
 * lần git kế tiếp). Lệnh tự bỏ các file này khỏi danh sách đổi, kể cả khi dự án chưa ignore `.minipower/`.
 *
 * Giới hạn: file khác bị `.gitignore` / `.git/info/exclude` bỏ qua không thấy; file đặt
 * `git update-index --skip-worktree` / `--assume-unchanged` không thấy; HEAD đổi sau snapshot (agent
 * vai commit) → không so được, exit 2.
 */

import { createHash } from "node:crypto"
import { spawnSync } from "node:child_process"
import { lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync } from "node:fs"
import { join, posix, relative, resolve } from "node:path"

import { projectRelative } from "./project-paths.js"
import { decideWrite, ownersFor } from "./role-write-guard.js"

export const SNAPSHOT_KIND = "minipower-role-write-snapshot"
/** Chỗ agent chính lưu snapshot (tương đối gốc dự án) — không phải lần ghi của agent vai. */
export const SNAPSHOT_PREFIX = ".minipower/snap-"

/**
 * File điều khiển client do `minipower install` sinh (tương đối gốc dự án) — thường `.gitignore`.
 * Đổi trong một bước vai = agent vai sửa cách máy cưỡng chế chính nó.
 */
export const CONTROL_FILES = [".claude/settings.json", ".cursor/hooks.json", "opencode.json", ".minipower/core"]
/** Thư mục điều khiển: file trỏ agent (`minipower-agent-*.md`) · plugin OpenCode (mọi file bên dưới). */
export const CONTROL_DIRS = [
  { dir: ".claude/agents", match: (n) => n.startsWith("minipower-agent-") && n.endsWith(".md") },
  { dir: ".opencode/agents", match: (n) => n.startsWith("minipower-agent-") && n.endsWith(".md") },
  { dir: ".opencode/plugins", match: () => true, deep: true },
]

/** Lỗi không kiểm được (không phải FAIL vùng ghi) — bin in thông điệp, exit 2. */
export class CheckError extends Error {}

function git(cwd, args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  if (r.error) throw new CheckError(`không chạy được git: ${r.error.message}`)
  return r
}

const sha = (buf) => createHash("sha256").update(buf).digest("hex")
const samePath = (a, b) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b)

/** Hash nội dung một đường dẫn: file → sha256 · link → sha256 đích · folder → "dir" · không còn → "deleted". */
function contentHash(abs) {
  const st = lstatSync(abs, { throwIfNoEntry: false })
  if (!st) return "deleted"
  if (st.isSymbolicLink()) return `link:${sha(readlinkSync(abs))}`
  if (st.isDirectory()) return "dir"
  return sha(readFileSync(abs))
}

/** Đường dẫn (tương đối gốc dự án) của mọi file điều khiển đang có trên đĩa. */
function controlPaths(root) {
  const out = CONTROL_FILES.filter((p) => lstatSync(join(root, ...p.split("/")), { throwIfNoEntry: false }))
  const walk = (rel, spec) => {
    const abs = join(root, ...rel.split("/"))
    const st = lstatSync(abs, { throwIfNoEntry: false })
    if (!st || !st.isDirectory()) return
    for (const e of readdirSync(abs, { withFileTypes: true })) {
      const r = `${rel}/${e.name}`
      if (e.isDirectory() && spec.deep) walk(r, spec)
      else if (!e.isDirectory() && spec.match(e.name)) out.push(r)
    }
  }
  for (const spec of CONTROL_DIRS) walk(spec.dir, spec)
  return out
}

/** Gốc repo git chứa `dir` (realpath); không phải repo → null. */
function repoTop(dir) {
  const top = git(dir, ["rev-parse", "--show-toplevel"])
  return top.status === 0 ? realpathSync.native(resolve(top.stdout.trim())) : null
}

/**
 * Một repo (gốc `dir`), khoá file theo `prefix` (đường dẫn tương đối gốc repo ngoài cùng): ghi file
 * đang đổi vào `out.files`, HEAD của repo con vào `out.subs`, đi vào repo con (mục `git status` là
 * thư mục · gitlink trong index).
 */
function repoState(dir, prefix, out) {
  const head = git(dir, ["rev-parse", "--verify", "-q", "HEAD"])
  if (prefix) out.subs[prefix] = head.status === 0 ? head.stdout.trim() : null
  const st = git(dir, ["status", "--porcelain=v1", "-z", "--untracked-files=all", "--no-renames"])
  if (st.status !== 0) throw new CheckError(`git status lỗi${prefix ? ` trong repo con ${prefix}` : ""}: ${st.stderr.trim()}`)
  const key = (rel) => (prefix ? posix.join(prefix, rel) : rel)
  for (const entry of st.stdout.split("\0")) {
    if (!entry) continue
    const rel = entry.slice(3).replace(/\/$/, "")
    const abs = join(dir, ...rel.split("/"))
    const s = lstatSync(abs, { throwIfNoEntry: false })
    if (s && s.isDirectory() && !s.isSymbolicLink()) nestedRepo(abs, key(rel), out)
    else out.files[key(rel)] = contentHash(abs)
  }
  const ls = git(dir, ["ls-files", "-s", "-z"])
  if (ls.status !== 0) throw new CheckError(`git ls-files lỗi${prefix ? ` trong repo con ${prefix}` : ""}: ${ls.stderr.trim()}`)
  for (const entry of ls.stdout.split("\0")) {
    if (!entry.startsWith("160000 ")) continue
    const rel = entry.slice(entry.indexOf("\t") + 1)
    nestedRepo(join(dir, ...rel.split("/")), key(rel), out)
  }
}

/** Thư mục repo con: đi vào bằng git của nó. Submodule chưa init (rỗng / không có) → "uninit"; có file mà git không đọc được → lỗi. */
function nestedRepo(abs, key, out) {
  if (key in out.subs) return
  const s = lstatSync(abs, { throwIfNoEntry: false })
  if (!s || (s.isDirectory() && !readdirSync(abs).length)) {
    out.subs[key] = "uninit"
    return
  }
  const top = s.isDirectory() ? repoTop(abs) : null
  if (!top || !samePath(top, realpathSync.native(abs))) {
    throw new CheckError(`${key}: thư mục repo con (submodule / repo lồng) mà git không đọc được như một repo — không kiểm được file bên trong`)
  }
  repoState(top, key, out)
}

/**
 * Trạng thái git của dự án: gốc repo, HEAD, mọi file đang đổi kèm hash (cả repo con), HEAD repo con,
 * và hash file điều khiển client.
 * @returns {{top: string, head: string|null, files: Record<string, string>, subs: Record<string, string|null>}}
 *   `files` khoá theo đường dẫn tương đối gốc repo
 */
export function gitState(root) {
  const topDir = repoTop(root)
  if (!topDir) {
    throw new CheckError(`${root} không nằm trong repo git — lệnh kiểm sau bước cần git (git init + commit trước khi chạy workflow)`)
  }
  // đường dẫn thật (macOS /var → /private/var, Windows tên 8.3): git trả gốc repo dạng realpath
  const head = git(topDir, ["rev-parse", "--verify", "-q", "HEAD"])
  const out = { files: {}, subs: {} }
  repoState(topDir, "", out)
  const base = realpathSync.native(root)
  const inTop = relative(topDir, base).split("\\").join("/")
  for (const p of controlPaths(base)) out.files[posix.join(inTop, p)] = contentHash(join(base, ...p.split("/")))
  const snapPrefix = posix.join(inTop, SNAPSHOT_PREFIX)
  for (const k of Object.keys(out.files)) if (k.startsWith(snapPrefix)) delete out.files[k]
  return { top: topDir, head: head.status === 0 ? head.stdout.trim() : null, files: out.files, subs: out.subs }
}

/** Snapshot để agent chính lưu ra file (`.minipower/snap-<WF>-<bước>.json`). */
export function takeSnapshot(root) {
  const { head, files, subs } = gitState(root)
  return { kind: SNAPSHOT_KIND, head, subs, files }
}

/** Đọc lại snapshot đã lưu — sai khuôn → CheckError. */
export function parseSnapshot(text, where) {
  let data
  try {
    data = JSON.parse(text)
  } catch (e) {
    throw new CheckError(`${where}: không phải JSON snapshot (${e.message}) — chụp lại bằng --snapshot`)
  }
  const obj = (v) => typeof v === "object" && v !== null && !Array.isArray(v)
  if (!obj(data) || data.kind !== SNAPSHOT_KIND || !obj(data.files) || !obj(data.subs) || !("head" in data)) {
    throw new CheckError(`${where}: không phải snapshot của role-write-check (bản này) — chụp lại bằng --snapshot`)
  }
  return data
}

/**
 * File đổi sau snapshot, đối chiếu hợp vùng ghi của các vai.
 * @param {{root: string, roles: {id:string, writes:string[]}[], snapshot: object, ignore?: string[]}} o
 *   `roles` — một vai, hoặc các vai giao song song cùng `at`; `ignore` — đường dẫn tuyệt đối không
 *   tính (chính file snapshot nếu git liệt kê được); `pathMap` — tuỳ chỉnh đường dẫn surface
 * @returns {{changed: number, outside: {path: string, why: string, owners: string[]}[]}}
 */
export function checkSince({ root, roles, snapshot, ignore = [], pathMap = null }) {
  if (!roles.length) throw new CheckError("thiếu vai để kiểm")
  const now = gitState(root)
  if (now.head !== snapshot.head) {
    throw new CheckError(`HEAD đổi sau snapshot (${snapshot.head ?? "chưa có commit"} → ${now.head ?? "chưa có commit"}) — agent vai không được commit / đổi nhánh; so tay git log rồi báo người`)
  }
  for (const [k, h] of Object.entries(snapshot.subs)) {
    if (!(k in now.subs)) throw new CheckError(`repo con ${k} không còn sau snapshot — không so được file bên trong; báo người`)
    if (now.subs[k] !== h) {
      throw new CheckError(`HEAD repo con ${k} đổi sau snapshot (${h ?? "chưa có commit"} → ${now.subs[k] ?? "chưa có commit"}) — agent vai không được commit / đổi nhánh trong repo con; so tay git log rồi báo người`)
    }
  }
  const base = realpathSync.native(root)
  const skip = new Set(ignore.map((p) => projectRelative(realpathSync.native(p), now.top)).filter(Boolean))
  const paths = new Set([...Object.keys(now.files), ...Object.keys(snapshot.files)])
  const changed = new Set([...paths].filter((p) => !skip.has(p) && now.files[p] !== snapshot.files[p]))
  for (const [k, h] of Object.entries(now.subs)) {
    if (k in snapshot.subs || h === "uninit") continue
    const ls = git(join(now.top, ...k.split("/")), ["ls-files", "-z"])
    if (ls.status !== 0) throw new CheckError(`repo con mới ${k}: git ls-files lỗi (${ls.stderr.trim()})`)
    for (const f of ls.stdout.split("\0")) if (f) changed.add(posix.join(k, f))
  }
  const cache = new Map()
  const outside = []
  for (const p of [...changed].sort()) {
    const rel = projectRelative(join(now.top, ...p.split("/")), base)
    const ds = roles.map((role) => ({ role, d: decideWrite(rel, role, base, cache, undefined, pathMap) }))
    if (ds.some((x) => x.d.allow)) continue
    const why = ds.length === 1 ? ds[0].d.why : ds.map((x) => `${x.role.id}: ${x.d.why}`).join("; ")
    const owners = rel ? [...new Set(ds.flatMap((x) => ownersFor(rel, x.d, base, cache, pathMap)))] : []
    outside.push({ path: rel ?? p, why, owners })
  }
  return { changed: changed.size, outside }
}
