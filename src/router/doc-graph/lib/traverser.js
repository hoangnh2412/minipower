/**
 * Doc-Graph — Traverser (Graph Algorithms).
 *
 * BFS/DFS, impact, chain, path, coverage, orphans, stats.
 * Workflow + governance queries.
 * Logic thuần SQL + BFS, không LLM.
 */

import { open, close } from "./store.js"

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
    return result
  })
}

/**
 * Orphan artifacts (no edges in or out).
 * @param {string} root
 * @returns {object[]}
 */
export function orphans(root) {
  return withDb(root, db => {
    return db.prepare(
      `SELECT * FROM artifact a
       WHERE NOT EXISTS (SELECT 1 FROM link WHERE from_id = a.id)
         AND NOT EXISTS (SELECT 1 FROM link WHERE to_id = a.id)`,
    ).all()
  })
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
    return { nodes, edges, files, modules, byType, byProvenance, byRel, workflows }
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
 * @returns {object|object[]}
 */
export function workflowStatus(root, id) {
  return withDb(root, db => {
    if (id) {
      const w = db.prepare("SELECT * FROM workflow WHERE id = ?").get(id)
      if (!w) return null
      w.steps = db.prepare("SELECT * FROM workflow_step WHERE workflow_id = ? ORDER BY seq").all(id)
      w.impacts = db.prepare("SELECT * FROM workflow_impact WHERE workflow_id = ?").all(id)
      return w
    }
    return db.prepare("SELECT * FROM workflow ORDER BY updated_at DESC").all()
  })
}

/**
 * Workflows for a module.
 * @param {string} root
 * @param {string} module
 * @param {string} [status]
 * @returns {object[]}
 */
export function workflowsByModule(root, module, status) {
  return withDb(root, db => {
    let q = "SELECT * FROM workflow WHERE module = ?"
    const params = [module]
    if (status) { q += " AND status = ?"; params.push(status) }
    return db.prepare(q + " ORDER BY updated_at DESC").all(...params)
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
 * @returns {object[]}
 */
export function governanceList(root) {
  return withDb(root, db => {
    return db.prepare("SELECT * FROM artifact WHERE type = 'governance' ORDER BY id").all()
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
