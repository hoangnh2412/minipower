/**
 * Minipower — workflow-gate (ADR-047 đợt 4, chủ repo chốt ở nhật ký 4.3): phiên chính chỉ gọi được
 * agent vai `minipower-agent-{vai}` theo workflow người đã duyệt; agent vai không gọi agent nào. Hook
 * trước khi gọi tool: Claude Code `PreToolUse` matcher `Agent|Task` (`tool_input.subagent_type`,
 * `agent_type` của người gọi) · OpenCode `tool.execute.before` tool `task` (`args.subagent_type`).
 * Cursor không có hook tương đương → dựa lớp kiểm sau bước (`role-write-check`).
 *
 * Người gọi là agent vai (`agent_type` = `minipower-agent-*`, chỉ Claude Code gửi — xem
 * `hookAgentType`) → chặn, bất kể workflow (QĐ-4: agent vai không gọi agent khác; thêm vào
 * `disallowedTools: [Agent]` của file trỏ). Còn lại:
 * subagent không phải `minipower-agent-*` → cho qua, không đọc file nào của dự án.
 * `minipower-agent-{vai}` → cho qua khi và chỉ khi:
 *  1. `workflows/` có ≥ 1 `workflow.yaml` và mọi file đọc được, `runs` (nếu có) là danh sách — YAML
 *     hỏng / `runs` sai kiểu thì không biết dòng `runs` mới nhất, nên chặn;
 *  2. mọi dòng `runs` có `at` đúng khuôn và không ở tương lai (quá `FUTURE_SKEW_MS`);
 *  3. dòng `runs` mới nhất (theo `at`, trên mọi workflow) có `role` = vai — nhiều dòng cùng thời điểm
 *     mới nhất (giao song song `∥`) thì một trong các dòng đó;
 *  4. workflow chứa dòng đó: `workflow:check` 0 FAIL (kể cả trùng `id` với workflow khác), `status`
 *     approved | running, `approvals` có ≥ 1 phần tử đủ `approved_by` + `approved_at`; bước của dòng
 *     đó chưa `done` / `skipped`.
 * Agent chính ghi dòng `runs` trước khi gọi (luật minipower-router-plan § Thực thi).
 */

import { existsSync } from "node:fs"
import { join, relative } from "node:path"

import { parseWorkflow } from "../../docgraph/lib/parser.js"
import { AGENT_PREFIX, hookAgentType } from "./role-write-guard.js"
import { ROLES } from "./rules.js"
import { FUTURE_SKEW_MS, checkEvidence, checkWorkflow, failDuplicateIds, listWorkflowFiles, readMemberIds, toTime } from "./workflow-check.js"

export { AGENT_PREFIX }
const OPEN_STATUSES = new Set(["approved", "running"])
const CLOSED_STEP = new Set(["done", "skipped"])

/** @typedef {{action:"allow"}|{action:"block", message:string}} GateResult */

const present = (v) => v !== undefined && v !== null && String(v).trim() !== ""

/**
 * JSON stdin của Claude Code `PreToolUse` → `subagent_type` (không có = subagent mặc định của client)
 * và `caller` = `agent_type` của người gọi (không có = agent chính).
 * @param {string} raw
 * @returns {{subagent: string|undefined, caller: string|undefined}|{error: string}}
 */
export function subagentFromClaudeInput(raw) {
  let data
  try {
    data = JSON.parse(raw)
  } catch (e) {
    return { error: `stdin không phải JSON của hook PreToolUse (${e.message})` }
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return { error: "stdin không phải object JSON của hook PreToolUse" }
  const input = data.tool_input
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: `stdin thiếu tool_input (tool ${data.tool_name ?? "?"})` }
  }
  const s = input.subagent_type
  if (s !== undefined && typeof s !== "string") return { error: `tool_input.subagent_type không phải chuỗi: ${JSON.stringify(s)}` }
  const caller = hookAgentType(data)
  if ("error" in caller) return { error: caller.error }
  return { subagent: s, caller: caller.agent }
}

/**
 * Agent vai gọi agent → chặn, bất kể workflow (QĐ-4). Không đọc file nào của dự án.
 * @param {string|undefined} caller `agent_type` của người gọi (undefined = agent chính)
 * @param {string|undefined} subagent
 * @returns {GateResult}
 */
export function checkCaller(caller, subagent) {
  if (caller === undefined || !caller.startsWith(AGENT_PREFIX)) return { action: "allow" }
  return {
    action: "block",
    message: [
      `[workflow-gate] CHẶN ${caller} gọi ${subagent ?? "subagent mặc định"} — agent vai không gọi agent khác (ADR-047 QĐ-4), bất kể workflow.`,
      "Cách làm đúng: làm xong phần của bước mình, báo về agent chính; agent chính giao bước kế theo workflow đã duyệt.",
    ].join("\n"),
  }
}

function howTo(role) {
  return [
    "Cách làm đúng (minipower-router-plan § Thực thi): agent vai chỉ chạy trong workflow người đã duyệt —",
    "  workflows/WF-yyyyMMddHHmm-slug/workflow.yaml có status approved | running và approvals (approved_by + approved_at);",
    `  thêm dòng runs { step, role: ${role}, at: giờ hiện tại } của bước sắp giao → node .minipower/core/hooks/bin/workflow-check.js <workflow.yaml> 0 lỗi`,
    "  → role-write-check --snapshot → rồi mới gọi agent. Chưa có workflow → lập bằng minipower-router-plan, chờ người duyệt.",
  ].join("\n")
}

/** @returns {GateResult} */
function block(subagent, role, why) {
  return { action: "block", message: `[workflow-gate] CHẶN gọi ${subagent} — ${why}.\n${howTo(role)}` }
}

/** Một workflow.yaml → dữ liệu + kết quả workflow:check, hoặc lỗi đọc (như `checkFile`). */
function readWorkflow(file, ctx) {
  try {
    const data = parseWorkflow(file, file).data
    return { file, data, fails: [...checkWorkflow(data, undefined, ctx).fails, ...checkEvidence(file, data)] }
  } catch (e) {
    return { file, error: e.message }
  }
}

/** Phần tử `approvals` đủ `approved_by` + `approved_at`. */
function fullApprovals(list) {
  return (Array.isArray(list) ? list : []).filter((a) => a && typeof a === "object" && present(a.approved_by) && present(a.approved_at))
}

/**
 * Quyết một lần gọi subagent từ phiên chính.
 * @param {string|undefined} subagent `subagent_type` của lần gọi (undefined = subagent mặc định)
 * @param {string} root gốc dự án
 * @param {number} [now] giờ máy (ms) — bắt dòng `runs` ở tương lai
 * @returns {GateResult}
 */
export function checkWorkflowGate(subagent, root, now = Date.now()) {
  if (subagent === undefined || !subagent.startsWith(AGENT_PREFIX)) return { action: "allow" }
  const id = subagent.slice(AGENT_PREFIX.length)
  const role = ROLES.find((r) => r.id === id)
  if (!role) return block(subagent, id, `vai "${id}" không có trong rules.json → roles (${ROLES.map((r) => r.id).join(", ")})`)

  const dir = join(root, "workflows")
  if (!existsSync(dir)) return block(subagent, id, `chưa có ${dir} — không có workflow nào được duyệt`)
  const files = listWorkflowFiles(dir)
  if (!files.length) return block(subagent, id, "workflows/ chưa có workflow.yaml nào — chưa có kế hoạch người duyệt")
  const show = (f) => relative(root, f).split("\\").join("/")

  const ctx = { now, members: readMemberIds(root) }
  const flows = files.map((f) => readWorkflow(f, ctx))
  const broken = flows.filter((w) => "error" in w)
  if (broken.length) {
    return block(subagent, id, `workflow.yaml đọc không được — không biết dòng runs mới nhất: ${broken.map((w) => `${show(w.file)} (${w.error})`).join("; ")}`)
  }
  const badRuns = flows.filter((w) => w.data.runs !== undefined && w.data.runs !== null && !Array.isArray(w.data.runs))
  if (badRuns.length) {
    return block(subagent, id, `runs không phải danh sách — không biết dòng runs mới nhất: ${badRuns.map((w) => show(w.file)).join(", ")}`)
  }
  failDuplicateIds(flows, show)

  /** @type {{flow: any, run: any, time: number}[]} */
  const runs = []
  const unordered = []
  const future = []
  for (const flow of flows) {
    ;(flow.data.runs ?? []).forEach((run, i) => {
      const time = run && typeof run === "object" ? toTime(run.at) : null
      if (time === null) unordered.push(`${show(flow.file)} runs[${i}]`)
      else if (time > now + FUTURE_SKEW_MS) future.push(`${show(flow.file)} runs[${i}] at ${run.at}`)
      else runs.push({ flow, run, time })
    })
  }
  if (unordered.length) {
    return block(subagent, id, `dòng runs thiếu at hoặc at không phải ISO 8601 có múi giờ — không xếp được thứ tự: ${unordered.join(", ")}`)
  }
  if (future.length) {
    return block(subagent, id, `dòng runs ở tương lai (muộn hơn giờ máy quá ${FUTURE_SKEW_MS / 60000} phút) — sửa về giờ thật: ${future.join(", ")}`)
  }
  if (!runs.length) return block(subagent, id, `chưa có dòng runs nào — agent chính thêm dòng runs (role: ${id}) trước khi gọi`)

  const latest = Math.max(...runs.map((r) => r.time))
  const newest = runs.filter((r) => r.time === latest)
  const mine = newest.filter((r) => r.run.role === id)
  if (!mine.length) {
    const seen = newest.map((r) => `${show(r.flow.file)} step ${r.run.step} role ${r.run.role} at ${r.run.at}`).join("; ")
    return block(subagent, id, `dòng runs mới nhất không phải vai ${id}: ${seen}`)
  }

  const reasons = []
  for (const { flow, run } of mine) {
    const why = []
    if (flow.fails.length) why.push(`workflow:check ${flow.fails.length} lỗi (${flow.fails.map((f) => f.message).join("; ")})`)
    if (!OPEN_STATUSES.has(flow.data.status)) why.push(`status ${flow.data.status ?? "(thiếu)"} — cần approved | running`)
    if (!fullApprovals(flow.data.approvals).length) why.push("approvals chưa có phần tử đủ approved_by + approved_at")
    const step = (Array.isArray(flow.data.steps) ? flow.data.steps : []).find((s) => s && typeof s === "object" && String(s.id) === String(run.step))
    if (step && CLOSED_STEP.has(step.status)) why.push(`bước ${run.step} đã ${step.status} — dòng runs mới phải là bước đang làm`)
    if (!why.length) return { action: "allow" }
    reasons.push(`${show(flow.file)}: ${why.join(" · ")}`)
  }
  return block(subagent, id, `workflow chứa dòng runs mới nhất chưa đủ điều kiện — ${reasons.join(" | ")}`)
}
