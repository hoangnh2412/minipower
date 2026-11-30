#!/usr/bin/env node
/**
 * docgraph:check — CI gate. Index lại toàn bộ dự án (rebuild) rồi kiểm — không cần `docgraph:index` trước.
 *   node bin/check.js [root]
 * exit 0 = no FAILs, exit 1 = has FAILs.
 */
import { check, formatReport } from "../lib/checker.js"

const root = process.argv[2] || process.env.MP_PROJECT_ROOT || process.cwd()
const result = check(root)

process.stdout.write(formatReport(result) + "\n")
process.exit(result.stats.fails > 0 ? 1 : 0)
