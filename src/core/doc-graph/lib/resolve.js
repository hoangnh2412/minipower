/**
 * Doc-Graph — Project root resolution (multi-project MCP server).
 *
 * resolveRoot(projectPath) tìm project root từ một path bất kỳ (file hoặc thư mục
 * trong dự án), walk up tới marker: `memory/doc-graph.db` (đã index) ưu tiên hơn
 * `docs/` (chưa index lần đầu nhưng đã theo convention). Không có projectPath →
 * fallback env (giữ tương thích server per-project cũ).
 */

import { existsSync, statSync } from "node:fs"
import { dirname, resolve as resolvePath } from "node:path"

const MAX_WALK_UP = 20

function hasDbMarker(dir) {
  return existsSync(join2(dir, "memory", "doc-graph.db"))
}

function join2(...parts) {
  return parts.reduce((a, b) => a.replace(/[\\/]+$/, "") + "/" + b)
}

/**
 * Walk up từ `startDir`, trả thư mục gần nhất có `memory/doc-graph.db`, hoặc nếu
 * không có thì thư mục gần nhất có `docs/`. `null` nếu không tìm thấy trong
 * MAX_WALK_UP cấp.
 * @param {string} startDir
 * @returns {string|null}
 */
function walkUp(startDir) {
  let dir = startDir
  let dirWithDocsOnly = null
  for (let i = 0; i < MAX_WALK_UP; i++) {
    if (hasDbMarker(dir)) return dir
    if (!dirWithDocsOnly && existsSync(join2(dir, "docs"))) dirWithDocsOnly = dir
    const parent = dirname(dir)
    if (parent === dir) break // đã tới root filesystem
    dir = parent
  }
  return dirWithDocsOnly
}

/**
 * Resolve project root cho một tool call.
 * @param {string} [projectPath] - path tuyệt đối tới file/thư mục trong dự án
 * @returns {string} project root
 * @throws khi không resolve được
 */
export function resolveRoot(projectPath) {
  if (projectPath) {
    const abs = resolvePath(projectPath)
    const startDir = existsSync(abs) && statSync(abs).isFile() ? dirname(abs) : abs
    const found = walkUp(startDir)
    if (found) return found
    throw new Error(
      `Không tìm thấy dự án doc-graph tại hoặc phía trên ${projectPath}. `
      + "Cần có memory/doc-graph.db (đã index) hoặc thư mục docs/.",
    )
  }
  if (process.env.DOC_GRAPH_ROOT) return process.env.DOC_GRAPH_ROOT
  if (process.env.MP_PROJECT_ROOT) return process.env.MP_PROJECT_ROOT
  throw new Error("Không có projectPath và không có DOC_GRAPH_ROOT / MP_PROJECT_ROOT.")
}
