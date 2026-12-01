#!/usr/bin/env node
/**
 * docgraph:index — index lại toàn bộ docgraph (rebuild). Không incremental / single-file: ghi từng
 * file làm mất cạnh liên file (xem lib/indexer.js).
 *   node bin/index.js [root]
 */
import { indexRebuild } from "../lib/indexer.js"

const args = process.argv.slice(2)
const flags = args.filter(a => a.startsWith("--"))
if (flags.length) {
  process.stderr.write(`[docgraph:index] Không nhận cờ ${flags.join(" ")} — lệnh luôn index lại toàn bộ: node bin/index.js [root]\n`)
  process.exit(2)
}

const root = args[0] || process.env.MP_PROJECT_ROOT || process.cwd()
const r = indexRebuild(root)
process.stdout.write(`[docgraph:index] Rebuild: ${r.indexed}/${r.total} files indexed.\n`)
if (r.errors.length) {
  process.stderr.write(`Errors:\n${r.errors.map(e => `  ${e}`).join("\n")}\n`)
}
