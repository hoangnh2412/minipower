#!/usr/bin/env node
/**
 * Minipower role-write-check — lớp kiểm sau bước của vùng ghi, mọi client (ADR-047 đợt 4).
 * Agent chính gọi quanh mỗi lần giao bước cho agent vai (minipower-router-plan § Thực thi):
 *   node .minipower/core/hooks/bin/role-write-check.js --snapshot > .minipower/snap-<WF>-<bước>.json
 *   node .minipower/core/hooks/bin/role-write-check.js --role <id vai> [--role <id vai> …] --since .minipower/snap-<WF>-<bước>.json
 * Snapshot để trong `.git/`: trong dự án (client không đòi duyệt như khi ghi ra ngoài) mà git không bao
 * giờ liệt kê, nên không bị tính là một lần ghi. Nhiều `--role` = các bước giao song song `∥` cùng `at`
 * (một snapshot chung, hợp vùng ghi).
 * `--snapshot` in JSON: file đang đổi so với HEAD + chưa theo dõi (cả repo con), HEAD repo con, file
 * điều khiển client — kèm hash nội dung.
 * `--since` exit 0 khi mọi file đổi sau snapshot nằm trong vùng ghi · exit 1 liệt kê file ngoài vùng ·
 * exit 2 không kiểm được (gọi sai, vai lạ, không có repo git, snapshot hỏng, HEAD / repo con đổi).
 * Luật vùng ghi: ../lib/role-write-guard.js. Chạy ở gốc dự án.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

import { CheckError, checkSince, parseSnapshot, takeSnapshot } from "../lib/role-write-check.js"
import { findRole } from "../lib/role-write-guard.js"
import { projectRoot, readPathMap } from "../lib/profile-guard.js"
import { ROLES } from "../lib/rules.js"

const USAGE = "Dùng: role-write-check.js --snapshot  |  role-write-check.js --role <id vai> [--role <id vai> …] --since <file snapshot>"

/** @returns {number} exit code */
function main(args, root) {
  if (args.length === 1 && args[0] === "--snapshot") {
    process.stdout.write(JSON.stringify(takeSnapshot(root), null, 2) + "\n")
    return 0
  }
  const ids = []
  let sincePath
  for (let i = 0; i < args.length; i += 2) {
    const [k, v] = [args[i], args[i + 1]]
    if ((k !== "--role" && k !== "--since") || v === undefined || v.startsWith("--") || (k === "--since" && sincePath !== undefined)) {
      throw new CheckError(`đối số không nhận: ${args.join(" ") || "(trống)"}`)
    }
    if (k === "--role") ids.push(v)
    else sincePath = v
  }
  if (!ids.length || sincePath === undefined) throw new CheckError(`thiếu ${ids.length ? "--since" : "--role"}`)
  const roles = [...new Set(ids)].map((id) => {
    const role = findRole(id)
    if (!role) throw new CheckError(`vai "${id}" không có trong rules.json → roles (${ROLES.map((r) => r.id).join(", ")})`)
    return role
  })
  const since = resolve(sincePath)
  let text
  try {
    text = readFileSync(since, "utf8")
  } catch (e) {
    throw new CheckError(`không đọc được snapshot ${since}: ${e.message}`)
  }
  const pathMap = readPathMap(root)
  const r = checkSince({ root, roles, snapshot: parseSnapshot(text, since), ignore: [since], pathMap })
  const who = `vai ${roles.map((x) => x.id).join(" + ")}`
  if (!r.outside.length) {
    process.stdout.write(`role-write-check: ${who} — OK, ${r.changed} file đổi sau snapshot, 0 ngoài vùng ghi\n`)
    return 0
  }
  const lines = r.outside.map((o) => `  FAIL ${o.path} — ${o.why}${o.owners.length ? ` — vai sở hữu: ${o.owners.join(", ")}` : ""}`)
  process.stdout.write(
    `role-write-check: ${who} — ${r.outside.length}/${r.changed} file đổi sau snapshot nằm ngoài vùng ghi:\n${lines.join("\n")}\n` +
      "Bước chưa đạt: không sang bước kế, báo người danh sách trên.\n",
  )
  return 1
}

try {
  process.exitCode = main(process.argv.slice(2), projectRoot())
} catch (e) {
  if (!(e instanceof CheckError)) throw e
  process.stderr.write(`[role-write-check] ${e.message}\n${USAGE}\n`)
  process.exitCode = 2
}
