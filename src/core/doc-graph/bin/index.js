#!/usr/bin/env node
/**
 * doc:index — Build/rebuild doc-graph index.
 *   node bin/index.js [root] [--rebuild] [--file <path>]
 */
import { indexRebuild, indexIncremental, indexSingleFile } from "../lib/indexer.js"

const args = process.argv.slice(2)
const flags = args.filter(a => a.startsWith("--"))
const positional = args.filter(a => !a.startsWith("--"))

const root = positional[0] || process.env.MP_PROJECT_ROOT || process.cwd()
const rebuild = flags.includes("--rebuild")
const fileIdx = flags.indexOf("--file")
const singleFile = fileIdx >= 0 ? args[args.indexOf("--file") + 1] : null

if (singleFile) {
  const r = indexSingleFile(root, singleFile)
  if (r.error) {
    process.stderr.write(`Error: ${r.error}\n`)
    process.exit(1)
  }
  process.stdout.write(
    r.deleted ? `Deleted ${singleFile} from index.\n`
              : `Indexed ${singleFile}.\n`,
  )
} else if (rebuild) {
  const r = indexRebuild(root)
  process.stdout.write(`[doc:index] Rebuild: ${r.indexed}/${r.total} files indexed.\n`)
  if (r.errors.length) {
    process.stderr.write(`Errors:\n${r.errors.map(e => `  ${e}`).join("\n")}\n`)
  }
} else {
  const r = indexIncremental(root)
  process.stdout.write(
    `[doc:index] Incremental: ${r.indexed} indexed, ${r.skipped} skipped, ${r.deleted} deleted (${r.total} total).\n`,
  )
  if (r.errors.length) {
    process.stderr.write(`Errors:\n${r.errors.map(e => `  ${e}`).join("\n")}\n`)
  }
}
