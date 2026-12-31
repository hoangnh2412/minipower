#!/usr/bin/env node
/**
 * Minipower role-write-guard — CLI shim @ PreToolUse (matcher `Write|Edit|MultiEdit|NotebookEdit`),
 * lớp chặn trước của vùng ghi (ADR-047 đợt 4). Hook mức dự án / plugin: `.claude/settings.json` và
 * plugin `core/hooks/hooks.json`, sinh từ `rules.json → install_hooks` — chạy cho tool call của agent
 * chính lẫn subagent, kể cả ở dự án không dùng minipower (plugin).
 *   node .minipower/core/hooks/bin/role-write-guard.js            (không đối số)
 * stdin  JSON PreToolUse: `agent_type` · `tool_input.file_path` (Write / Edit / MultiEdit) ·
 *        `tool_input.notebook_path` (NotebookEdit; có cả hai trường thì kiểm cả hai)
 *
 * Vai lấy từ `agent_type`: Claude Code 2.1.319 (chạy thật 2026-11-30) gửi `agent_type` (= `name` của
 * subagent, vd `minipower-agent-quality-control`) và `agent_id` chỉ khi SUBAGENT gọi tool; agent chính
 * gọi thì không có hai trường đó. Hook khai trong frontmatter file trỏ agent (`.claude/agents/*.md`)
 * KHÔNG chạy (cùng lượt chạy thật) — nên hook nằm ở settings, không ở file trỏ.
 *  - vùng khoá `rules.json → protected_paths` (`.minipower/core/**` — bản cài, junction vào repo
 *    nguồn) kiểm TRƯỚC nhánh thoát sớm nên chặn MỌI caller, kể cả agent chính;
 *  - không có `agent_type` = agent chính → thang bốn bậc `decideMainAgentWrite` (#54 QĐ mục 3):
 *    trong `main_agent_writes` → cho · có vai sở hữu → CHẶN · qua folder dấu chấm → HỎI NGƯỜI
 *    (`permissionDecision: "ask"`, exit 0) · còn lại → cho, im lặng. Chỉ cưỡng chế khi bản cài chỉ
 *    có Claude Code (`mainAgentEnforced`, QĐ 4.1) — client khác không báo ai gọi tool nên chỉ cảnh báo;
 *  - subagent không phải `minipower-agent-*` → exit 0 ngay, KHÔNG đọc file nào của dự án;
 *  - `minipower-agent-{id}`: id không có trong rules.json → roles → chặn; có → luật vùng ghi.
 * Client không gửi `agent_type` thì không phân biệt được agent chính / subagent → guard cho qua; lớp
 * kiểm sau bước `role-write-check` của agent chính vẫn bắt. Không nhận `--role`: vai chỉ đến từ
 * `agent_type` (cờ cũ thuộc hook file trỏ — không chạy; test truyền `agent_type` như Claude Code).
 * exit 0 cho ghi · exit 2 chặn, stderr về agent. Gọi sai (có đối số, stdin không phải object JSON,
 * `agent_type` không phải chuỗi khác rỗng, agent vai mà không có đường dẫn) cũng exit 2.
 * Luật: ../lib/role-write-guard.js.
 */
import { readStdin } from "./_io.js"
import { AGENT_PREFIX, checkRoleWrite, decideMainAgentWrite, denyMessage, findRole, hookAgentType, mainAgentAskReason, mainAgentDenyMessage, mainAgentWarnMessage, protectedHit, protectedMessage } from "../lib/role-write-guard.js"
import { isMinipowerProject, mainAgentEnforced, projectRoot, readMainAgentExtra, readPathMap } from "../lib/profile-guard.js"
import { ROLES } from "../lib/rules.js"

const block = (m) => ({ block: m, warn: [] })

/**
 * @returns {{block?:string, ask?:string, warn:string[]}} `block` → exit 2 · `ask` → xin phép người,
 * exit 0 · `warn` → in stderr, exit 0. Chặn thắng hỏi, hỏi thắng cảnh báo.
 */
function decide(args, raw) {
  if (args.length) {
    return block(`[role-write-guard] gọi sai: không nhận đối số (gặp: ${args.join(" ")}) — vai lấy từ agent_type của stdin; chạy lại minipower install để sinh lại lệnh hook`)
  }
  let data
  try {
    data = JSON.parse(raw)
  } catch (e) {
    return block(`[role-write-guard] stdin không phải JSON của hook PreToolUse (${e.message}) — chặn`)
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return block("[role-write-guard] stdin không phải object JSON của hook PreToolUse — chặn")
  const caller = hookAgentType(data)
  if ("error" in caller) return block(`[role-write-guard] ${caller.error} — chặn`)
  const input = data.tool_input
  const paths = input && typeof input === "object" ? [input.file_path, input.notebook_path].filter((p) => p !== undefined) : []
  const root = projectRoot()
  // vùng khoá cứng: trước nhánh thoát sớm, nên áp mọi caller (agent chính · subagent lạ · agent vai)
  for (const path of paths) {
    if (typeof path !== "string" || !path) continue
    const hit = protectedHit(path, root)
    if (hit) return block(protectedMessage(path, hit))
  }
  // Agent chính (không có `agent_type`) — #54 QĐ mục 3: thang bốn bậc trong `decideMainAgentWrite`.
  // Điều kiện phạm vi bắt buộc (#54 rủi ro 5.1): hook này cài được ở mức plugin nên chạy cả ở dự án
  // KHÔNG dùng minipower — thiếu điều kiện thì mọi lần ghi ở mọi dự án trên máy đều bị phán.
  // Chỉ đọc file của dự án SAU khi qua điều kiện này, giữ nhánh thoát sớm vẫn rẻ.
  if (caller.agent === undefined) {
    if (!isMinipowerProject(root)) return { warn: [] }
    const extra = readMainAgentExtra(root)
    const pathMap = readPathMap(root)
    const enforced = mainAgentEnforced(root) // QĐ 4.1 phương án A
    const out = { warn: [] }
    for (const path of paths) {
      if (typeof path !== "string" || !path) continue
      const d = decideMainAgentWrite(path, root, extra, pathMap)
      if (d.verdict === "allow" || d.verdict === "skip") continue
      if (!enforced) out.warn.push(mainAgentWarnMessage(path, d))
      else if (d.verdict === "deny") return block(mainAgentDenyMessage(path, d))
      else if (!out.ask) out.ask = mainAgentAskReason(path, d)
    }
    return out
  }
  if (!caller.agent.startsWith(AGENT_PREFIX)) return { warn: [] }
  const id = caller.agent.slice(AGENT_PREFIX.length)
  const role = findRole(id)
  if (!role) {
    return block(`[role-write-guard] agent ${caller.agent}: vai "${id}" không có trong rules.json → roles (${ROLES.map((r) => r.id).join(", ")}) — chặn`)
  }
  if (!paths.length || paths.some((p) => typeof p !== "string" || !p)) {
    return block(`[role-write-guard] không thấy tool_input.file_path / notebook_path hợp lệ (tool ${data.tool_name ?? "?"}) — chặn`)
  }
  const pathMap = readPathMap(root)
  for (const path of paths) {
    const r = checkRoleWrite(path, role, root, pathMap)
    if (!r.allow) return block(denyMessage(path, role, r, pathMap))
  }
  return { warn: [] }
}

const r = decide(process.argv.slice(2), (await readStdin()).trim())
for (const w of r.warn) process.stderr.write(w + "\n")
if (r.block) process.stderr.write(r.block + "\n")
// `permissionDecision: "ask"` — Claude Code hiện lần ghi này cho người bấm đồng ý / từ chối rồi mới
// chạy tiếp. Phải exit 0: exit 2 là chặn thẳng, quyền quyết không về tay người nữa.
else if (r.ask) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: r.ask } }) + "\n")
}
process.exitCode = r.block ? 2 : 0
