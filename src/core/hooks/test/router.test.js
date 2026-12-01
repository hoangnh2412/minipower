/**
 * Golden test — dispatcher + init (ADR-020 việc #5 · ADR-037 E5).
 *
 * Bảng chế độ trong minipower-router là vùng **generated** (`gen:check`).
 * Init CLI / schema profile sống ở lá init + TPL + skeleton INIT.md.
 */

import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { PROFILE_VERSION } from "../lib/profile-guard.js"
import { CORE, SKILLS_DIR } from "../lib/skill-catalog.js"

const ROUTER = readFileSync(join(SKILLS_DIR, "minipower-router", "SKILL.md"), "utf8")
const INIT = readFileSync(join(SKILLS_DIR, "minipower-router-init", "SKILL.md"), "utf8")
const INIT_MD = readFileSync(join(CORE, "project-skeleton", "INIT.md"), "utf8")
const PROFILE_TPL = readFileSync(join(CORE, "templates", "TPL-agent-profile.md"), "utf8")
const HUB = `${ROUTER}\n${INIT}\n${INIT_MD}\n${PROFILE_TPL}`

test("router — bốn mặt provider được hỏi (init, ADR-033)", () => {
  for (const face of ["docs_provider", "tasks_provider", "chat_provider", "code_provider"]) {
    assert.match(HUB, new RegExp(face), `init chưa hỏi ${face}`)
  }
  assert.match(HUB, /profile\.user\.json/)
  assert.match(HUB, /tasks_provider=none|`none`/)
})

test("router — số hiệu schema profile khớp code (không hứa v cũ)", () => {
  assert.match(
    HUB,
    new RegExp(`v${PROFILE_VERSION}`),
    `router phải nói schema v${PROFILE_VERSION} — khớp PROFILE_VERSION`,
  )
})

test("router — QĐ-2: nói rõ copy đủ khung, không cắt folder theo chế độ", () => {
  assert.match(HUB, /đủ khung ở mọi chế độ|đủ.*7 folder|Copy đủ khung/i)
  assert.match(HUB, /không.*cắt|KHÔNG.*cắt/i, "phải nói rõ không cắt folder theo chế độ")
})

test("router — có luồng init vào repo đã có sẵn (việc #5)", () => {
  // CLI idempotent + skeleton INIT/TPL mô tả archive + doc-debt
  assert.match(INIT, /minipower init/i)
  assert.match(HUB, /assets\/archive/, "repo có sẵn: tài liệu cũ vào assets/archive")
  assert.match(HUB, /doc-debt/, "repo có sẵn: phải ghi sổ nợ")
})

test("router — mọi anchor nội bộ trỏ tới heading có thật", () => {
  const slug = (h) =>
    h
      .trim()
      .toLowerCase()
      .replace(/[`*]/g, "")
      .replace(/[()[\]{}.,:;!?/\\]/g, "")
      .replace(/ /g, "-")

  const headings = new Set()
  for (const m of ROUTER.matchAll(/^#{1,6}\s+(.+)$/gm)) headings.add(slug(m[1]))

  const anchors = [...ROUTER.matchAll(/\]\(#([^)]+)\)/g)].map((m) => m[1])
  // Có thể 0 nếu dispatcher chỉ trỏ file ngoài; khi có thì phải khớp heading
  for (const a of anchors) {
    assert.ok(headings.has(a), `anchor gãy: #${a}`)
  }
})

// ─── ADR-047 đợt 4 (task 4.5) — router gợi ý agent ─────────────────────────────

import { AGENT_SHARED_PREFIXES, ROLES, agentForSkill, roleSkillNames } from "../lib/rules.js"
import { listLeafSkills } from "../lib/skill-catalog.js"
import { AGENT_INTENT_RULES, suggestAgent } from "../../lib/intent-dispatch.js"

test("agentForSkill — một vai · nhiều vai · dùng chung (agent chính) · không vai nào", () => {
  assert.deepEqual(agentForSkill("minipower-analyze-srs"), { agents: ["business-analyst"], label: "minipower-agent-business-analyst" })
  const multi = agentForSkill("minipower-ops-incident")
  assert.deepEqual(multi.agents, ["devsecops", "support"])
  assert.match(multi.label, /^nhiều vai: minipower-agent-devsecops · minipower-agent-support$/)
  for (const n of ["minipower-router", "minipower-router-plan"]) assert.deepEqual(agentForSkill(n), { agents: [], label: "agent chính" })
  assert.deepEqual(agentForSkill("minipower-toolbox-skill-author").agents, [])
  assert.match(agentForSkill("minipower-toolbox-skill-author").label, /không thuộc vai nào/)
})

test("agentForSkill — mọi lá trong catalog: agents ≡ đúng các vai có lá đó trong roles[].skills hoặc skills_optional", () => {
  for (const { name } of listLeafSkills()) {
    const shared = AGENT_SHARED_PREFIXES.some((p) => name.startsWith(p))
    const want = shared ? [] : ROLES.filter((r) => roleSkillNames(r).includes(name)).map((r) => r.id)
    assert.deepEqual(agentForSkill(name).agents, want, name)
  }
  // lá kênh chỉ còn ở skills_optional (ADR-047 QĐ-10) — router vẫn gợi ý đúng vai có lá đó
  assert.deepEqual(agentForSkill("minipower-tasks-openproject").agents, ["project-manager", "support"])
  assert.deepEqual(agentForSkill("minipower-meeting-note"), { agents: [], label: "agent chính" }, "lá dùng chung mọi vai")
})

/** 12 intent mẫu — mỗi vai ≥ 1 (tiêu chí task 4.5). */
const SAMPLES = [
  ["viết SRS module ORD", "business-analyst"],
  ["dựng API .NET cho module đơn hàng", "backend-developer"],
  ["làm báo giá cho khách", "presales"],
  ["viết test tự động cho luồng đặt hàng", "quality-control"],
  ["deploy bản 1.2 lên staging", "devsecops"],
  ["trả lời ticket khách về lỗi đăng nhập", "support"],
  ["lập kế hoạch dự án quý 1", "project-manager"],
  ["thiết kế kiến trúc hệ thống hoá đơn", "solution-architect"],
  ["làm màn hình React danh sách nhân viên", "frontend-developer"],
  ["vẽ prototype màn đăng nhập", "designer"],
  ["làm app mobile chấm công", "mobile-developer"],
  ["dựng pipeline dữ liệu doanh thu", "data-engineer"],
]

test("router gợi ý đúng agent cho 12 intent mẫu (mỗi vai ≥ 1); vai khung → 'chưa có skill — agent khung'", () => {
  const frame = new Set(ROLES.filter((r) => r.skills.length === 0).map((r) => r.id))
  assert.deepEqual([...frame].sort(), ["data-engineer", "mobile-developer"], "tiền đề: hai vai khung (designer đã có skill thật — ADR-048)")
  for (const [prompt, role] of SAMPLES) {
    const s = suggestAgent(prompt)
    assert.ok(s, `không gợi ý được: ${prompt}`)
    assert.deepEqual(s.agents, [role], `${prompt} → ${s.agents.join(",")} (${s.label})`)
    if (frame.has(role)) {
      assert.equal(s.skill, null, `${prompt}: vai khung không có lá`)
      assert.match(s.label, /chưa có skill — agent khung/)
    } else if (s.skill) {
      assert.equal(s.label, `minipower-agent-${role}`)
    }
  }
  assert.deepEqual([...new Set(SAMPLES.map(([, r]) => r))].sort(), ROLES.map((r) => r.id).sort(), "mỗi vai ≥ 1 intent mẫu")
})

test("suggestAgent — lá nhiều vai trả danh sách · lá dùng chung → agent chính · không khớp → null", () => {
  assert.deepEqual(suggestAgent("ghi postmortem incident").agents, ["devsecops", "support"])
  assert.deepEqual(suggestAgent("lập plan cho việc này"), { skill: "minipower-router-plan", agents: [], label: "agent chính" })
  assert.equal(suggestAgent("hôm nay ăn gì"), null)
  // khoá dài thắng giữa hai bảng: "pipeline dữ liệu" (vai data) dài hơn "pipeline" (lá vcs-gitlab)
  assert.equal(suggestAgent("sửa pipeline dữ liệu").skill, null)
  assert.equal(suggestAgent("sửa pipeline gitlab").skill, "minipower-vcs-gitlab")
})

test("router — biên bản họp → minipower-meeting-note, lá dùng chung → agent chính (ADR-047 đợt 6, task 6.1)", async () => {
  const { matchIntent } = await import("../../lib/intent-dispatch.js")
  for (const prompt of ["ghi biên bản họp kickoff với khách", "Ghi biên bản sprint review", "viết meeting note buổi steering", "chốt nội dung họp hôm nay"]) {
    assert.equal(matchIntent(prompt), "minipower-meeting-note", prompt)
    assert.deepEqual(suggestAgent(prompt), { skill: "minipower-meeting-note", agents: [], label: "agent chính" }, prompt)
  }
})

test("AGENT_INTENT_RULES — vai có thật; vai khung không có lá; khoá không trùng INTENT_RULES", async () => {
  const { INTENT_RULES } = await import("../../lib/intent-dispatch.js")
  const keys = new Set(INTENT_RULES.flatMap((r) => r.keys))
  for (const r of AGENT_INTENT_RULES) {
    assert.ok(ROLES.some((x) => x.id === r.role), `vai lạ: ${r.role}`)
    for (const k of r.keys) {
      assert.ok(!keys.has(k), `khoá "${k}" trùng INTENT_RULES`)
      assert.ok(k.length > 2, `khoá quá ngắn: ${k}`)
    }
  }
})

test("router SKILL — bảng lá → agent sinh từ rules.json (vùng generated), mỗi agent một dòng + agent chính", () => {
  const m = /<!-- BEGIN generated: router-agents [^\n]*-->\n([\s\S]*?)\n<!-- END generated: router-agents -->/.exec(ROUTER)
  assert.ok(m, "thiếu vùng generated router-agents")
  for (const r of ROLES) assert.match(m[1], new RegExp(`^\| \`${r.name}\` \|`, "m"), `thiếu dòng ${r.name}`)
  assert.match(m[1], /^\| agent chính \| `minipower-router\*`/m)
  assert.match(m[1], /`minipower-agent-designer` \| `minipower-design-prototype-react` \|/)
})

test("router SKILL — lời triết lý mới: agent vai không gọi agent khác, chuyển bước qua agent chính; bỏ chữ cũ + chữ pack", () => {
  assert.doesNotMatch(ROUTER, /agent\s+bàn giao\s+(cho\s+)?agent/i) // chữ cũ còn canh toàn repo ở A12
  assert.match(ROUTER, /agent vai không gọi agent khác[;,] chuyển bước qua agent chính theo workflow đã duyệt/i)
  assert.doesNotMatch(ROUTER.split("---")[1], /\bpack\b/, "description không còn chữ pack")
  assert.match(ROUTER, /workflow-gate/)
})
