/**
 * ADR-047 task 4.4 — `workflow:check`: mỗi luật 1–9 ra đúng một FAIL đúng loại trên fixture,
 * fixture sạch exit 0, thiếu `content` chỉ cảnh báo, YAML hỏng FAIL rõ. Kèm canh lá router-plan
 * ghi kế hoạch ra `workflow.yaml` (không còn "sống trên chat").
 */
import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

import { FUTURE_SKEW_MS, checkFile, ROLE_IDS, toTime } from "../lib/workflow-check.js"
import { CORE, SKILLS_DIR } from "../lib/skill-catalog.js"

const BIN = fileURLToPath(new URL("../bin/workflow-check.js", import.meta.url))

const CLEAN = `# fixture sạch — mọi luật đạt
id: WF-007
type: feature
title: "Duyệt hồ sơ 2 cấp"
module: HSO
feature: duyet-ho-so
status: running
approvals:
  - approved_by: ou_AAA
    approved_at: 2026-10-29T10:30:00+07:00
    content: "Duyệt kế hoạch WF-007 v1.0: 4 bước"
    source: chat
    evidence: MTG-2026-10-29-01
steps:
  - id: 01-requirements
    name: requirements
    owner: business-analyst
    inputs: ["docs/_shared/brd/ mục HSO"]
    acceptance:
      - "mỗi FR có ≥ 1 AC Given/When/Then"
      - docgraph:check 0 WARN cho HSO
    gate: none
    status: done
  - id: 02-review
    name: review
    owner: business-analyst
    gate: review
    status: done
    approvals:
      - approved_by: ou_CCC
        approved_at: 2026-11-03T16:00:00+07:00
        content: "Đạt — review fr.md v1.2; góp ý phải sửa QC#2 đã xử lý"
  - id: 03-design
    name: design
    owner: solution-architect
    gate: none
    status: skipped
    skip_reason: "dùng lại SAD hiện có"
  - id: 04-deliver-deploy
    name: deliver-deploy
    owner: devsecops
    gate: production
    status: doing
    approvals:
      - approved_by: ou_PPP
        approved_at: 2026-11-04T09:00:00+07:00
        content: "Cho triển khai production"
runs:
  - step: 01-requirements
    role: business-analyst
    at: 2026-10-29T11:00:00+07:00
  - step: 02-review
    role: business-analyst
    at: 2026-11-03T10:00:00+07:00
  - step: 04-deliver-deploy
    role: devsecops
    at: 2026-11-04T10:00:00+07:00
`

/** Thay đúng một chỗ — fixture hỏng đúng một điều. */
function mutate(from, to) {
  assert.equal(CLEAN.split(from).length, 2, `fixture: "${from}" phải xuất hiện đúng một lần`)
  return CLEAN.replace(from, to)
}

const DONE_STEPS = ["01-requirements", "02-review"]
const EVIDENCE = "# Bước\n\n## Bằng chứng\n\n- docs/ord/fr.md: thêm ORD-FR-001..003\n"

/** File bước kèm bằng chứng cho hai bước `done` của CLEAN (luật 10). */
function writeEvidence(dir) {
  for (const id of DONE_STEPS) writeFileSync(join(dir, `${id}.md`), EVIDENCE, "utf8")
}

function withFile(text, fn, name = "workflow.yaml") {
  const dir = mkdtempSync(join(tmpdir(), "wf-check-"))
  try {
    const p = join(dir, name)
    writeFileSync(p, text, "utf8")
    writeEvidence(dir)
    return fn(p, dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const check = (text) => withFile(text, (p) => checkFile(p))
const run = (args, cwd) => spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: "utf8" })

const RUN_1 = "  - step: 01-requirements\n    role: business-analyst\n    at: 2026-10-29T11:00:00+07:00\n"
const STEP_2_APPROVALS =
  "    approvals:\n      - approved_by: ou_CCC\n        approved_at: 2026-11-03T16:00:00+07:00\n" +
  '        content: "Đạt — review fr.md v1.2; góp ý phải sửa QC#2 đã xử lý"\n'
const STEP_4_APPROVALS =
  "    approvals:\n      - approved_by: ou_PPP\n        approved_at: 2026-11-04T09:00:00+07:00\n" +
  '        content: "Cho triển khai production"\n'
const WF_APPROVALS =
  "approvals:\n  - approved_by: ou_AAA\n    approved_at: 2026-10-29T10:30:00+07:00\n" +
  '    content: "Duyệt kế hoạch WF-007 v1.0: 4 bước"\n    source: chat\n    evidence: MTG-2026-10-29-01\n'

const CASES = [
  [1, "runs[].step không có trong steps", mutate(RUN_1, RUN_1.replace("01-requirements", "09-ngoai-ke-hoach"))],
  [2, "runs[].role khác owner", mutate(RUN_1, RUN_1.replace("role: business-analyst", "role: backend-developer"))],
  [3, "có runs mà workflow chưa có approvals", mutate(WF_APPROVALS, "approvals: []\n")],
  [3, "approvals thiếu approved_at", mutate("    approved_at: 2026-10-29T10:30:00+07:00\n", "")],
  [3, "status approved, chưa chạy, chưa duyệt",
    mutate(WF_APPROVALS, "approvals: []\n").replace("status: running", "status: approved").replace(/\nruns:\n[\s\S]*$/, "\nruns: []\n")],
  [4, "runs[].at sớm hơn approved_at", mutate("at: 2026-10-29T11:00:00+07:00", "at: 2026-10-29T09:00:00+07:00")],
  [5, "bước review done thiếu approvals", mutate(STEP_2_APPROVALS, "")],
  [6, "bước production có runs, chưa duyệt", mutate(STEP_4_APPROVALS, "")],
  [6, "bước production chạy trước khi duyệt", mutate("at: 2026-11-04T10:00:00+07:00", "at: 2026-11-04T08:00:00+07:00")],
  [7, "owner không phải id vai", mutate("owner: solution-architect", "owner: dba")],
  [7, "stopped thiếu stop_reason", mutate("status: running", "status: stopped")],
  [7, "skipped thiếu skip_reason", mutate('    skip_reason: "dùng lại SAD hiện có"\n', "")],
  [7, "thiếu id workflow", mutate("id: WF-007\n", "")],
  [7, "thiếu type", mutate("type: feature\n", "")],
  [7, "bước thiếu id", mutate("  - id: 03-design\n    name: design\n", "  - name: design\n")],
  [7, "bước thiếu owner", mutate("    owner: solution-architect\n", "")],
  [7, "bước thiếu gate", mutate("    gate: none\n    status: skipped", "    status: skipped")],
  [7, "gate ngoài danh sách", mutate("    gate: none\n    status: skipped", "    gate: approval\n    status: skipped")],
  [7, "id bước trùng", mutate("id: 03-design", "id: 01-requirements")],
  [7, "approved_at không có múi giờ", mutate("approved_at: 2026-10-29T10:30:00+07:00", "approved_at: 2026-10-29")],
]

test("fixture sạch — 0 lỗi, 0 cảnh báo; owner đọc từ rules.json", () => {
  const r = check(CLEAN)
  assert.deepEqual(r.fails, [])
  assert.deepEqual(r.warns, [])
  for (const owner of ["business-analyst", "solution-architect", "devsecops"]) assert.ok(ROLE_IDS.includes(owner))
})

for (const [rule, name, text] of CASES) {
  test(`luật ${rule} — ${name} → đúng một FAIL loại ${rule}`, () => {
    const r = check(text)
    assert.equal(r.fails.length, 1, `cần đúng 1 FAIL, có: ${JSON.stringify(r.fails)}`)
    assert.equal(r.fails[0].rule, rule, r.fails[0].message)
  })
}

test("thiếu content → không FAIL, có cảnh báo; CLI exit 0", () => {
  const text = mutate('    content: "Duyệt kế hoạch WF-007 v1.0: 4 bước"\n', "")
  const r = check(text)
  assert.deepEqual(r.fails, [])
  assert.equal(r.warns.length, 1)
  assert.match(r.warns[0].message, /content/)
  withFile(text, (p, dir) => {
    const out = run(["workflow.yaml"], dir)
    assert.equal(out.status, 0, out.stdout + out.stderr)
    assert.match(out.stdout, /^workflow\.yaml: cảnh báo — approvals\[0\] thiếu content/m)
  })
})

test("YAML hỏng → FAIL parse có số dòng, không bỏ qua file; CLI exit 1", () => {
  for (const [from, to] of [
    ['title: "Duyệt hồ sơ 2 cấp"', 'title: "Duyệt hồ sơ 2 cấp'],
    ["    gate: review\n", "\tgate: review\n"],
    ['    content: "Cho triển khai production"', "    content: |"],
    ["module: HSO\n", "module: HSO\nmodule: ORD\n"],
    ["feature: duyet-ho-so\n", "feature: duyet-ho-so\nghi chú tự do\n"],
  ]) {
    const text = mutate(from, to)
    const r = check(text)
    assert.equal(r.fails.length, 1, `${JSON.stringify(to)}: ${JSON.stringify(r.fails)}`)
    assert.equal(r.fails[0].rule, "parse")
    assert.match(r.fails[0].message, /YAML không đọc được ở dòng \d+/)
  }
  withFile(mutate('title: "Duyệt hồ sơ 2 cấp"', 'title: "Duyệt'), (p, dir) => {
    const out = run(["workflow.yaml"], dir)
    assert.equal(out.status, 1)
    assert.match(out.stdout, /^workflow\.yaml: YAML không đọc được ở dòng 4: thiếu dấu " đóng$/m)
  })
})

test("CLI — mỗi lỗi một dòng `file: lỗi`, exit 1; thư mục quét mọi workflow.yaml; mặc định workflows/", () => {
  const dir = mkdtempSync(join(tmpdir(), "wf-check-"))
  try {
    mkdirSync(join(dir, "workflows", "WF-001-a"), { recursive: true })
    mkdirSync(join(dir, "workflows", "WF-002-b"), { recursive: true })
    writeFileSync(join(dir, "workflows", "WF-001-a", "workflow.yaml"), CLEAN)
    writeFileSync(join(dir, "workflows", "WF-002-b", "workflow.yaml"), CASES[0][2].replace("id: WF-007", "id: WF-008"))
    writeEvidence(join(dir, "workflows", "WF-001-a"))
    writeEvidence(join(dir, "workflows", "WF-002-b"))

    const out = run([], dir)
    assert.equal(out.status, 1, out.stdout + out.stderr)
    const lines = out.stdout.trim().split(/\r?\n/)
    assert.deepEqual(lines.slice(0, -1), [
      'workflows/WF-002-b/workflow.yaml: runs[0]: bước "09-ngoai-ke-hoach" không có trong steps — chạy ngoài kế hoạch',
    ])
    assert.match(lines.at(-1), /2 workflow\.yaml · 1 lỗi · 0 cảnh báo/)

    assert.equal(run(["workflows/WF-001-a"], dir).status, 0)
    assert.equal(run(["workflows/WF-001-a/workflow.yaml"], dir).status, 0)
    assert.equal(run(["khong-co"], dir).status, 1)
    assert.equal(run(["--all"], dir).status, 2, "đối số lạ không bị bỏ qua")
    assert.equal(run(["a", "b"], dir).status, 2)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("TPL-workflow.yaml — khuôn đọc được, 0 lỗi, 0 cảnh báo", () => {
  const r = checkFile(join(CORE, "templates", "TPL-workflow.yaml"))
  assert.deepEqual(r.fails, [])
  assert.deepEqual(r.warns, [])
})

test("router-plan ghi kế hoạch vào workflow.yaml, chạy workflow:check trước mỗi lần gọi agent vai", () => {
  const skill = readFileSync(join(SKILLS_DIR, "minipower-router-plan", "SKILL.md"), "utf8")
  for (const r of [/workflows\/WF-NNN-slug\/workflow\.yaml/, /TPL-workflow\.yaml/, /workflow:check/, /approved_by/, /approved_at/, /runs/, /memory\/profile\.json/]) {
    assert.match(skill, r)
  }
  assert.doesNotMatch(skill, /sống trên chat/)
  assert.match(readFileSync(join(CORE, "templates", "README.md"), "utf8"), /TPL-workflow\.yaml/)
})

// ── Đợt 4 sửa theo review (4.R): giờ tương lai · trùng id · ngày không có thật · BOM · members.json ──

test("luật 8 — runs[].at ở tương lai quá FUTURE_SKEW_MS → FAIL; trong ngưỡng → không", () => {
  const now = Date.parse("2026-11-04T10:00:00+07:00")
  const late = (min) => new Date(now + min * 60000).toISOString().replace(/\.\d+Z$/, "Z")
  const at = (v) => mutate("at: 2026-11-04T10:00:00+07:00", `at: ${v}`)
  const r = withFile(at(late(FUTURE_SKEW_MS / 60000 + 1)), (p) => checkFile(p, undefined, { now }))
  assert.deepEqual(r.fails.map((f) => f.rule), [8], JSON.stringify(r.fails))
  assert.match(r.fails[0].message, /ở tương lai/)
  const ok = withFile(at(late(FUTURE_SKEW_MS / 60000 - 1)), (p) => checkFile(p, undefined, { now }))
  assert.deepEqual(ok.fails, [], "lệch đồng hồ trong ngưỡng không FAIL")
  assert.equal(FUTURE_SKEW_MS, 5 * 60 * 1000)
})

test("toTime — ngày / giờ không có thật → null (Date.parse tự cuộn 2026-02-31 sang tháng 3)", () => {
  for (const bad of ["2026-02-31T11:00:00+07:00", "2025-02-29T00:00:00Z", "2026-11-30T24:00:00Z", "2026-11-30T10:00:00+25:00", "2026-13-01T00:00:00Z"]) {
    assert.equal(toTime(bad), null, bad)
  }
  assert.equal(toTime("2024-02-29T00:00:00Z"), Date.parse("2024-02-29T00:00:00Z"), "năm nhuận")
  const r = check(mutate("at: 2026-10-29T11:00:00+07:00", "at: 2026-02-31T11:00:00+07:00"))
  assert.ok(r.fails.some((f) => f.rule === 7 && /2026-02-31/.test(f.message)), JSON.stringify(r.fails))
})

test("luật 9 — hai workflow trùng id → FAIL ở cả hai; CLI kiểm một file vẫn so với workflows/", () => {
  const dir = mkdtempSync(join(tmpdir(), "wf-dup-"))
  try {
    for (const d of ["WF-007-a", "WF-007-chep"]) {
      mkdirSync(join(dir, "workflows", d), { recursive: true })
      writeFileSync(join(dir, "workflows", d, "workflow.yaml"), CLEAN)
    }
    const all = run([], dir)
    assert.equal(all.status, 1)
    assert.match(all.stdout, /WF-007-a\/workflow\.yaml: id "WF-007" trùng với workflows\/WF-007-chep\/workflow\.yaml/)
    assert.match(all.stdout, /WF-007-chep\/workflow\.yaml: id "WF-007" trùng với workflows\/WF-007-a\/workflow\.yaml/)
    const one = run(["workflows/WF-007-a/workflow.yaml"], dir)
    assert.equal(one.status, 1, "kiểm một file vẫn thấy bản chép")
    assert.match(one.stdout, /trùng với workflows\/WF-007-chep/)
    assert.doesNotMatch(one.stdout, /^workflows\/WF-007-chep\/workflow\.yaml:/m, "chỉ báo file được kiểm")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("BOM UTF-8 đầu workflow.yaml (Notepad) → đọc được như không có BOM", () => {
  const r = check(`\uFEFF${CLEAN}`)
  assert.deepEqual(r.fails, [])
})

test("approved_by không có trong members.json (khi file có) → cảnh báo, không FAIL; members.json hỏng → cảnh báo", () => {
  const dir = mkdtempSync(join(tmpdir(), "wf-mem-"))
  try {
    mkdirSync(join(dir, "memory", "tasks-config"), { recursive: true })
    const members = join(dir, "memory", "tasks-config", "members.json")
    writeFileSync(join(dir, "workflow.yaml"), CLEAN)
    writeEvidence(dir)
    writeFileSync(members, JSON.stringify({ people: [{ open_id: "ou_AAA" }, { open_id: "ou_CCC" }] }))
    const out = run(["workflow.yaml"], dir)
    assert.equal(out.status, 0, out.stdout)
    assert.match(out.stdout, /cảnh báo — steps\[3\]\.approvals\[0\]\.approved_by "ou_PPP" không có trong memory\/tasks-config\/members\.json/)
    assert.doesNotMatch(out.stdout, /"ou_AAA" không có/)
    writeFileSync(members, "{ hỏng")
    const bad = run(["workflow.yaml"], dir)
    assert.equal(bad.status, 0)
    assert.match(bad.stdout, /members\.json không đọc được/)
    rmSync(members)
    assert.doesNotMatch(run(["workflow.yaml"], dir).stdout, /members\.json/, "chưa có members.json → không so")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("luật 10 — bước done phải có file bước với mục Bằng chứng có nội dung", () => {
  const rule10 = (prepare) =>
    withFile(CLEAN, (p, dir) => {
      prepare(dir)
      return checkFile(p).fails.filter((f) => f.rule === 10)
    })
  assert.deepEqual(rule10(() => {}), [], "đủ bằng chứng thì không lỗi")

  const missing = rule10((dir) => rmSync(join(dir, "01-requirements.md")))
  assert.equal(missing.length, 1)
  assert.match(missing[0].message, /01-requirements.*chưa có file bước/)

  const noHeading = rule10((dir) => writeFileSync(join(dir, "02-review.md"), "# Bước\n\nĐã review xong.\n", "utf8"))
  assert.equal(noHeading.length, 1)
  assert.match(noHeading[0].message, /02-review.*Bằng chứng/)

  const empty = rule10((dir) => writeFileSync(join(dir, "02-review.md"), "## Bằng chứng\n\n## Ghi chú\n\n- x\n", "utf8"))
  assert.equal(empty.length, 1, "mục rỗng không tính là có bằng chứng")
})

test("luật 10 — bước chưa done hoặc skipped không đòi bằng chứng", () => {
  const r = withFile(CLEAN, (p, dir) => {
    for (const id of DONE_STEPS) rmSync(join(dir, id + ".md"))
    return checkFile(p).fails.filter((f) => f.rule === 10)
  })
  assert.equal(r.length, DONE_STEPS.length, "chỉ hai bước done bị đòi, bước todo / doing thì không")
})
