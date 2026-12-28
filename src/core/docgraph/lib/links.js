/**
 * Docgraph — Rà sổ link khách (`assets/links/`).
 *
 * 8 tiêu chí máy "Rà sổ link" (liệt kê ở convention.md § Lệnh). Chỉ cảnh báo, không chặn.
 *
 * Chỉ đọc file trong dự án: KHÔNG mở URL, không gọi mạng — phần lớn link khách cần
 * đăng nhập, và link nội bộ của khách không được đẩy ra ngoài. Mở link thật, so với
 * snapshot, cập nhật `last_checked` là việc của người + agent của vai `added_by`.
 *
 * Đọc thẳng file theo đúng luật index (`parseIndexedFile`) thay vì DB → kết quả không
 * phụ thuộc lần `docgraph:index` trước, chạy được trên CI không cần bước index.
 */

import { existsSync, readFileSync } from "node:fs"
import { dirname, join, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"

import { isLinkId } from "./parser.js"
import { listIndexedFiles, parseIndexedFile } from "./indexer.js"

const HERE = dirname(fileURLToPath(import.meta.url))

/**
 * Số ngày tối đa giữa hai lần kiểm một link `active` (tiêu chí 1), dùng khi
 * `rules.json` chưa khai `link_review_days`.
 * Báo cáo luôn in N đang dùng và nguồn của nó — không áp mặc định lặng lẽ.
 */
export const DEFAULT_LINK_REVIEW_DAYS = 30

/** `src/core/hooks/lib/rules.json` — SSOT rules-as-data; ở đây chỉ đọc khoá `link_review_days`. */
export const RULES_PATH = join(HERE, "..", "..", "hooks", "lib", "rules.json")

const LINKS_DIR = "assets/links/"

/** Tiêu chí 8: trường bắt buộc. `id` thêm vào vì file thiếu id thì không định danh được link. */
const REQUIRED_FIELDS = ["id", "url", "owner_external", "added_by", "last_checked"]

/**
 * Nguồn tĩnh — file khách gửi, research, khảo sát (#44 quyết định F9). Không có link online để
 * mở lại nên `last_checked` không hết hạn ⇒ **miễn tiêu chí 1**. Các tiêu chí khác vẫn áp.
 */
const STATIC_PROVIDERS = new Set(["file", "research", "survey"])

/** Nhóm cho cảnh báo không gắn được vào link nào (artifact trỏ LNK không tồn tại). */
export const NO_ROLE = "(chưa rõ vai)"

/** Mã cảnh báo theo số tiêu chí (1–8). */
export const LINK_CODES = {
  1: "link-stale",
  2: "link-orphan",
  3: "link-used-by-missing",
  4: "derived-from-missing",
  5: "approved-no-snapshot",
  6: "link-duplicate-url",
  7: "link-revoked-in-use",
  8: "link-missing-field",
}

const DAY_MS = 86_400_000

/**
 * @typedef {{ criterion: number, code: string, link: string|null, artifact?: string,
 *             added_by: string|null, message: string, file: string }} LinkFinding
 */

/**
 * Đọc N (tiêu chí 1) từ `rules.json → link_review_days`.
 * @param {string} [rulesPath]
 * @returns {{ days: number, source: string }}
 */
export function loadReviewDays(rulesPath = RULES_PATH) {
  if (!existsSync(rulesPath)) {
    return { days: DEFAULT_LINK_REVIEW_DAYS, source: `mặc định — không thấy ${rulesPath}` }
  }
  const rules = JSON.parse(readFileSync(rulesPath, "utf8"))
  if (!Object.hasOwn(rules, "link_review_days")) {
    return { days: DEFAULT_LINK_REVIEW_DAYS, source: "mặc định — rules.json chưa có link_review_days" }
  }
  const n = rules.link_review_days
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`rules.json → link_review_days phải là số nguyên dương, đang là ${JSON.stringify(n)}`)
  }
  return { days: n, source: "rules.json → link_review_days" }
}

/**
 * Chạy 8 tiêu chí rà sổ link.
 * @param {string} root - gốc dự án
 * @param {{ today?: string, reviewDays?: number, rulesPath?: string }} [opts]
 *   today: `YYYY-MM-DD` (mặc định hôm nay theo giờ máy) · reviewDays: ghi đè N (test)
 * @returns {{ findings: LinkFinding[], groups: {added_by: string, findings: LinkFinding[]}[],
 *             stats: { links: number, findings: number, reviewDays: number, reviewDaysSource: string, errors: string[] } }}
 */
export function checkLinks(root, opts = {}) {
  const review = opts.reviewDays != null
    ? { days: opts.reviewDays, source: "tham số reviewDays" }
    : loadReviewDays(opts.rulesPath)
  const todayStr = opts.today ?? localToday()
  const today = dayNumber(todayStr)
  if (Number.isNaN(today)) throw new Error(`today '${todayStr}' không phải ngày YYYY-MM-DD`)

  const g = scanProject(root)
  /** @type {LinkFinding[]} */
  const findings = []
  const push = (criterion, rec, message, extra = {}) => findings.push({
    criterion,
    code: LINK_CODES[criterion],
    link: rec?.fm.id != null ? String(rec.fm.id) : null,
    added_by: rec?.fm.added_by ?? null,
    message,
    file: rec?.file,
    ...extra,
  })

  const byId = new Map()
  for (const rec of g.links) if (!isBlank(rec.fm.id)) byId.set(String(rec.fm.id), rec)

  // ── Tiêu chí theo từng link: 8 · 1 · 2 · 3 · 7 ──
  for (const rec of g.links) {
    const fm = rec.fm
    const used = toList(fm.used_by)

    const missing = REQUIRED_FIELDS.filter(f => isBlank(fm[f]))
    if (missing.length) push(8, rec, `thiếu trường bắt buộc: ${missing.join(", ")}`)

    const staticSource = STATIC_PROVIDERS.has(String(fm.provider ?? "").trim())

    if (fm.status === "active" && !isBlank(fm.last_checked) && !staticSource) {
      const checked = dayNumber(String(fm.last_checked))
      if (Number.isNaN(checked)) {
        push(1, rec, `last_checked '${fm.last_checked}' không phải ngày YYYY-MM-DD`)
      } else if (today - checked > review.days) {
        push(1, rec, `kiểm lần cuối ${fm.last_checked} — ${today - checked} ngày trước (quá ${review.days} ngày)`)
      }
    }

    if (fm.status === "active" && used.length === 0) {
      push(2, rec, "đang active nhưng used_by rỗng — link mồ côi")
    }

    const unknown = used.filter(id => !g.known.has(id))
    if (unknown.length) push(3, rec, `used_by trỏ ID không có trong docgraph: ${unknown.join(", ")}`)

    if (fm.access === "none" || fm.status === "revoked") {
      const inUse = used.filter(id => g.known.has(id) && g.status.get(id) !== "deprecated")
      if (inUse.length) {
        const why = fm.status === "revoked" ? "status: revoked" : "access: none"
        push(7, rec, `${why} nhưng còn artifact dùng chưa deprecated: ${inUse.join(", ")}`)
      }
    }
  }

  // ── Tiêu chí 6: trùng url — một cảnh báo / nhóm, gán cho link thêm sau cùng ──
  const byUrl = new Map()
  for (const rec of g.links) {
    if (isBlank(rec.fm.url)) continue
    const url = String(rec.fm.url).trim()
    if (!byUrl.has(url)) byUrl.set(url, [])
    byUrl.get(url).push(rec)
  }
  for (const group of byUrl.values()) {
    if (group.length < 2) continue
    group.sort((a, b) => cmp(String(a.fm.added_at ?? ""), String(b.fm.added_at ?? "")) || cmp(a.file, b.file))
    const latest = group[group.length - 1]
    const others = group.slice(0, -1).map(r => `${r.fm.id ?? "?"} (${r.file})`)
    push(6, latest, `trùng url với ${others.join(", ")}`)
  }

  // ── Tiêu chí 4 · 5: theo cạnh derived_from (artifact → link) ──
  for (const d of g.derived) {
    const rec = byId.get(d.to)
    if (!rec) {
      push(4, null, `${d.from} khai derived_from ${d.to} — không có link này trong ${LINKS_DIR}`,
        { link: d.to, artifact: d.from, file: d.file })
    } else if (g.status.get(d.from) === "approved" && isBlank(rec.fm.snapshot)) {
      push(5, rec, `${d.from} đã approved, lấy nội dung từ link này nhưng link chưa có snapshot`,
        { artifact: d.from })
    }
  }

  findings.sort((a, b) => a.criterion - b.criterion || cmp(a.link ?? "", b.link ?? "") || cmp(a.artifact ?? "", b.artifact ?? ""))

  return {
    findings,
    groups: groupByAddedBy(findings),
    stats: {
      links: g.links.length,
      findings: findings.length,
      reviewDays: review.days,
      reviewDaysSource: review.source,
      errors: g.errors,
    },
  }
}

/**
 * Format báo cáo cho terminal / CI log — nhóm theo vai `added_by`.
 * @param {ReturnType<typeof checkLinks>} result
 * @returns {string}
 */
export function formatLinksReport(result) {
  const { groups, stats } = result
  const n = `hạn kiểm ${stats.reviewDays} ngày (${stats.reviewDaysSource})`
  const out = []
  if (!stats.findings) {
    out.push(`[docgraph:links] OK — ${stats.links} link, không cảnh báo · ${n}.`)
  } else {
    out.push(`[docgraph:links] ${stats.links} link · ${stats.findings} cảnh báo · ${n} — chỉ cảnh báo, không chặn.`)
    for (const g of groups) {
      out.push(`${g.added_by} (${g.findings.length}):`)
      for (const f of g.findings) {
        out.push(`  ⚠ [${f.code}] ${f.link ? `${f.link} — ` : ""}${f.message}`)
        if (f.file) out.push(`      ${f.file}`)
      }
    }
  }
  if (stats.errors.length) {
    out.push(`Không đọc được ${stats.errors.length} file:`, ...stats.errors.map(e => `  ${e}`))
  }
  return out.join("\n")
}

// ── Internal ─────────────────────────────────────────────────────────────────

/**
 * Dựng graph trong bộ nhớ từ đúng các file docgraph index.
 */
function scanProject(root) {
  const known = new Set()      // ID artifact + workflow có trong graph
  const status = new Map()     // ID artifact → status
  const derived = []           // cạnh derived_from {from, to, file}
  const seenDerived = new Set()
  const links = []             // bản ghi link {fm, file}
  const errors = []

  for (const abs of listIndexedFiles(root)) {
    const rel = relative(root, abs).split(sep).join("/")
    let parsed
    try {
      parsed = parseIndexedFile(abs, rel)
    } catch (e) {
      errors.push(`${rel}: ${e.message}`)
      continue
    }
    if (parsed.kind === "doc-index") continue
    if (parsed.kind === "workflow") {
      if (parsed.result.workflow.id) known.add(String(parsed.result.workflow.id))
      continue
    }

    const r = parsed.result
    for (const a of r.artifacts) {
      known.add(String(a.id))
      status.set(String(a.id), a.status)
    }
    for (const l of r.links) {
      if (l.rel !== "derived_from") continue
      const key = `${l.from_id}\u0000${l.to_id}`
      if (seenDerived.has(key)) continue
      seenDerived.add(key)
      derived.push({ from: String(l.from_id), to: String(l.to_id), file: rel })
    }
    // Bản ghi link: file trong assets/links/ có `kind: link` hoặc id dạng LNK-NNN (README… bỏ qua)
    const fm = r.frontmatter
    if (rel.startsWith(LINKS_DIR) && fm && (fm.kind === "link" || isLinkId(fm.id))) {
      links.push({ fm, file: rel })
    }
  }

  return { known, status, derived, links, errors }
}

function groupByAddedBy(findings) {
  const map = new Map()
  for (const f of findings) {
    const k = isBlank(f.added_by) ? NO_ROLE : String(f.added_by)
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(f)
  }
  return [...map.keys()]
    .sort((a, b) => (a === NO_ROLE) - (b === NO_ROLE) || cmp(a, b))
    .map(k => ({ added_by: k, findings: map.get(k) }))
}

function toList(v) {
  if (Array.isArray(v)) return v.map(String).filter(s => s.trim())
  return isBlank(v) ? [] : [String(v)]
}

function isBlank(v) {
  return v == null || String(v).trim() === ""
}

function cmp(a, b) {
  return a < b ? -1 : a > b ? 1 : 0
}

/** `YYYY-MM-DD` → số ngày (UTC). Sai khuôn → NaN. */
function dayNumber(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return NaN
  const t = Date.parse(`${s}T00:00:00Z`)
  return Number.isNaN(t) ? NaN : Math.round(t / DAY_MS)
}

function localToday() {
  const d = new Date()
  const p = n => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
