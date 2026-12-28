/**
 * ADR-047 đợt 4 (chủ repo chốt, nhật ký 4.3) — hook `workflow-gate` chặn phiên chính gọi agent vai
 * `minipower-agent-{vai}` ngoài workflow đã duyệt. Chạy shim thật (stdin JSON PreToolUse của Claude
 * Code) trên dự án tạm: không workflow → chặn · `draft` → chặn · đã duyệt + `runs` mới nhất đúng vai
 * → cho · `runs` mới nhất vai khác → chặn · `workflow:check` FAIL → chặn · subagent ngoài minipower →
 * cho · stdin hỏng → chặn (exit 2). Thêm: YAML hỏng, `at` sai, trùng thời điểm (`∥`), vai lạ.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { checkCaller, checkWorkflowGate, subagentFromClaudeInput } from "../lib/workflow-gate.js"

const BIN = join(dirname(fileURLToPath(import.meta.url)), "..", "bin", "workflow-gate.js")

/** Chạy shim với stdin thô ở gốc dự án `root` (MP_PROJECT_ROOT). */
function gate(root, stdin) {
  const r = spawnSync(process.execPath, [BIN], {
    input: stdin,
    encoding: "utf8",
    env: { ...process.env, MP_PROJECT_ROOT: root },
  })
  return { code: r.status, stderr: r.stderr, stdout: r.stdout }
}

const call = (subagent_type) =>
  JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Agent", tool_input: { subagent_type, description: "x", prompt: "y" } })

const APPROVAL = ["approvals:", "  - approved_by: ou_AAA", '    approved_at: "2026-11-29T10:00:00+07:00"', '    content: "Duyệt kế hoạch: 2 bước"']

/** workflow.yaml theo khuôn TPL-workflow: 01-requirements (BA) · 02-design (SA) + hai bước kiểm cuối (luật 13). */
function workflowYaml({ status = "approved", approvals = APPROVAL, runs = [] } = {}) {
  const lines = [
    "id: WF-001",
    "type: feature",
    'title: "Đặt hàng"',
    `status: ${status}`,
    ...approvals,
    "steps:",
    "  - id: 01-requirements",
    "    owner: business-analyst",
    "    gate: none",
    "    status: todo",
    "  - id: 02-design",
    "    owner: solution-architect",
    "    gate: none",
    "    status: todo",
    "  - id: 03-selfcheck",
    "    owner: project-manager",
    "    gate: none",
    "    status: todo",
    "  - id: 04-evident",
    "    owner: project-manager",
    "    gate: none",
    "    status: todo",
  ]
  if (!runs.length) lines.push("runs: []")
  else {
    lines.push("runs:")
    for (const r of runs) lines.push(`  - step: ${r.step}`, `    role: ${r.role}`, `    at: "${r.at}"`)
  }
  return lines.join("\n") + "\n"
}

/** Một file bước cho MỖI bước, có sẵn mục Bằng chứng — luật 14 + 15 đòi (tạo sẵn khi duyệt kế hoạch). */
function writeStepFiles(dir, text) {
  for (const m of text.matchAll(/^ {2}- id: (\S+)/gm)) {
    writeFileSync(join(dir, `${m[1]}.md`), `# ${m[1]}\n\n## Bằng chứng\n\n- npm test: 0 failed\n`)
  }
}

function project(files = {}) {
  const root = mkdtempSync(join(tmpdir(), "mp-wfgate-"))
  for (const [rel, text] of Object.entries(files)) {
    const p = join(root, ...rel.split("/"))
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, text)
    if (p.endsWith("workflow.yaml")) writeStepFiles(dirname(p), text)
  }
  return root
}

const BA_RUN = { step: "01-requirements", role: "business-analyst", at: "2026-11-29T11:00:00+07:00" }
const SA_RUN = { step: "02-design", role: "solution-architect", at: "2026-11-29T12:00:00+07:00" }
const WF = "workflows/WF-001-dat-hang/workflow.yaml"

test("không có workflows/ → chặn (exit 2), nói thiếu gì + cách làm đúng", () => {
  const root = project()
  try {
    const r = gate(root, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /CHẶN gọi minipower-agent-business-analyst — chưa có .*workflows/)
    assert.match(r.stderr, /Cách làm đúng/)
    assert.match(r.stderr, /minipower-router-plan/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("workflows/ có nhưng chưa có workflow.yaml → chặn", () => {
  const root = project({ "workflows/README.md": "# workflows\n" })
  try {
    const r = gate(root, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /chưa có workflow\.yaml nào/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("workflow draft (chưa duyệt, chưa runs) → chặn", () => {
  const root = project({ [WF]: workflowYaml({ status: "draft", approvals: ["approvals: []"] }) })
  try {
    const r = gate(root, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /chưa có dòng runs nào/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("workflow draft có approvals + runs đúng vai → vẫn chặn: status phải approved | running", () => {
  const root = project({ [WF]: workflowYaml({ status: "draft", runs: [BA_RUN] }) })
  try {
    const r = gate(root, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /status draft — cần approved \| running/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("đã duyệt + runs mới nhất đúng vai → cho (exit 0), cả status running", () => {
  for (const status of ["approved", "running"]) {
    const root = project({ [WF]: workflowYaml({ status, runs: [BA_RUN] }) })
    try {
      const r = gate(root, call("minipower-agent-business-analyst"))
      assert.equal(r.code, 0, `${status}: ${r.stderr}`)
      assert.equal(r.stderr, "")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
})

test("runs mới nhất là vai khác → chặn, nêu dòng runs mới nhất", () => {
  const root = project({ [WF]: workflowYaml({ status: "running", runs: [BA_RUN, SA_RUN] }) })
  try {
    const r = gate(root, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /dòng runs mới nhất không phải vai business-analyst: .*step 02-design role solution-architect/)
    assert.equal(gate(root, call("minipower-agent-solution-architect")).code, 0, "vai của dòng mới nhất thì cho")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("mới nhất xét trên MỌI workflow: workflow khác có dòng mới hơn của vai khác → chặn", () => {
  const other = workflowYaml({ status: "running", runs: [SA_RUN] }).replace("id: WF-001", "id: WF-002")
  const root = project({ [WF]: workflowYaml({ status: "running", runs: [BA_RUN] }), "workflows/WF-002-khac/workflow.yaml": other })
  try {
    const r = gate(root, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /WF-002-khac\/workflow\.yaml step 02-design role solution-architect/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("workflow:check FAIL → chặn, kèm lỗi workflow:check", () => {
  // runs đúng vai nhưng chạy bước ngoài kế hoạch (luật 1)
  const root = project({ [WF]: workflowYaml({ status: "running", runs: [{ ...BA_RUN, step: "09-khong-co" }] }) })
  try {
    const r = gate(root, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /workflow:check 1 lỗi .*09-khong-co.*chạy ngoài kế hoạch/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("approved nhưng approvals thiếu approved_at → chặn (workflow:check FAIL + approvals chưa đủ)", () => {
  const root = project({ [WF]: workflowYaml({ status: "approved", approvals: ["approvals:", "  - approved_by: ou_AAA", '    content: "x"'], runs: [BA_RUN] }) })
  try {
    const r = gate(root, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /approvals chưa có phần tử đủ approved_by \+ approved_at/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("subagent không phải minipower-agent-* → cho; không có subagent_type (mặc định) → cho", () => {
  const root = project()
  try {
    for (const s of ["general-purpose", "Explore", "minipower-router"]) assert.equal(gate(root, call(s)).code, 0, s)
    const none = JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Agent", tool_input: { prompt: "y" } })
    assert.equal(gate(root, none).code, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("stdin hỏng → chặn (exit 2): không phải JSON · rỗng · thiếu tool_input · subagent_type không phải chuỗi", () => {
  const root = project({ [WF]: workflowYaml({ status: "running", runs: [BA_RUN] }) })
  try {
    for (const stdin of ["{ hỏng", "", JSON.stringify({ tool_name: "Agent" }), JSON.stringify({ tool_input: { subagent_type: 3 } })]) {
      const r = gate(root, stdin)
      assert.equal(r.code, 2, stdin)
      assert.match(r.stderr, /\[workflow-gate\] .*— chặn/, stdin)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("YAML hỏng ở bất kỳ workflow nào → chặn, nêu file", () => {
  const root = project({
    [WF]: workflowYaml({ status: "running", runs: [BA_RUN] }),
    "workflows/WF-002-hong/workflow.yaml": "id: WF-002\nsteps: {a: 1}\n",
  })
  try {
    const r = gate(root, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /đọc không được — không biết dòng runs mới nhất: workflows\/WF-002-hong\/workflow\.yaml/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("dòng runs có at sai khuôn → chặn (không xếp được thứ tự)", () => {
  const root = project({ [WF]: workflowYaml({ status: "running", runs: [{ ...BA_RUN, at: "hôm qua" }] }) })
  try {
    const r = gate(root, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /không xếp được thứ tự: workflows\/WF-001-dat-hang\/workflow\.yaml runs\[0\]/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("giao ∥: nhiều dòng runs cùng thời điểm mới nhất → mỗi vai trong số đó được gọi; vai khác thì không", () => {
  const same = { ...SA_RUN, at: BA_RUN.at }
  const root = project({ [WF]: workflowYaml({ status: "running", runs: [BA_RUN, same] }) })
  try {
    assert.equal(gate(root, call("minipower-agent-business-analyst")).code, 0)
    assert.equal(gate(root, call("minipower-agent-solution-architect")).code, 0)
    assert.equal(gate(root, call("minipower-agent-devsecops")).code, 2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("minipower-agent-{vai lạ} → chặn, liệt kê vai có thật", () => {
  const r = checkWorkflowGate("minipower-agent-ceo", tmpdir())
  assert.equal(r.action, "block")
  assert.match(r.message, /vai "ceo" không có trong rules\.json → roles \(.*business-analyst/)
})

test("subagentFromClaudeInput — tách subagent_type, lỗi rõ khi stdin hỏng", () => {
  assert.deepEqual(subagentFromClaudeInput(call("minipower-agent-support")), { subagent: "minipower-agent-support", caller: undefined })
  assert.deepEqual(subagentFromClaudeInput(JSON.stringify({ tool_input: {} })), { subagent: undefined, caller: undefined })
  assert.match(subagentFromClaudeInput("nope").error, /không phải JSON/)
  assert.match(subagentFromClaudeInput("[]").error, /không phải object JSON/)
})

// ── Đợt 4 sửa theo bằng chứng chạy thật + review (4.R) ───────────────────────

/** Lần gọi tool Agent do một subagent thực hiện — Claude Code gửi thêm `agent_type` / `agent_id`. */
const callBy = (caller, subagent_type) =>
  JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Agent", agent_type: caller, agent_id: "a1", tool_input: { subagent_type, prompt: "y" } })

test("agent vai (agent_type = minipower-agent-*) gọi Agent / Task → chặn bất kể workflow; subagent khác gọi → theo luật thường", () => {
  const root = project({ [WF]: workflowYaml({ status: "running", runs: [BA_RUN] }) })
  try {
    assert.equal(gate(root, call("minipower-agent-business-analyst")).code, 0, "tiền đề: workflow cho BA chạy")
    for (const target of ["minipower-agent-business-analyst", "general-purpose", undefined]) {
      const r = gate(root, callBy("minipower-agent-quality-control", target))
      assert.equal(r.code, 2, String(target))
      assert.match(r.stderr, /CHẶN minipower-agent-quality-control gọi .* — agent vai không gọi agent khác/)
    }
    const task = JSON.stringify({ tool_name: "Task", agent_type: "minipower-agent-business-analyst", tool_input: { subagent_type: "Explore" } })
    assert.equal(gate(root, task).code, 2, "tool tên cũ Task cũng chặn")
    assert.equal(gate(root, callBy("general-purpose", "Explore")).code, 0, "subagent ngoài minipower gọi agent ngoài minipower → cho")
    assert.equal(gate(root, callBy(3, "Explore")).code, 2, "agent_type sai kiểu → chặn")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("thư mục rỗng (không có gì của minipower, cài kiểu plugin): Agent gọi general-purpose → 0", () => {
  const empty = mkdtempSync(join(tmpdir(), "mp-wfgate-empty-"))
  try {
    assert.equal(gate(empty, call("general-purpose")).code, 0)
    assert.equal(gate(empty, JSON.stringify({ tool_name: "Agent", tool_input: { prompt: "y" } })).code, 0, "subagent mặc định")
  } finally {
    rmSync(empty, { recursive: true, force: true })
  }
})

test("runs sai kiểu (map, không phải danh sách) ở BẤT KỲ workflow nào → chặn, nêu file", () => {
  const root = project({
    [WF]: workflowYaml({ status: "running", runs: [BA_RUN] }),
    "workflows/WF-002-khac/workflow.yaml": workflowYaml({ status: "running" })
      .replace("id: WF-001", "id: WF-002")
      .replace("runs: []", 'runs:\n  step: 02-design\n  role: solution-architect\n  at: "2026-11-29T12:00:00+07:00"'),
  })
  try {
    const r = gate(root, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /runs không phải danh sách — .*workflows\/WF-002-khac\/workflow\.yaml/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("dòng runs ở tương lai → chặn mọi vai, nêu dòng; workflow:check cũng FAIL luật 8", () => {
  const future = { ...BA_RUN, at: "2099-01-01T00:00:00Z" }
  const root = project({ [WF]: workflowYaml({ status: "running", runs: [future, SA_RUN] }) })
  try {
    for (const who of ["minipower-agent-business-analyst", "minipower-agent-solution-architect"]) {
      const r = gate(root, call(who))
      assert.equal(r.code, 2, who)
      assert.match(r.stderr, /dòng runs ở tương lai .*runs\[0\] at 2099-01-01T00:00:00Z/)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("bước của dòng runs mới nhất đã done / skipped → chặn", () => {
  for (const status of ["done", "skipped"]) {
    const text = workflowYaml({ status: "running", runs: [BA_RUN] })
      .replace("  - id: 01-requirements\n    owner: business-analyst\n    gate: none\n    status: todo", `  - id: 01-requirements\n    owner: business-analyst\n    gate: none\n    status: ${status}${status === "skipped" ? "\n    skip_reason: bỏ" : ""}`)
    const root = project({ [WF]: text })
    try {
      const r = gate(root, call("minipower-agent-business-analyst"))
      assert.equal(r.code, 2, status)
      assert.match(r.stderr, new RegExp(`bước 01-requirements đã ${status}`))
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
})

test("hai workflow trùng id (bản chép kèm approvals chép) → chặn qua workflow:check luật 9", () => {
  const root = project({
    [WF]: workflowYaml({ status: "running" }),
    "workflows/WF-001-chep/workflow.yaml": workflowYaml({ status: "running", runs: [SA_RUN] }),
  })
  try {
    const r = gate(root, call("minipower-agent-solution-architect"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /id "WF-001" trùng với workflows\/WF-001-dat-hang\/workflow\.yaml/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── WRK-005 task #8 — bằng chứng là điều kiện của lần gọi kế, không chỉ của lệnh workflow:check ──

test("bước done thiếu bằng chứng (luật 10) → chặn lần gọi agent vai KẾ; thiếu file bước (luật 14/15) → cũng chặn", () => {
  const text = workflowYaml({ status: "running", runs: [BA_RUN, SA_RUN] }).replace(
    "  - id: 01-requirements\n    owner: business-analyst\n    gate: none\n    status: todo",
    "  - id: 01-requirements\n    owner: business-analyst\n    gate: none\n    status: done",
  )
  const dir = "workflows/WF-001-dat-hang"
  const empty = project({ [WF]: text })
  try {
    // tiền đề: đủ bằng chứng thì vai của dòng runs mới nhất (SA) được gọi
    assert.equal(gate(empty, call("minipower-agent-solution-architect")).code, 0)
    writeFileSync(join(empty, ...`${dir}/01-requirements.md`.split("/")), "# 01\n\n## Bằng chứng\n")
    const r = gate(empty, call("minipower-agent-solution-architect"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /workflow:check 1 lỗi .*01-requirements.*"## Bằng chứng" có nội dung/)
  } finally {
    rmSync(empty, { recursive: true, force: true })
  }

  const noFile = project({ [WF]: workflowYaml({ status: "running", runs: [BA_RUN] }) })
  try {
    assert.equal(gate(noFile, call("minipower-agent-business-analyst")).code, 0, "tiền đề: đủ file bước thì cho")
    rmSync(join(noFile, ...`${dir}/03-selfcheck.md`.split("/")))
    const r = gate(noFile, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /3 file bước NN-\*\.md .* có 4 bước — thiếu 03-selfcheck\.md/)
  } finally {
    rmSync(noFile, { recursive: true, force: true })
  }
})

test("kế hoạch thiếu bước NN-selfcheck / NN-evident (luật 13) → chặn ngay lần gọi agent vai đầu tiên", () => {
  const text = workflowYaml({ status: "running", runs: [BA_RUN] })
    .replace("  - id: 03-selfcheck\n    owner: project-manager\n    gate: none\n    status: todo\n", "")
    .replace("  - id: 04-evident\n    owner: project-manager\n    gate: none\n    status: todo\n", "")
  const root = project({ [WF]: text })
  try {
    const r = gate(root, call("minipower-agent-business-analyst"))
    assert.equal(r.code, 2)
    assert.match(r.stderr, /thiếu bước NN-selfcheck/)
    assert.match(r.stderr, /thiếu bước NN-evident/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("checkCaller — chỉ chặn khi người gọi là minipower-agent-*", () => {
  assert.equal(checkCaller(undefined, "minipower-agent-support").action, "allow", "agent chính")
  assert.equal(checkCaller("general-purpose", "Explore").action, "allow")
  assert.equal(checkCaller("minipower-agent-support", "general-purpose").action, "block")
  assert.deepEqual(subagentFromClaudeInput(callBy("minipower-agent-support", "Explore")), { subagent: "Explore", caller: "minipower-agent-support" })
})
