#!/usr/bin/env node
/**
 * docgraph:registry — sinh `docs/_shared/doc-registry.md` từ mọi `_index.md` dưới `docs/_shared/`.
 *   node bin/registry.js [root]           ghi bảng tổng
 *   node bin/registry.js [root] --check   không ghi; exit 1 khi file lệch bản sinh (hoặc chưa có)
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { buildRegistry, REGISTRY_FILE, SHARED_DIR } from "../lib/registry.js"

const args = process.argv.slice(2)
const checkMode = args.includes("--check")
const root = args.find(a => !a.startsWith("--")) || process.env.MP_PROJECT_ROOT || process.cwd()

let built
try {
  built = buildRegistry(root)
} catch (e) {
  process.stderr.write(`[docgraph:registry] Lỗi: ${e.message}\n`)
  process.exit(1)
}

if (!built) {
  process.stdout.write(`[docgraph:registry] Không có ${SHARED_DIR}/ trong ${root} — không có gì để sinh.\n`)
  process.exit(0)
}

const target = join(root, ...REGISTRY_FILE.split("/"))

if (checkMode) {
  // CRLF do git autocrlf trên Windows không tính là lệch
  const current = existsSync(target) ? readFileSync(target, "utf8").replace(/\r\n/g, "\n") : null
  if (current === built.content) {
    process.stdout.write(`[docgraph:registry] OK — ${REGISTRY_FILE} khớp ${built.docs} tài liệu, ${built.sections} mục.\n`)
    process.exit(0)
  }
  process.stderr.write(
    `[docgraph:registry] LỆCH — ${REGISTRY_FILE} ${current === null ? "chưa có" : "khác bản sinh từ các _index.md"}. ` +
    "Chạy: npm run docgraph:registry\n",
  )
  process.exit(1)
}

writeFileSync(target, built.content, "utf8")
process.stdout.write(`[docgraph:registry] Đã ghi ${REGISTRY_FILE} — ${built.docs} tài liệu, ${built.sections} mục.\n`)
