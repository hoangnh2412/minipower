/**
 * 12 vai (ADR-047 QĐ-3) — phần cứng của agent trong `rules.json → roles`.
 *
 * Luật vai nằm trong `roleProblems()` — hàm thuần trên danh sách vai + catalog lá, nên
 * chứng minh được nó FAIL thật bằng vai giả (test cuối file), không chỉ "xanh trên repo thật".
 */

import test from "node:test"
import assert from "node:assert/strict"

import { PROVIDER_KEYS, RULES, ROLE_COMMON_WRITES, ROLES, skillsOptionalProblems } from "../lib/rules.js"
import { listLeafSkills } from "../lib/skill-catalog.js"

const FIELDS = [
  "id",
  "name",
  "title",
  "skills",
  "skills_optional",
  "skills_planned",
  "must_read",
  "writes",
  "reads",
  "inputs",
  "hands_to",
  "review_owns",
  "review_consumes",
  "mcp",
]

/** Mẫu `writes` nhiều vai được ghi chung: đầu vào thô và file bước workflow. */
const SHARED_WRITE = /^(?:assets|workflows)\//

/** Mẫu `role_common_writes` của một vai (`{role}` đã thay) — dùng chung có chủ đích, không tính trùng. */
const commonOf = (id) => new Set(ROLE_COMMON_WRITES.map((p) => p.split("{role}").join(id)))

/**
 * Mọi vi phạm luật vai, mỗi vi phạm một chuỗi `<id>: <lỗi>`.
 * @param {typeof ROLES} roles
 * @param {Set<string>} catalog tên mọi lá trong `src/skills/`
 */
function roleProblems(roles, catalog) {
  const out = []
  const ids = new Set(roles.map((r) => r.id))
  const writer = new Map()
  for (const r of roles) {
    const bad = (msg) => out.push(`${r.id}: ${msg}`)
    for (const f of FIELDS) if (!(f in r)) bad(`thiếu trường ${f}`)
    if (!/^[a-z]+(-[a-z]+)*$/.test(r.id)) bad("id phải kebab-case viết đầy đủ")
    if (r.name !== `minipower-agent-${r.id}`) bad(`name "${r.name}" phải là minipower-agent-${r.id}`)
    for (const s of r.skills || []) {
      if (!catalog.has(s)) bad(`skill "${s}" không có trong catalog`)
      if (CHANNEL.test(s)) bad(`skill kênh "${s}" phải nằm ở skills_optional (cài theo provider — ADR-047 QĐ-10)`)
    }
    for (const s of r.skills_planned || []) {
      if (catalog.has(s)) bad(`skill "${s}" đã có lá thật — chuyển từ skills_planned sang skills`)
    }
    for (const h of r.hands_to || []) if (!ids.has(h)) bad(`hands_to "${h}" không phải id vai`)
    if (!Array.isArray(r.must_read) || !r.must_read.length) bad("must_read phải là danh sách khác rỗng")
    else for (const m of r.must_read || []) if (!/^[\w./-]+\.md#.+$/.test(m)) bad(`must_read "${m}" phải dạng <đường dẫn .md>#<anchor>`)
    const common = commonOf(r.id)
    for (const w of r.writes || []) {
      if (SHARED_WRITE.test(w) || common.has(w)) continue
      if (writer.has(w)) bad(`writes "${w}" trùng với vai ${writer.get(w)}`)
      else writer.set(w, r.id)
    }
  }
  if (ids.size !== roles.length) out.push("id vai trùng")
  return [...out, ...skillsOptionalProblems(roles, catalog)]
}

/** Lá kênh theo nhà cung cấp — `minipower-{tasks|chat|docs|vcs}-{provider}`. */
const CHANNEL = /^minipower-(tasks|chat|docs|vcs)-([a-z0-9]+)$/
/** Mặt của lá kênh → khoá provider trong `memory/profile.json` (`vcs` = mặt `code`). */
const CHANNEL_KEY = { tasks: "tasks_provider", chat: "chat_provider", docs: "docs_provider", vcs: "code_provider" }

const catalog = new Set(listLeafSkills().map((s) => s.name))

test("roles — đúng 12 vai của ADR-047 QĐ-3", () => {
  // khoá có chủ đích: QĐ-3 chốt đúng bộ 12 vai — thêm / bớt vai là đổi quyết định, không phải đổi dữ liệu
  assert.equal(ROLES.length, 12)
  assert.deepEqual(
    ROLES.map((r) => r.id),
    [
      "presales",
      "business-analyst",
      "designer",
      "project-manager",
      "solution-architect",
      "backend-developer",
      "frontend-developer",
      "mobile-developer",
      "data-engineer",
      "quality-control",
      "devsecops",
      "support",
    ],
  )
})

test("roles — luật vai: đủ trường · name · skill có lá thật · hands_to có thật · không trùng writes", () => {
  assert.deepEqual(roleProblems(ROLES, catalog), [])
})

test("roles — luật vai FAIL thật: skill giả, hands_to giả, writes trùng, planned đã có lá", () => {
  const base = ROLES.find((r) => r.id === "business-analyst")
  const fake = [
    { ...base, id: "vai-gia", name: "minipower-agent-vai-gia", skills: ["minipower-fixture-khong-co-that"] },
    {
      ...base,
      id: "vai-gia-hai",
      name: "minipower-agent-sai-ten",
      skills: [],
      skills_planned: ["minipower-analyze-srs"],
      hands_to: ["khong-co-vai-nay"],
      writes: ["docs/_shared/brd/**", "assets/links/**", "memory/open-questions.md"],
    },
    { ...base, id: "vai-gia-ba", name: "minipower-agent-vai-gia-ba", skills: [], writes: ["memory/open-questions.md", "memory/doc-debt.md"] },
    { ...base, id: "vai-gia-bon", name: "minipower-agent-vai-gia-bon", skills: [], writes: [], must_read: [] },
    { ...base, id: "vai-gia-nam", name: "minipower-agent-vai-gia-nam", skills: [], writes: [], must_read: ["contracts/shared-conventions.md"] },
  ]
  const problems = roleProblems([...fake, ...ROLES], catalog)
  const has = (re) => problems.some((p) => re.test(p))
  assert.ok(has(/^vai-gia: skill "minipower-fixture-khong-co-that" không có trong catalog/), JSON.stringify(problems))
  assert.ok(has(/^vai-gia-hai: name/), "phải bắt name lệch id")
  assert.ok(has(/^vai-gia-hai: skill "minipower-analyze-srs" đã có lá thật/), "phải bắt planned đã có lá")
  assert.ok(has(/^vai-gia-hai: hands_to "khong-co-vai-nay"/), "phải bắt hands_to giả")
  assert.ok(has(/writes "docs\/_shared\/brd\/\*\*" trùng/), "phải bắt writes trùng")
  assert.ok(has(/^vai-gia-bon: must_read/), "phải bắt vai không khai must_read")
  assert.ok(has(/^vai-gia-nam: must_read "contracts\/shared-conventions\.md" phải dạng/), "phải bắt must_read thiếu anchor")
  assert.ok(!has(/assets\/links/), "assets/** được nhiều vai ghi chung — không báo")
  assert.ok(!has(/memory\/(?:open-questions|doc-debt)\.md/), "mẫu role_common_writes dùng chung có chủ đích — không báo trùng")
})

test("role_common_writes: vùng ghi mọi vai đều có — memory riêng vai, câu hỏi mở / nợ tài liệu, file review của chính vai", () => {
  assert.deepEqual(ROLE_COMMON_WRITES, [
    "memory/agents/{role}/**",
    "memory/open-questions.md",
    "memory/doc-debt.md",
    "workflows/*/??-review-{role}.md",
  ])
  for (const r of ROLES) {
    for (const w of r.writes) assert.ok(!commonOf(r.id).has(w), `${r.id}: writes "${w}" đã nằm trong role_common_writes — bỏ dòng thừa`)
  }
})

test("roles — PM nắm đầu mục: chỉ project-manager ghi docs/_shared/*/_index.md", () => {
  const owners = ROLES.filter((r) => r.writes.some((w) => w.endsWith("/_index.md"))).map((r) => r.id)
  assert.deepEqual(owners, ["project-manager"])
  const pm = ROLES.find((r) => r.id === "project-manager")
  assert.ok(pm.writes.includes("docs/_shared/*/_index.md"))
})

test("roles — vai khung chưa có skill chuyên môn vẫn có agent, skill dự kiến nằm ở skills_planned", () => {
  for (const id of ["mobile-developer", "data-engineer"]) {
    const r = ROLES.find((x) => x.id === id)
    assert.deepEqual(r.skills, [], `${id}: vai khung chưa có skill thật`)
    assert.ok(r.skills_planned.length > 0, `${id}: phải ghi skill dự kiến`)
  }
})

// ── Skill tuỳ chọn theo provider (ADR-047 QĐ-10 cách 2, đợt 6) ──

test("skills_optional — lá kênh chỉ ở skills_optional, when đúng mặt + provider của tên lá; khoá when thuộc profile_providers", () => {
  const keys = Object.keys(RULES.profile_providers).map((f) => `${f}_provider`)
  assert.deepEqual(PROVIDER_KEYS, keys)
  for (const r of ROLES) {
    for (const o of r.skills_optional) {
      const m = CHANNEL.exec(o.skill)
      assert.ok(m, `${r.id}: ${o.skill} — skills_optional hiện chỉ dành cho lá kênh theo provider`)
      assert.deepEqual(o.when, { [CHANNEL_KEY[m[1]]]: m[2] }, `${r.id}: ${o.skill} cài khi ${CHANNEL_KEY[m[1]]} = ${m[2]}`)
    }
  }
  const channels = [...catalog].filter((n) => CHANNEL.test(n))
  assert.ok(channels.length > 0, "tiền đề: có lá kênh")
  for (const n of channels) {
    assert.ok(ROLES.some((r) => r.skills_optional.some((o) => o.skill === n)), `${n}: không vai nào khai trong skills_optional — không bao giờ được cài`)
  }
})

test("meeting-note — lá có thật, không còn trong skills_planned của vai nào", () => {
  assert.ok(catalog.has("minipower-meeting-note"))
  for (const r of ROLES) assert.ok(!r.skills_planned.includes("minipower-meeting-note"), `${r.id}: bỏ khỏi skills_planned`)
})

test("skills_optional FAIL thật: skill giả · khoá when lạ · giá trị ngoài profile_providers · when rỗng · trùng skills · lá kênh nằm ở skills", () => {
  const base = ROLES.find((r) => r.id === "project-manager")
  const fake = {
    ...base,
    id: "vai-gia",
    name: "minipower-agent-vai-gia",
    writes: [],
    skills: [...base.skills, "minipower-tasks-lark"],
    skills_optional: [
      { skill: "minipower-tasks-khong-co", when: { tasks_provider: "openproject" } },
      { skill: "minipower-tasks-openproject", when: { task_provider: "openproject" } },
      { skill: "minipower-chat-lark", when: { chat_provider: "teams" } },
      { skill: "minipower-docs-outline", when: {} },
      { skill: "minipower-tasks-lark", when: { tasks_provider: "lark" } },
    ],
  }
  const problems = roleProblems([fake], catalog)
  const has = (re) => problems.some((p) => re.test(p))
  assert.ok(has(/skills_optional\[0\]: `minipower-tasks-khong-co` không có trong catalog/), JSON.stringify(problems))
  assert.ok(has(/skills_optional\[1\]: khoá when "task_provider" không phải khoá provider/), "phải bắt khoá when lạ")
  assert.ok(has(/skills_optional\[2\]: chat_provider = "teams" không có trong profile_providers/), "phải bắt giá trị provider lạ")
  assert.ok(has(/skills_optional\[3\]: `when` phải là object khác rỗng/), "phải bắt when rỗng")
  assert.ok(has(/skills_optional\[4\]: `minipower-tasks-lark` trùng với skills/), "phải bắt trùng skills")
  assert.ok(has(/skill kênh "minipower-tasks-lark" phải nằm ở skills_optional/), "phải bắt lá kênh nằm ở skills")
  // không truyền catalog (cách rules.js tự soát khi nạp): chỉ soát dạng, không báo lá không có thật
  assert.ok(!skillsOptionalProblems([fake]).some((p) => /không có trong catalog/.test(p)))
})
