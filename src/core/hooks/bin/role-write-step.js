#!/usr/bin/env node
/**
 * Minipower role-write-step — chạy `role-write-check` bằng MÁY, quanh mỗi lần giao bước cho agent vai.
 *
 * Trước đây lớp kiểm này chỉ là chỉ dẫn cho agent chính (`workflow-gate` in "→ role-write-check
 * --snapshot → rồi mới gọi agent"), nên việc chạy nó phụ thuộc LLM đọc và tuân thủ — quên một lần là
 * bước đó không ai kiểm. Hai chế độ dưới đây gắn nó vào hook của client (#56 mục 6.2).
 *
 *   --pre   hook PreToolUse  (matcher Agent|Task) — stdin: `tool_input.subagent_type`
 *           Chụp snapshot vào `.minipower/snap-step-<vai>.json`, ghi đè bản cũ của cùng vai.
 *   --post  hook SubagentStop                     — stdin: `agent_type`
 *           So file đổi sau snapshot với vùng ghi của vai, rồi xoá snapshot.
 *
 * Vì sao SubagentStop chứ không phải PostToolUse: PostToolUse **không chặn được** (tài liệu Claude Code
 * ghi "Cannot block"), nên dùng nó thì lớp kiểm chỉ in ra chứ không cưỡng chế. SubagentStop exit 2 =
 * chặn subagent dừng, stderr thành lý do — đúng thứ cần cho một cổng.
 *
 * exit 0 cho qua · exit 2 báo lệch vùng ghi hoặc không kiểm được, stderr về agent.
 * Subagent không phải `minipower-agent-*` → exit 0 ngay, không đọc file nào của dự án.
 *
 * GIỚI HẠN ĐÃ BIẾT:
 *  - Khoá snapshot là **id vai**, nên hai bước của CÙNG một vai chạy song song sẽ dùng chung một
 *    snapshot: bước kết thúc trước xoá snapshot, bước sau không còn gì để so. Fan-out theo module
 *    (ADR-047 QĐ-14) giao mỗi module một vai khác nhau nên ca này hiếm; cần chính xác thì phải khoá
 *    theo `tool_use_id` của PreToolUse, mà PreToolUse không bảo đảm có trường đó.
 *  - `--post` không có snapshot (phiên khởi động giữa chừng, client không gọi `--pre`) → exit 2, KHÔNG
 *    cho qua im lặng: không có snapshot nghĩa là không kiểm được, không phải là "không có gì sai".
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { readJson } from "./_io.js"
import { CheckError, checkSince, parseSnapshot, takeSnapshot } from "../lib/role-write-check.js"
import { findRole } from "../lib/role-write-guard.js"
import { projectRoot, readPathMap } from "../lib/profile-guard.js"
import { ROLES } from "../lib/rules.js"

const USAGE = "Dùng: role-write-step.js --pre  |  role-write-step.js --post"
const PREFIX = "[role-write-step]"

/** `.minipower/snap-step-<vai>.json` — khớp SNAPSHOT_PREFIX, và nằm trong `main_agent_writes`. */
const snapPath = (root, id) => join(root, ".minipower", `snap-step-${id}.json`)

/** Id vai từ tên agent `minipower-agent-<id>`; null nếu không phải agent vai của minipower. */
function roleOf(name) {
  if (typeof name !== "string" || !name.startsWith("minipower-agent-")) return null
  const id = name.slice("minipower-agent-".length)
  return findRole(id, ROLES) ? id : null
}

function pre(data, root) {
  const input = data.tool_input
  const name = input && typeof input === "object" ? input.subagent_type : undefined
  const id = roleOf(name)
  if (!id) return 0
  const file = snapPath(root, id)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(takeSnapshot(root), null, 2) + "\n")
  return 0
}

function post(data, root) {
  const id = roleOf(data.agent_type)
  if (!id) return 0
  const file = snapPath(root, id)
  if (!existsSync(file)) {
    process.stderr.write(
      `${PREFIX} CHẶN: không có snapshot cho vai ${id} (${file}) — không kiểm được vùng ghi của bước này.\n` +
        "Nguyên nhân thường gặp: phiên khởi động giữa chừng, hoặc hook PreToolUse không chạy.\n" +
        "Chạy tay: node .minipower/core/hooks/bin/role-write-check.js --snapshot > <file>  rồi  --role " +
        `${id} --since <file>\n`,
    )
    return 2
  }
  const snapshot = parseSnapshot(readFileSync(file, "utf8"), file)
  const r = checkSince({ root, roles: [findRole(id, ROLES)], snapshot, ignore: [file], pathMap: readPathMap(root) })
  rmSync(file, { force: true })
  if (!r.outside.length) return 0
  process.stderr.write(
    `${PREFIX} CHẶN: vai ${id} đã ghi ${r.outside.length}/${r.changed} file ngoài vùng ghi của mình:\n` +
      r.outside.map((o) => `  - ${o.path} — ${o.why}${o.owners.length ? ` (vai sở hữu: ${o.owners.join(", ")})` : ""}`).join("\n") +
      "\nSửa: hoàn nguyên các file trên; thấy lỗi ở artifact của vai khác thì ghi góp ý cho vai sở hữu, không tự sửa.\n",
  )
  return 2
}

const args = process.argv.slice(2)
const data = await readJson()
try {
  const root = projectRoot()
  if (!existsSync(join(root, ".minipower"))) process.exitCode = 0
  else if (args.length === 1 && args[0] === "--pre") process.exitCode = pre(data, root)
  else if (args.length === 1 && args[0] === "--post") process.exitCode = post(data, root)
  else {
    process.stderr.write(`${PREFIX} ${USAGE}\n`)
    process.exitCode = 2
  }
} catch (e) {
  process.stderr.write(`${PREFIX} ${e instanceof CheckError ? e.message : `không kiểm được: ${e.message}`}\n`)
  process.exitCode = 2
}
