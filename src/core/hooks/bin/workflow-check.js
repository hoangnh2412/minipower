#!/usr/bin/env node
/**
 * Minipower workflow:check — kiểm kế hoạch `workflow.yaml` (ADR-047). Luật: ../lib/workflow-check.js.
 *   node bin/workflow-check.js [đường dẫn workflow.yaml | thư mục]
 * Không đối số: thư mục `workflows/` ở thư mục hiện tại.
 * Dự án khách: node .minipower/core/hooks/bin/workflow-check.js workflows/WF-yyyyMMddHHmm-slug/workflow.yaml
 * exit 1 khi có lỗi (mỗi lỗi một dòng `file: lỗi`) · cảnh báo không đổi exit code · exit 2 sai cách gọi.
 * Trùng `id` (luật 9) so với mọi `workflow.yaml` dưới `workflows/` của thư mục hiện tại, kể cả khi chỉ
 * kiểm một file. `approved_by` so với `memory/tasks-config/members.json` nếu có (cảnh báo).
 * Không gọi mạng.
 */
import { existsSync } from "node:fs"
import { resolve } from "node:path"
import { checkFile, displayPath, failDuplicateIds, formatReport, listWorkflowFiles, readMemberIds } from "../lib/workflow-check.js"

const USAGE = "Dùng: workflow-check.js [đường dẫn workflow.yaml | thư mục workflows/]\n"
const args = process.argv.slice(2)
if (args.length > 1 || args.some((a) => a.startsWith("-"))) {
  process.stderr.write(`Đối số không nhận: ${args.join(" ")}\n${USAGE}`)
  process.exit(2)
}

const cwd = process.cwd()
const target = resolve(cwd, args[0] ?? "workflows")

let files
try {
  files = listWorkflowFiles(target)
} catch (e) {
  const why = e.code === "ENOENT" ? "không tồn tại" : e.message
  process.stdout.write(`${displayPath(target, cwd)}: ${why}${args[0] ? "" : " — truyền đường dẫn workflow.yaml hoặc thư mục"}\n`)
  process.exit(1)
}

if (!files.length) process.stdout.write(`${displayPath(target, cwd)}: không có workflow.yaml nào\n`)
const ctx = { now: Date.now(), members: readMemberIds(cwd) }
const results = files.map((f) => checkFile(f, undefined, ctx))
const all = resolve(cwd, "workflows")
const siblings = existsSync(all) ? listWorkflowFiles(all).filter((f) => !files.includes(f)) : []
failDuplicateIds([...results, ...siblings.map((f) => checkFile(f, undefined, ctx))], (f) => displayPath(f, cwd))
const { text, fails } = formatReport(results, cwd)
process.stdout.write(`${text}\n`)
process.exit(fails > 0 ? 1 : 0)
