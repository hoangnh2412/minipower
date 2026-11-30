#!/usr/bin/env node
/**
 * docgraph:links — rà sổ link khách `assets/links/` theo 8 tiêu chí (convention.md § Lệnh).
 *   node bin/links.js [root]
 * Chỉ cảnh báo: luôn exit 0. Không mở URL, không gọi mạng — chỉ đọc file dự án.
 */
import { checkLinks, formatLinksReport } from "../lib/links.js"

const root = process.argv[2] || process.env.MP_PROJECT_ROOT || process.cwd()
const result = checkLinks(root)

process.stdout.write(formatLinksReport(result) + "\n")
process.exit(0)
