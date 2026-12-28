/**
 * Docgraph — Traverser (Graph Algorithms).
 *
 * BFS/DFS, impact, chain, path, coverage, orphans, stats.
 * Workflow + governance queries.
 * Logic thuần SQL + BFS, không LLM.
 */

import { readFileSync } from "node:fs"
import { join } from "node:path"
import { open, close, getMeta, META_INDEX_SKIPPED } from "./store.js"

/**
 * Mở DB, chạy query fn, đóng DB.
 * @template T
 * @param {string} root
 * @param {(db:object) => T} fn
 * @returns {T}
 */
function withDb(root, fn) {
  const db = open(root)
  try { return fn(db) } finally { close(db) }
}

// ── Độ tươi của index (WRK-004 QĐ-10) ────────────────────────────────────────

/** Quá ngần này ngày thì số liệu bị coi là cũ. Hằng số, không đưa vào cấu hình. */
const STALE_AFTER_DAYS = 3

/**
 * Index gần nhất lúc nào, cũ bao nhiêu ngày, file nào trượt, có đáng cảnh báo không.
 * Mọi đường đọc số liệu đều trả kèm — người/agent không phải tự đi kiểm đĩa mới biết dữ liệu cũ
 * hay thiếu phần nào.
 * @param {object} db
 * @returns {{ indexed_at: string|null, age_days: number|null,
 *             skipped: {file:string, error:string}[], warning: string|null }}
 */
function indexFreshness(db) {
  const row = db.prepare(
    "SELECT MAX(indexed_at) AS at, julianday('now') - julianday(MAX(indexed_at)) AS age FROM file",
  ).get()

  // Cố ý KHÔNG bọc try/catch: JSON này do chính indexer ghi. Hỏng thì phải nổ ra cho thấy,
  // nuốt lỗi ở đây là tái lập đúng cái bệnh mà WRK-004 đang chữa.
  const raw = getMeta(db, META_INDEX_SKIPPED)
  /** @type {{file:string, error:string}[]} */
  const skipped = raw ? JSON.parse(raw) : []

  if (!row?.at) {
    return {
      indexed_at: null,
      age_days: null,
      skipped,
      warning: "⚠ docgraph: chưa index lần nào — số liệu rỗng không có nghĩa là dự án không có tài liệu. Chạy `docgraph:index`.",
    }
  }

  const ageDays = Math.round(row.age * 10) / 10
  const parts = []
  if (ageDays > STALE_AFTER_DAYS) {
    parts.push(`index gần nhất ${row.at} UTC, đã ${ageDays} ngày — số liệu có thể cũ`)
  }
  if (skipped.length) {
    parts.push(`${skipped.length} file không index được — số liệu thiếu phần của chúng (xem \`skipped\`)`)
  }

  return {
    indexed_at: row.at,
    age_days: ageDays,
    skipped,
    warning: parts.length
      ? `⚠ docgraph: ${parts.join("; ")}. Sửa rồi chạy lại \`docgraph:index\`.`
      : null,
  }
}

/**
 * Khuôn `{ _index, items }` (WRK-005 QĐ-C4) — **một** khuôn cho mọi đường đọc trả danh sách:
 * `_index` = `indexFreshness(db)`, `items` = dữ liệu. Trả thẳng hàng DB thì người đọc thấy
 * "13 workflow" và tin là đủ, trong khi 2 file trượt index nên vô hình.
 * `items` **luôn** là mảng, kể cả nhánh tra theo `id` (0 hoặc 1 phần tử) — consumer không phải
 * phân nhánh kiểu. `coverage()` bọc cùng kiểu nhưng khoá cấp 1 là kiểu artifact nên không có
 * `items`; `stats()` cố ý phẳng, lý do ghi ở chỗ gọi.
 * @param {object} db
 * @param {object[]} items
 * @returns {{ _index: ReturnType<typeof indexFreshness>, items: object[] }}
 */
function listed(db, items) {
  return { _index: indexFreshness(db), items }
}

// ── Artifact queries ─────────────────────────────────────────────────────────

/**
 * Forward BFS: id → downstream artifacts.
 * @param {string} root
 * @param {string} id - artifact ID
 * @param {number} [depth=5]
 * @returns {{ nodes: object[], edges: object[], path: string }}
 */
export function chain(root, id, depth = 5) {
  return withDb(root, db => bfs(db, id, "forward", depth))
}

/**
 * Reverse BFS: ai trỏ vào id? (đổi artifact → ảnh hưởng gì?)
 * @param {string} root
 * @param {string} id
 * @param {number} [depth=5]
 * @returns {{ nodes: object[], edges: object[], path: string }}
 */
export function impact(root, id, depth = 5) {
  return withDb(root, db => bfs(db, id, "reverse", depth))
}

/**
 * Direct neighbors (in + out edges).
 * @param {string} root
 * @param {string} id
 * @param {string} [rel] - filter by rel type
 * @returns {{ incoming: object[], outgoing: object[] }}
 */
export function neighbors(root, id, rel) {
  return withDb(root, db => {
    let outQ = "SELECT l.*, a.type as target_type, a.title as target_title FROM link l JOIN artifact a ON a.id = l.to_id WHERE l.from_id = ?"
    let inQ = "SELECT l.*, a.type as source_type, a.title as source_title FROM link l JOIN artifact a ON a.id = l.from_id WHERE l.to_id = ?"
    const params = [id]
    if (rel) {
      outQ += " AND l.rel = ?"
      inQ += " AND l.rel = ?"
      params.push(rel)
    }
    return {
      outgoing: db.prepare(outQ).all(...params),
      incoming: db.prepare(inQ).all(...params),
    }
  })
}

/**
 * Shortest path BFS.
 * @param {string} root
 * @param {string} fromId
 * @param {string} toId
 * @param {number} [maxHops=10]
 * @returns {{ found: boolean, path: string[], edges: object[], confidence: number }|{found:false}}
 */
export function path(root, fromId, toId, maxHops = 10) {
  return withDb(root, db => {
    // BFS undirected (follow both directions)
    const visited = new Set([fromId])
    /** @type {Map<string, {parent:string, edge:object}>} */
    const parent = new Map()
    let queue = [fromId]

    for (let d = 0; d < maxHops && queue.length; d++) {
      const next = []
      for (const node of queue) {
        const outEdges = db.prepare("SELECT * FROM link WHERE from_id = ?").all(node)
        const inEdges = db.prepare("SELECT * FROM link WHERE to_id = ?").all(node)
        for (const e of outEdges) {
          if (!visited.has(e.to_id)) {
            visited.add(e.to_id)
            parent.set(e.to_id, { parent: node, edge: e })
            if (e.to_id === toId) return buildPath(parent, fromId, toId)
            next.push(e.to_id)
          }
        }
        for (const e of inEdges) {
          if (!visited.has(e.from_id)) {
            visited.add(e.from_id)
            parent.set(e.from_id, { parent: node, edge: e })
            if (e.from_id === toId) return buildPath(parent, fromId, toId)
            next.push(e.from_id)
          }
        }
      }
      queue = next
    }
    return { found: false, path: [], edges: [], confidence: 0 }
  })
}

function buildPath(parentMap, from, to) {
  const p = [to]
  const edges = []
  let cur = to
  while (cur !== from) {
    const info = parentMap.get(cur)
    if (!info) break
    edges.unshift(info.edge)
    p.unshift(info.parent)
    cur = info.parent
  }
  const confidence = edges.reduce((acc, e) => acc * (e.confidence ?? 1.0), 1.0)
  return { found: true, path: p, edges, confidence }
}

/**
 * Coverage per module.
 * @param {string} root
 * @param {string} [module]
 * @returns {Record<string, {total:number, draft:number, approved:number, linked:number, orphan:number}>}
 */
export function coverage(root, module) {
  return withDb(root, db => {
    let q = "SELECT type, status, id FROM artifact"
    const params = []
    if (module) { q += " WHERE module = ?"; params.push(module) }
    const rows = db.prepare(q).all(...params)

    const result = {}
    for (const r of rows) {
      if (!result[r.type]) result[r.type] = { total: 0, draft: 0, approved: 0, linked: 0, orphan: 0 }
      const bucket = result[r.type]
      bucket.total++
      if (r.status === "draft") bucket.draft++
      if (r.status === "approved") bucket.approved++
      // Check if linked
      const hasLink = db.prepare(
        "SELECT 1 FROM link WHERE from_id = ? OR to_id = ? LIMIT 1",
      ).get(r.id, r.id)
      if (hasLink) bucket.linked++
      else bucket.orphan++
    }
    // Gói trong một khoá `_index` thay vì ba trường phẳng: khoá cấp 1 của coverage là kiểu artifact
    // (`fr`, `uc`, `ac`…) và mọi giá trị là bucket đếm. Gom metadata vào đúng một khoá có tiền tố
    // `_` để consumer duyệt Object.entries() chỉ phải bỏ qua một tên đã biết.
    result._index = indexFreshness(db)
    return result
  })
}

/**
 * Orphan artifacts (no edges in or out).
 * @param {string} root
 * @returns {{ _index: object, items: object[] }} xem `listed()`
 */
export function orphans(root) {
  return withDb(root, db => listed(db, db.prepare(
    `SELECT * FROM artifact a
     WHERE NOT EXISTS (SELECT 1 FROM link WHERE from_id = a.id)
       AND NOT EXISTS (SELECT 1 FROM link WHERE to_id = a.id)`,
  ).all()))
}

/**
 * Graph stats.
 * @param {string} root
 * @returns {object}
 */
export function stats(root) {
  return withDb(root, db => {
    const nodes = db.prepare("SELECT COUNT(*) as n FROM artifact").get().n
    const edges = db.prepare("SELECT COUNT(*) as n FROM link").get().n
    const files = db.prepare("SELECT COUNT(*) as n FROM file").get().n
    const modules = db.prepare("SELECT DISTINCT module FROM artifact WHERE module IS NOT NULL").all().map(r => r.module)
    const byType = {}
    for (const r of db.prepare("SELECT type, COUNT(*) as n FROM artifact GROUP BY type").all()) {
      byType[r.type] = r.n
    }
    const byProvenance = {}
    for (const r of db.prepare("SELECT provenance, COUNT(*) as n FROM link GROUP BY provenance").all()) {
      byProvenance[r.provenance] = r.n
    }
    const byRel = {}
    for (const r of db.prepare("SELECT rel, COUNT(*) as n FROM link GROUP BY rel").all()) {
      byRel[r.rel] = r.n
    }
    const workflows = db.prepare("SELECT COUNT(*) as n FROM workflow").get().n
    // Phẳng, không gói trong object con: `printHuman` in object con thành một dòng JSON,
    // cảnh báo sẽ chìm nghỉm. Khoá cấp 1 của stats là metadata nên không sợ đụng tên.
    const { indexed_at, age_days, skipped, warning } = indexFreshness(db)
    return {
      nodes, edges, files, modules, byType, byProvenance, byRel, workflows,
      indexed_at, age_days, skipped, warning,
    }
  })
}

/**
 * Search artifacts by query (LIKE on id + title).
 * @param {string} root
 * @param {string} query
 * @param {string} [type]
 * @param {string} [module]
 * @returns {object[]}
 */
export function search(root, query, type, module) {
  return withDb(root, db => {
    let q = "SELECT * FROM artifact WHERE (id LIKE ? OR title LIKE ?)"
    const like = `%${query}%`
    const params = [like, like]
    if (type) { q += " AND type = ?"; params.push(type) }
    if (module) { q += " AND module = ?"; params.push(module) }
    q += " ORDER BY id LIMIT 50"
    return db.prepare(q).all(...params)
  })
}

// ── Workflow queries ─────────────────────────────────────────────────────────

/**
 * Get workflow status + steps.
 * @param {string} root
 * @param {string} [id] - specific workflow, or all if omitted
 * @returns {{ _index: object, items: object[] }} xem `listed()`; tra theo `id` ⇒ `items` 0 hoặc 1 phần tử
 */
export function workflowStatus(root, id) {
  return withDb(root, db => {
    if (id) {
      const w = db.prepare("SELECT * FROM workflow WHERE id = ?").get(id)
      if (!w) return listed(db, [])
      w.steps = db.prepare("SELECT * FROM workflow_step WHERE workflow_id = ? ORDER BY seq").all(id)
      w.impacts = db.prepare("SELECT * FROM workflow_impact WHERE workflow_id = ?").all(id)
      return listed(db, [w])
    }
    return listed(db, db.prepare("SELECT * FROM workflow ORDER BY updated_at DESC").all())
  })
}

/**
 * Workflows for a module.
 * @param {string} root
 * @param {string} module
 * @param {string} [status]
 * @returns {{ _index: object, items: object[] }} xem `listed()`
 */
export function workflowsByModule(root, module, status) {
  return withDb(root, db => {
    let q = "SELECT * FROM workflow WHERE module = ?"
    const params = [module]
    if (status) { q += " AND status = ?"; params.push(status) }
    return listed(db, db.prepare(q + " ORDER BY updated_at DESC").all(...params))
  })
}

/**
 * Which artifact was touched by which workflow?
 * @param {string} root
 * @param {string} artifactId
 * @returns {object[]}
 */
export function artifactWorkflows(root, artifactId) {
  return withDb(root, db => {
    return db.prepare(
      `SELECT w.*, wi.action FROM workflow_impact wi
       JOIN workflow w ON w.id = wi.workflow_id
       WHERE wi.artifact_id = ?
       ORDER BY w.updated_at DESC`,
    ).all(artifactId)
  })
}

// ── Governance queries ───────────────────────────────────────────────────────

/**
 * List governance docs.
 * @param {string} root
 * @returns {{ _index: object, items: object[] }} xem `listed()`
 */
export function governanceList(root) {
  return withDb(root, db => listed(
    db,
    db.prepare("SELECT * FROM artifact WHERE type = 'governance' ORDER BY id").all(),
  ))
}

// ── Doc index queries ────────────────────────────────────────────────────────

/**
 * Đầu mục tài liệu dùng chung (từ `_index.md`).
 * @param {string} root
 * @param {string} [doc] - thư mục tài liệu: `docs/_shared/guide/user-guide` hoặc `guide/user-guide`.
 *   Bỏ trống → liệt kê mọi tài liệu kèm số mục.
 * @returns {object|object[]|null}
 */
export function docIndex(root, doc) {
  return withDb(root, db => {
    if (doc) {
      const key = doc.replace(/\\/g, "/").replace(/\/+$/, "")
      const d = db.prepare("SELECT * FROM doc_index WHERE doc = ? OR doc = ?")
        .get(key, `docs/_shared/${key}`)
      if (!d) return null
      d.sections = db.prepare("SELECT * FROM doc_section WHERE doc = ? ORDER BY seq").all(d.doc)
      return d
    }
    return db.prepare(
      `SELECT d.*, COUNT(s.file) AS section_count FROM doc_index d
       LEFT JOIN doc_section s ON s.doc = d.doc
       GROUP BY d.doc ORDER BY d.doc`,
    ).all()
  })
}

// ── Internal BFS ─────────────────────────────────────────────────────────────

function bfs(db, startId, direction, maxDepth) {
  const nodesMap = new Map()
  const edges = []
  const start = db.prepare("SELECT * FROM artifact WHERE id = ?").get(startId)
  if (start) nodesMap.set(startId, start)

  let queue = [startId]
  const visited = new Set([startId])

  for (let d = 0; d < maxDepth && queue.length; d++) {
    const next = []
    for (const node of queue) {
      const q = direction === "forward"
        ? "SELECT * FROM link WHERE from_id = ?"
        : "SELECT * FROM link WHERE to_id = ?"
      const links = db.prepare(q).all(node)
      for (const link of links) {
        edges.push(link)
        const neighbor = direction === "forward" ? link.to_id : link.from_id
        if (!visited.has(neighbor)) {
          visited.add(neighbor)
          const a = db.prepare("SELECT * FROM artifact WHERE id = ?").get(neighbor)
          if (a) nodesMap.set(neighbor, a)
          next.push(neighbor)
        }
      }
    }
    queue = next
  }

  // Build path string
  const pathParts = [...nodesMap.keys()]
  const pathStr = pathParts.join(" → ")

  return { nodes: [...nodesMap.values()], edges, path: pathStr }
}

// ── Impact context (for LLM analysis) ───────────────────────────────────────

/**
 * Collect context for LLM-based impact analysis.
 * Deterministic — graph queries only, no LLM.
 *
 * @param {string} root
 * @param {{ type: "new"|"change", description: string, artifacts?: string[], newArtifacts?: string[] }} opts
 * @returns {object} structured context package for LLM
 */
export function impactContext(root, opts) {
  return withDb(root, db => {
    const result = {
      type: opts.type,
      description: opts.description,
      changingArtifacts: [],
      directImpact: [],
      crossModuleEdges: [],
      impactHistory: [],
      modulesSummary: {},
      relatedContent: [],
    }

    if (opts.type === "change" && opts.artifacts) {
      // Collect changing artifacts
      for (const id of opts.artifacts) {
        const a = db.prepare("SELECT * FROM artifact WHERE id = ?").get(id)
        if (a) result.changingArtifacts.push(a)
      }

      // Direct impact: neighbors + chain (depth 2)
      for (const id of opts.artifacts) {
        // outgoing
        const out = db.prepare("SELECT l.*, a.type as target_type, a.title as target_title, a.module as target_module FROM link l JOIN artifact a ON a.id = l.to_id WHERE l.from_id = ?").all(id)
        // incoming
        const inc = db.prepare("SELECT l.*, a.type as source_type, a.title as source_title, a.module as source_module FROM link l JOIN artifact a ON a.id = l.from_id WHERE l.to_id = ?").all(id)
        result.directImpact.push(...out, ...inc)
      }

      // Cross-module edges (cascades, impacted_by)
      result.crossModuleEdges = db.prepare(
        "SELECT * FROM link WHERE rel IN ('cascades', 'impacted_by') AND (from_id IN (" + opts.artifacts.map(() => "?").join(",") + ") OR to_id IN (" + opts.artifacts.map(() => "?").join(",") + "))"
      ).all(...opts.artifacts, ...opts.artifacts)

      // Impact history: all cascades/impacted_by in the same modules
      const modules = [...new Set(result.changingArtifacts.map(a => a.module).filter(Boolean))]
      if (modules.length) {
        result.impactHistory = db.prepare(
          "SELECT l.* FROM link l JOIN artifact a ON a.id = l.from_id WHERE l.rel IN ('cascades', 'impacted_by') AND a.module IN (" + modules.map(() => "?").join(",") + ")"
        ).all(...modules)
      }
    }

    if (opts.type === "new") {
      // For new features: collect all modules coverage + cross-module edges
      for (const r of db.prepare("SELECT DISTINCT module FROM artifact WHERE module IS NOT NULL").all()) {
        const mod = r.module
        const types = {}
        for (const t of db.prepare("SELECT type, COUNT(*) as n FROM artifact WHERE module = ? GROUP BY type").all(mod)) {
          types[t.type] = t.n
        }
        result.modulesSummary[mod] = types
      }

      // All cross-module edges
      result.crossModuleEdges = db.prepare(
        "SELECT * FROM link WHERE rel IN ('cascades', 'impacted_by', 'depends')"
      ).all()

      // New artifacts if provided
      if (opts.newArtifacts) {
        for (const id of opts.newArtifacts) {
          const a = db.prepare("SELECT * FROM artifact WHERE id = ?").get(id)
          if (a) result.changingArtifacts.push(a)
        }
      }
    }

    // Related content: read file bodies for changing artifacts (first 50 lines after frontmatter)
    const seen = new Set()
    for (const a of result.changingArtifacts) {
      if (!a.file_path || seen.has(a.file_path)) continue
      seen.add(a.file_path)
      try {
        const absPath = join(root, a.file_path)
        const text = readFileSync(absPath, "utf8")
        const lines = text.split(/\r?\n/)
        // Skip frontmatter
        let start = 0
        if (lines[0] && lines[0].trim() === "---") {
          for (let i = 1; i < lines.length; i++) {
            if (lines[i].trim() === "---") { start = i + 1; break }
          }
        }
        const snippet = lines.slice(start, start + 50).join("\n").trim()
        if (snippet) {
          result.relatedContent.push({ id: a.id, file: a.file_path, content: snippet })
        }
      } catch { /* cố ý im lặng: file trên disk có thể đã xoá/di chuyển sau index — bỏ qua snippet */ }
    }

    return result
  })
}
