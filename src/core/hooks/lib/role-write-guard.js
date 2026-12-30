/**
 * Minipower — vùng ghi của vai (ADR-047 QĐ-2 · nháp 12 vai §0.5 điều 1, §0.12, §17 điểm 2).
 * Một bộ luật cho hai lớp: chặn trước (`bin/role-write-guard.js`, hook PreToolUse `.claude/settings.json`
 * / plugin, nhận vai qua `agent_type`) và kiểm sau bước (`bin/role-write-check.js`, mọi client).
 *
 * Vai được ghi một file (đường dẫn tương đối gốc dự án, đã chuẩn hoá `..`) khi:
 *  1. File ngoài dự án → không.
 *  2. `docs/_shared/**\/_index.md` (đầu mục) → chỉ mẫu `writes` kết thúc bằng `/_index.md` (của
 *     project-manager); mẫu `…/**` của vai viết nội dung không cho ghi đầu mục.
 *  3. File nằm trong tài liệu dùng chung có `_index.md` (folder gần nhất dưới `docs/_shared/`) →
 *     đầu mục quyết: mục có trong `sections` và `writer` (mục không có `writer` → `writer_default`)
 *     là vai này. Mục khai `X/README.md` là đầu mục của folder `X/` — file khác trong folder đó
 *     thuộc cùng mục. Mục chưa có trong `sections` → không ai ghi: vai không phải `writer_default` →
 *     "ngoài vùng ghi, tài liệu do `writer_default` viết"; `writer_default` → "nhắc PM thêm mục".
 *     `_index.md` hỏng → chặn mọi file của tài liệu đó, báo rõ — không rơi về `writes`.
 *  4. Còn lại → khớp `roles[].writes` hoặc `role_common_writes` (`{role}` = id vai).
 *
 * Glob tối thiểu (không dependency): `*` không qua `/`, `**` qua `/` (`a/**\/b` khớp cả `a/b`),
 * `?` một ký tự khác `/`. Đoạn ngay dưới `docs/` bắt đầu bằng `_` (`_shared`, `_governance`,
 * `_template`) chỉ khớp mẫu viết literal đoạn đó — `docs/*\/*\/fr.md` không lan sang
 * `docs/_shared/adr/fr.md`. Hoa thường: FS không phân biệt (win32, darwin) → so không phân biệt;
 * nơi khác → phân biệt (sai hoa thường thì chặn).
 */

import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs"
import { basename, dirname, isAbsolute, join, posix, resolve } from "node:path"

import { parseSimpleYaml } from "../../docgraph/lib/parser.js"
import { projectRelative } from "./project-paths.js"
import { MAIN_AGENT_WRITES, ROLE_COMMON_WRITES, ROLES, RULES } from "./rules.js"

const SHARED = "docs/_shared/"
const INDEX = "_index.md"
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---/

/** Tên agent vai: `minipower-agent-{id vai}`. */
export const AGENT_PREFIX = "minipower-agent-"

/**
 * @returns {string[]} Vùng khoá với MỌI caller — `rules.json → protected_paths`. Đọc trong hàm,
 * không phải hằng mức module: `rules.js` nạp vòng ngược lại file này (`reviewPlan`).
 */
export const protectedPaths = () => RULES.protected_paths

/** FS mặc định không phân biệt hoa thường (Windows, macOS) → so vùng ghi, tìm `_index.md` không phân biệt. */
export const CASE_FOLD = process.platform === "win32" || process.platform === "darwin"
const fold = (s, ci) => (ci ? s.toLowerCase() : s)

/**
 * `agent_type` trong JSON hook của Claude Code — ai gọi tool. Claude Code 2.1.319 (chạy thật
 * 2026-11-30) gửi `agent_type` (= `name` của subagent) kèm `agent_id` chỉ khi SUBAGENT gọi tool;
 * agent chính gọi thì không có trường này. Client không gửi trường này → mọi lần gọi trông như của
 * agent chính (không phân biệt được) — lớp kiểm sau bước `role-write-check` vẫn bắt.
 * @param {Record<string, any>} data JSON stdin đã parse (object)
 * @returns {{agent: string|undefined}|{error: string}} `agent` undefined = agent chính
 */
export function hookAgentType(data) {
  const a = data.agent_type
  if (a === undefined) return { agent: undefined }
  if (typeof a !== "string" || !a.trim()) return { error: `agent_type không phải chuỗi khác rỗng: ${JSON.stringify(a)}` }
  return { agent: a }
}

/** Glob → RegExp neo hai đầu; `ci` = không phân biệt hoa thường. */
export function globToRegExp(glob, ci = false) {
  let re = ""
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]
    if (c === "*" && glob[i + 1] === "*") {
      i++
      if (glob[i + 1] === "/") {
        i++
        re += "(?:.*/)?"
      } else re += ".*"
    } else if (c === "*") re += "[^/]*"
    else if (c === "?") re += "[^/]"
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&")
  }
  return new RegExp(`^${re}$`, ci ? "i" : "")
}

/** Đoạn ngay dưới `docs/` bắt đầu bằng `_` → mẫu phải viết literal đúng đoạn đó (không ký tự đại diện). */
function reservedDocsSegmentOk(glob, path, ci) {
  const [p0, p1] = path.split("/")
  if (fold(p0, ci) !== "docs" || !p1 || !p1.startsWith("_")) return true
  const [g0, g1] = glob.split("/")
  return fold(g0, ci) === "docs" && g1 !== undefined && fold(g1, ci) === fold(p1, ci)
}

/** `path` (tương đối, dấu `/`) khớp `glob` không. `ci` mặc định theo FS của máy (`CASE_FOLD`). */
export function matchGlob(glob, path, ci = CASE_FOLD) {
  return reservedDocsSegmentOk(glob, path, ci) && globToRegExp(glob, ci).test(path)
}

/**
 * `path` có rơi vào vùng khoá cứng (`protected_paths`) không — kiểm **trước** khi phân biệt caller,
 * nên áp cả agent chính, subagent ngoài minipower lẫn agent vai. Lý do vùng này tồn tại: ở dự án
 * đích `.minipower/core` là symlink / junction trỏ thẳng vào repo nguồn minipower, nên một lần ghi
 * ở đó là sửa chính bộ công cụ đang cưỡng chế dự án — không phải sửa dự án.
 * Giới hạn đã biết: chỉ bắt được đường dẫn quy về được gốc dự án; ai ghi thẳng đường dẫn tuyệt đối
 * của repo nguồn thì đó là lần ghi vào repo khác, lớp này không thấy.
 * @param {string} path đường dẫn tool định ghi (tuyệt đối hoặc tương đối gốc dự án)
 * @param {string} root gốc dự án
 * @returns {string|null} mẫu khớp; null = ngoài vùng khoá
 */
export function protectedHit(path, root) {
  const rel = projectRelative(path, root)
  if (!rel) return null
  return protectedPaths().find((g) => matchGlob(g, rel)) ?? null
}

/** Thông điệp chặn của vùng khoá cứng — nơi DUY NHẤT luật "không sửa chéo hai repo" được nói ra. */
export function protectedMessage(path, hit) {
  return [
    `[role-write-guard] CHẶN ghi ${path} — khớp vùng khoá \`${hit}\` (rules.json → protected_paths).`,
    "`.minipower/core` là bản cài của minipower (symlink / junction trỏ vào repo nguồn): ghi ở đây là sửa thẳng bộ công cụ đang cưỡng chế dự án này, không phải sửa dự án.",
    "Cách làm đúng: mở issue ở repo minipower (hoặc sửa trong chính repo đó rồi cài lại) — dừng, báo người.",
  ].join("\n")
}

/**
 * Lần ghi của **agent chính** (phiên không có `agent_type`) có nằm trong vùng của nó không — #54 hình (a).
 * Hàm thuần, không đọc stdin: shim gọi, test gọi thẳng.
 *
 * NHỊP 1 (#54 mục 5.3): kết quả này chỉ dùng để **cảnh báo**, shim vẫn exit 0. Lý do không chặn
 * ngay: đo được **195/688 file (28%)** agent chính ghi không thuộc `writes` của vai nào, bật thẳng
 * exit 2 là chặn oan ở lần ghi đầu.
 *
 * Phân biệt hai loại lệch, vì hai loại cần hai cách xử khác nhau:
 *  - `owners` rỗng → **chưa ai khai** đường dẫn: nếu hợp lệ thì khai vào `main_agent_writes`
 *    (hoặc `memory/profile.json → main_agent_writes_extra` cho đồ nghề riêng của dự án);
 *  - `owners` có vai → agent chính đang **ghi đè vùng của vai**: đúng ra bước đó phải giao cho vai
 *    (đo được 493/688 file thuộc loại này — chặn-mặc-định theo `writes` KHÔNG bắt được, vì khớp mẫu).
 *
 * @param {string} path đường dẫn tool định ghi (tuyệt đối hoặc tương đối gốc dự án)
 * @param {string} root gốc dự án
 * @param {string[]} [extra] vùng riêng của dự án (`readMainAgentExtra`)
 * @param {Record<string,string>|null} [pathMap] `profile.json → path_map`
 * @returns {{inZone: true, hit: string} | {inZone: false, rel: null} | {inZone: false, rel: string, owners: string[]}}
 */
export function decideMainAgentWrite(path, root, extra = [], pathMap = null) {
  const rel = projectRelative(path, root)
  // Ngoài gốc dự án: không phải việc của luật này (vùng khoá cứng đã xét trước đó ở shim).
  if (!rel) return { inZone: false, rel: null }
  const hit = [...MAIN_AGENT_WRITES, ...extra].find((g) => matchGlob(g, rel))
  if (hit) return { inZone: true, hit }
  return { inZone: false, rel, owners: ownersOf(rel, root, ROLES, new Map(), pathMap) }
}

/** Thông điệp nhịp 1 — cảnh báo, KHÔNG chặn. Nói rõ việc cần làm theo từng loại lệch. */
export function mainAgentWarnMessage(path, rel, owners) {
  const head = `[WARN] [role-write-guard] agent chính ghi ${path} — ngoài \`main_agent_writes\`.`
  const why = owners.length
    ? `Đường dẫn này thuộc vùng ghi của vai: ${owners.map((o) => `\`${o}\``).join(" · ")} — theo kế hoạch, bước chạm file này phải giao cho vai đó, agent chính chỉ lập kế hoạch và theo dõi.`
    : "Chưa vùng nào khai đường dẫn này. Nếu đây là việc hợp lệ của agent chính: khai vào `rules.json → main_agent_writes` (vùng chung mọi dự án) hoặc `memory/profile.json → main_agent_writes_extra` (đồ nghề riêng dự án này)."
  return `${head}\n${why}\nNhịp 1: chỉ cảnh báo, không chặn (#54 mục 5.3).`
}

/** Vai theo id; không có → null. */
export function findRole(id, roles = ROLES) {
  return roles.find((r) => r.id === id) || null
}

/**
 * Thay prefix chuẩn của surface bằng path tuỳ chỉnh trong một mẫu glob.
 * `docs` không được map (cấu trúc `docs/_shared/` + `_index.md` phụ thuộc prefix cố định).
 * Giá trị `pathMap[surface]` có thể là chuỗi đơn hoặc mảng (nhiều folder cùng surface).
 * @param {string} pattern mẫu glob chuẩn, vd `backend/**`
 * @param {Record<string,string|string[]>|null} pathMap `{surface_id: path | [path, …]}` hoặc null
 * @returns {string[]} mẫu đã thay prefix — một hoặc nhiều; nguyên mẫu nếu không khớp / pathMap null
 */
export function mapPattern(pattern, pathMap) {
  if (!pathMap) return [pattern]
  for (const s of RULES.project_surfaces) {
    if (s.id === "docs") continue
    const raw = pathMap[s.id]
    if (!raw) continue
    const customs = Array.isArray(raw) ? raw : [raw]
    if (customs.length === 1 && customs[0] === s.path) continue
    const prefix = s.path + "/"
    if (pattern.startsWith(prefix)) {
      return customs.map((c) => c + "/" + pattern.slice(prefix.length))
    }
  }
  return [pattern]
}

/** Mọi mẫu vùng ghi tĩnh của vai: `writes` + `role_common_writes` đã thay `{role}` (và `pathMap` nếu có). */
export function rolePatterns(role, common = ROLE_COMMON_WRITES, pathMap = null) {
  const raw = [...role.writes, ...common.map((p) => p.split("{role}").join(role.id))]
  if (!pathMap) return raw
  return raw.flatMap((p) => mapPattern(p, pathMap))
}

/**
 * Đọc đầu mục `<doc>/_index.md` (YAML strict của docgraph; bỏ BOM UTF-8 đầu file).
 * @returns {{writer_default: string|null, sections: {file:string, writer:string|null}[]} | {error: string}}
 */
export function readDocIndex(root, doc) {
  const file = join(root, ...doc.split("/"), INDEX)
  let text
  try {
    text = readFileSync(file, "utf8").replace(/^\uFEFF/, "")
  } catch (e) {
    return { error: `không đọc được: ${e.message}` }
  }
  const fm = FRONTMATTER.exec(text)
  if (!fm) return { error: "thiếu frontmatter `---`" }
  let data
  try {
    data = parseSimpleYaml(fm[1], { strict: true })
  } catch (e) {
    return { error: e.message }
  }
  if (data.kind !== "doc-index") return { error: "frontmatter không có `kind: doc-index`" }
  const list = data.sections === undefined ? [] : data.sections
  if (!Array.isArray(list)) return { error: "`sections` phải là danh sách" }
  const sections = []
  for (const [i, s] of list.entries()) {
    if (!s || typeof s !== "object" || !s.file) return { error: `sections[${i}] thiếu \`file\`` }
    sections.push({ file: String(s.file), writer: s.writer == null ? null : String(s.writer) })
  }
  const wd = data.writer_default
  return { writer_default: wd == null || String(wd).trim() === "" ? null : String(wd), sections }
}

/**
 * Mục khai `X/README.md` là **đầu mục của folder `X/`** — mọi file khác trong folder đó thuộc cùng
 * mục, cùng `writer`. Không có luật này thì file lồng sâu (`guide/dev-guide/authentication/*.md`,
 * đo thật: 3 file trên dự án đích) không vai nào ghi được, kể cả vai được `_index.md` giao.
 * @returns {{file:string, writer:string|null}|null} mục của folder gần nhất
 */
function folderSection(idx, file, ci) {
  let dir = posix.dirname(file)
  while (dir !== "." && dir !== "/" && dir !== "") {
    const readme = `${dir}/README.md`
    const hit = idx.sections.find((s) => fold(s.file, ci) === fold(readme, ci))
    if (hit) return hit
    dir = posix.dirname(dir)
  }
  return null
}

/** Folder tài liệu dùng chung gần nhất chứa `_index.md` của `rel` (không tính chính `docs/_shared/`). */
function governingDoc(rel, root, ci) {
  let dir = posix.dirname(rel)
  while (fold(dir, ci).startsWith(SHARED)) {
    if (existsSync(join(root, ...dir.split("/"), INDEX))) return dir
    dir = posix.dirname(dir)
  }
  return null
}

/**
 * Một vai có được ghi `rel` không.
 * @param {string|null} rel đường dẫn tương đối gốc dự án (null = ngoài dự án)
 * @param {{id:string, writes:string[]}} role
 * @param {string} root
 * @param {Map<string, ReturnType<typeof readDocIndex>>} [cache] đầu mục đã đọc trong cùng lượt
 * @param {boolean} [ci] so không phân biệt hoa thường (mặc định theo FS của máy)
 * @param {Record<string,string>|null} [pathMap] tuỳ chỉnh đường dẫn surface (`profile.json → path_map`)
 * @returns {{allow: boolean, why: string, owners?: string[]}} `owners` = vai nhận góp ý khi luật chỉ đích danh
 */
export function decideWrite(rel, role, root, cache = new Map(), ci = CASE_FOLD, pathMap = null) {
  if (!rel) return { allow: false, why: "file nằm ngoài dự án" }
  const patterns = rolePatterns(role, ROLE_COMMON_WRITES, pathMap)
  const isIndex = (p) => fold(posix.basename(p), ci) === INDEX
  if (fold(rel, ci).startsWith(SHARED) && isIndex(rel)) {
    const hit = patterns.find((p) => isIndex(p) && matchGlob(p, rel, ci))
    return hit
      ? { allow: true, why: `đầu mục — khớp \`${hit}\`` }
      : { allow: false, why: "đầu mục `_index.md` chỉ project-manager ghi" }
  }
  const doc = fold(rel, ci).startsWith(SHARED) ? governingDoc(rel, root, ci) : null
  if (doc) {
    if (!cache.has(doc)) cache.set(doc, readDocIndex(root, doc))
    const idx = cache.get(doc)
    if ("error" in idx) return { allow: false, why: `${doc}/${INDEX} hỏng (${idx.error}) — chặn mọi file của tài liệu này tới khi project-manager sửa đầu mục` }
    const file = rel.slice(doc.length + 1)
    const sec = idx.sections.find((s) => fold(s.file, ci) === fold(file, ci)) ?? folderSection(idx, file, ci)
    if (!sec) {
      const wd = idx.writer_default
      if (patterns.some((p) => isIndex(p) && matchGlob(p, `${doc}/${INDEX}`, ci))) {
        return { allow: false, why: `\`${file}\` chưa có trong ${doc}/${INDEX} — thêm mục vào đầu mục trước khi ghi` }
      }
      if (wd && wd !== role.id) {
        return { allow: false, why: `ngoài vùng ghi của vai ${role.id} — tài liệu \`${doc}\` do \`${wd}\` viết; ghi góp ý cho vai đó`, owners: [wd] }
      }
      return { allow: false, why: `\`${file}\` chưa có trong ${doc}/${INDEX} — nhắc project-manager thêm mục` }
    }
    const writer = sec.writer ?? idx.writer_default
    if (!writer) return { allow: false, why: `mục \`${file}\` chưa gán \`writer\` và ${doc}/${INDEX} không có \`writer_default\` — nhắc project-manager gán` }
    return writer === role.id
      ? { allow: true, why: `mục được ${doc}/${INDEX} giao cho ${role.id}` }
      : { allow: false, why: `mục \`${file}\` được ${doc}/${INDEX} giao cho ${writer}` }
  }
  const hit = patterns.find((p) => matchGlob(p, rel, ci))
  return hit ? { allow: true, why: `khớp \`${hit}\`` } : { allow: false, why: "ngoài vùng ghi của vai" }
}

/** Vai nào được ghi `rel` — để chỉ đường "ghi góp ý cho vai sở hữu". */
export function ownersOf(rel, root, roles = ROLES, cache = new Map(), pathMap = null) {
  return roles.filter((r) => decideWrite(rel, r, root, cache, undefined, pathMap).allow).map((r) => r.id)
}

/** Vai nhận góp ý khi `d` chặn `rel`: vai luật chỉ đích danh (`d.owners`), không có thì mọi vai được ghi `rel`. */
export function ownersFor(rel, d, root, cache = new Map(), pathMap = null) {
  return d.owners || ownersOf(rel, root, ROLES, cache, pathMap)
}

/** Vùng ghi rút gọn cho thông điệp chặn. */
export function zoneSummary(role, max = 10, pathMap = null) {
  const all = rolePatterns(role, ROLE_COMMON_WRITES, pathMap)
  const head = all.slice(0, max).map((p) => `\`${p}\``).join(" · ")
  return all.length > max ? `${head} · … +${all.length - max} mẫu (đủ ở mục Phần cứng của AGENT.md)` : head
}

/**
 * Đường dẫn thật của `rel`: realpath của mục có thật gần nhất (chính file, hoặc thư mục cha) + phần
 * chưa có — symlink / junction trong vùng ghi trỏ chỗ khác thì lộ ra đích thật.
 * @returns {{rel: string|null}|{error: string}} `rel` tương đối gốc thật của dự án; null = đích ngoài dự án
 */
export function realProjectPath(rel, root) {
  let probe = join(root, ...rel.split("/"))
  const rest = []
  try {
    while (!lstatSync(probe, { throwIfNoEntry: false })) {
      const up = dirname(probe)
      if (up === probe) break
      rest.unshift(basename(probe))
      probe = up
    }
    return { rel: projectRelative(join(realpathSync.native(probe), ...rest), realpathSync.native(root)) }
  } catch (e) {
    return { error: `không lấy được đường dẫn thật của ${probe} (${e.code || e.message}) — link gãy hoặc đường dẫn đi qua một file?` }
  }
}

/**
 * `path` → tương đối gốc dự án. Gốc và `path` có thể là hai cách viết của cùng một chỗ — macOS `/var`
 * là symlink tới `/private/var`: hook nhận gốc = `cwd` (đường dẫn thật) còn `file_path` theo đường dẫn
 * chữ, hoặc ngược lại (CI macOS 2026-11-30: lần ghi trong vùng bị chặn oan). So chữ không ra thì so
 * trên đường dẫn thật cả hai phía; vẫn không ra → ngoài dự án.
 * @returns {{rel: string|null}|{error: string}}
 */
function lexicalRelative(path, root) {
  const rel = projectRelative(path, root)
  if (rel) return { rel }
  const raw = String(path || "").trim().replace(/\\/g, "/")
  if (!(isAbsolute(raw) || /^[A-Za-z]:\//.test(raw))) return { rel: null }
  let probe = resolve(raw)
  const rest = []
  try {
    while (!lstatSync(probe, { throwIfNoEntry: false })) {
      const up = dirname(probe)
      if (up === probe) break
      rest.unshift(basename(probe))
      probe = up
    }
    return { rel: projectRelative(join(realpathSync.native(probe), ...rest), realpathSync.native(root)) }
  } catch (e) {
    return { error: `không lấy được đường dẫn thật của ${probe} (${e.code || e.message})` }
  }
}

/**
 * Kiểm một lần ghi: `path` tuyệt đối hoặc tương đối gốc dự án. Quyết theo đường dẫn thật.
 * @returns {{allow: boolean, rel: string|null, real: string|null, why: string, owners: string[]}}
 */
export function checkRoleWrite(path, role, root, pathMap = null) {
  const lexical = lexicalRelative(path, root)
  if ("error" in lexical) return { allow: false, rel: null, real: null, why: lexical.error, owners: [] }
  const rel = lexical.rel
  if (!rel) return { allow: false, rel, real: null, why: "file nằm ngoài dự án", owners: [] }
  const r = realProjectPath(rel, root)
  if ("error" in r) return { allow: false, rel, real: null, why: r.error, owners: [] }
  if (!r.rel) return { allow: false, rel, real: null, why: "đường dẫn thật (qua symlink / junction) nằm ngoài dự án", owners: [] }
  const base = realpathSync.native(root)
  const cache = new Map()
  const d = decideWrite(r.rel, role, base, cache, undefined, pathMap)
  const via = r.rel === rel ? "" : ` (đường dẫn thật \`${r.rel}\`)`
  return { allow: d.allow, rel, real: r.rel, why: `${d.why}${via}`, owners: d.allow ? [] : ownersFor(r.rel, d, base, cache, pathMap) }
}

/** Thông điệp chặn: file, vai, lý do, vùng được ghi, cách làm đúng. */
export function denyMessage(path, role, r, pathMap = null) {
  const owner = r.owners.length
    ? `ghi góp ý cho vai sở hữu (${r.owners.join(", ")}) — vd. vào file bước của mình hoặc memory/open-questions.md`
    : "không vai nào được ghi file này — dừng, hỏi người"
  return [
    `[role-write-guard] CHẶN ghi ${r.rel ?? path} — vai ${role.id}: ${r.why}.`,
    `Vùng ghi của ${role.id}: ${zoneSummary(role, 10, pathMap)}.`,
    `Cách làm đúng: không sửa artifact của vai khác; ${owner}.`,
  ].join("\n")
}
