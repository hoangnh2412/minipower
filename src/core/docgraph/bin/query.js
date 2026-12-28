#!/usr/bin/env node
/**
 * docgraph:query — Query docgraph from CLI.
 *   node bin/query.js <command> [args] [--json]
 *
 * Commands:
 *   chain <id> [--depth N]
 *   impact <id> [--depth N]
 *   neighbors <id> [--rel TYPE]
 *   path <from> <to> [--max N]
 *   coverage [module]
 *   orphans
 *   stats
 *   search <query> [--type TYPE] [--module MOD]
 *   workflow [id]
 *   workflows [--module MOD] [--status STATUS]
 *   governance
 */
import {
  chain, impact, neighbors, path, coverage, orphans, stats, search,
  workflowStatus, workflowsByModule, governanceList,
  impactContext,
} from "../lib/traverser.js"

const args = process.argv.slice(2)
const root = process.env.MP_PROJECT_ROOT || process.cwd()
const jsonOut = args.includes("--json")
const command = args.find(a => !a.startsWith("--"))

if (!command) {
  process.stderr.write("Usage: docgraph:query <command> [args]\nCommands: chain, impact, neighbors, path, coverage, orphans, stats, search, workflow, workflows, governance\n")
  process.exit(1)
}

function flag(name) {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

function positional(n) {
  return args.filter(a => !a.startsWith("--"))[n]
}

function out(data) {
  if (jsonOut) {
    process.stdout.write(JSON.stringify(data, null, 2) + "\n")
  } else {
    printHuman(data)
  }
}

/**
 * In mốc index thành **dòng riêng**. Nếu để `_index` rơi vào nhánh object chung, cả cảnh báo lẫn
 * danh sách file trượt bị ép thành một dòng JSON — đúng cái bệnh mà `stats()` phải giữ phẳng để tránh.
 */
function printIndex(ix) {
  process.stdout.write(`indexed_at: ${ix.indexed_at ?? "(chưa index lần nào)"} | age_days: ${ix.age_days ?? "-"}\n`)
  for (const s of ix.skipped ?? []) {
    process.stdout.write(`  ! không index được: ${s.file} — ${s.error}\n`)
  }
  if (ix.warning) process.stdout.write(`${ix.warning}\n`)
}

function printHuman(data) {
  // Khuôn `{ _index, items }` / `coverage` — cảnh báo in trước, rồi mới tới dữ liệu.
  if (data && typeof data === "object" && !Array.isArray(data) && data._index) {
    printIndex(data._index)
    const { _index, ...rest } = data
    const keys = Object.keys(rest)
    printHuman(keys.length === 1 && keys[0] === "items" ? rest.items : rest)
    return
  }
  if (Array.isArray(data)) {
    if (data.length === 0) { process.stdout.write("(empty)\n"); return }
    // Table from array of objects
    const keys = Object.keys(data[0]).filter(k => data[0][k] !== null && typeof data[0][k] !== "object")
    const header = keys.join(" | ")
    process.stdout.write(header + "\n" + "-".repeat(header.length) + "\n")
    for (const row of data) {
      process.stdout.write(keys.map(k => String(row[k] ?? "")).join(" | ") + "\n")
    }
  } else if (data && typeof data === "object") {
    for (const [k, v] of Object.entries(data)) {
      if (Array.isArray(v)) {
        process.stdout.write(`${k}:\n`)
        for (const item of v) {
          if (typeof item === "object") {
            process.stdout.write(`  ${JSON.stringify(item)}\n`)
          } else {
            process.stdout.write(`  - ${item}\n`)
          }
        }
      } else if (typeof v === "object" && v !== null) {
        process.stdout.write(`${k}: ${JSON.stringify(v)}\n`)
      } else {
        process.stdout.write(`${k}: ${v}\n`)
      }
    }
  } else {
    process.stdout.write(String(data) + "\n")
  }
}

try {
  switch (command) {
    case "chain":
      out(chain(root, positional(1), Number(flag("--depth") || 5)))
      break
    case "impact":
      out(impact(root, positional(1), Number(flag("--depth") || 5)))
      break
    case "neighbors":
      out(neighbors(root, positional(1), flag("--rel")))
      break
    case "path":
      out(path(root, positional(1), positional(2), Number(flag("--max") || 10)))
      break
    case "coverage":
      out(coverage(root, positional(1)))
      break
    case "orphans":
      out(orphans(root))
      break
    case "stats":
      out(stats(root))
      break
    case "search":
      out(search(root, positional(1), flag("--type"), flag("--module")))
      break
    case "workflow":
      out(workflowStatus(root, positional(1)))
      break
    case "workflows":
      out(workflowsByModule(root, flag("--module") || "", flag("--status")))
      break
    case "governance":
      out(governanceList(root))
      break
    case "impact-context":
      out(impactContext(root, {
        type: flag("--type") || "change",
        description: positional(1) || "",
        artifacts: flag("--artifacts")?.split(","),
      }))
      break
    default:
      process.stderr.write(`Unknown command: ${command}\n`)
      process.exit(1)
  }
} catch (e) {
  process.stderr.write(`Error: ${e.message}\n`)
  process.exit(1)
}
