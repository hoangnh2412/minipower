#!/usr/bin/env node
/**
 * docgraph:check — CI gate. Index lại toàn bộ dự án (rebuild) rồi kiểm — không cần `docgraph:index` trước.
 *   node bin/check.js [root] [--baseline <file>] [--update-baseline]
 *
 * Hai luồng, hai cách kết luận (WRK-005 F6):
 *  - trace (`duplicate-id`, `index-error`) → FAIL ngay, không baseline.
 *  - khung tài liệu (C1–C8) → đi qua baseline: lệch đang có của dự án nằm trong baseline ⇒ xanh;
 *    lệch MỚI ⇒ exit 1. Không có file baseline ⇒ mọi lệch khung đều đỏ.
 * Baseline mặc định `<root>/docgraph-frame.baseline.txt` — **theo dự án**, vì nợ khung là nợ của dự
 * án đó, không phải của minipower; `--baseline` trỏ file khác, `--update-baseline` ghi lại (soát
 * diff trước khi commit).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { resolve } from "node:path"

import { check, formatReport, parseBaseline, diffBaseline, toBaseline, baselineKey } from "../lib/checker.js"

const args = process.argv.slice(2)
let rootArg = null
let baselineArg = null
let update = false
for (let i = 0; i < args.length; i++) {
  const a = args[i]
  if (a === "--update-baseline") update = true
  else if (a === "--baseline") baselineArg = args[++i]
  else if (!a.startsWith("--") && rootArg === null) rootArg = a
}
const root = rootArg || process.env.MP_PROJECT_ROOT || process.cwd()
const baselinePath = baselineArg ? resolve(baselineArg) : resolve(root, "docgraph-frame.baseline.txt")

const result = check(root)

if (update) {
  writeFileSync(baselinePath, toBaseline(result), "utf8")
  process.stdout.write(`Đã ghi baseline khung ${result.frame.length} mục → ${baselinePath}\n`)
  process.exit(0)
}

if (existsSync(baselinePath)) {
  const { fresh, known, resolved } = diffBaseline(result, parseBaseline(readFileSync(baselinePath, "utf8")))
  process.stdout.write(formatReport({ ...result, frame: fresh }, { known: known.length }) + "\n")
  if (resolved.length) {
    process.stdout.write(`${resolved.length} nợ khung đã lành — cập nhật baseline: docgraph:check -- --update-baseline\n`)
    for (const k of resolved) process.stdout.write(`  ✓ ${k}\n`)
  }
  if (fresh.length) {
    process.stdout.write(`${fresh.length} LỆCH KHUNG MỚI (ngoài baseline):\n`)
    for (const f of fresh) process.stdout.write(`  ✖ ${baselineKey(f)}\n`)
  }
  process.exit(result.stats.fails > 0 || fresh.length > 0 ? 1 : 0)
}

process.stdout.write(formatReport(result) + "\n")
process.exit(result.stats.fails > 0 || result.frame.length > 0 ? 1 : 0)
