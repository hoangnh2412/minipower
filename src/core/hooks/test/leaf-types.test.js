/**
 * Luật riêng từng loại việc trên cây phẳng `src/skills/` (ADR-047) — thay bảy test canh pack
 * cũ (backend/frontend/ops/toolbox/channel/role/presales). Giữ các invariant không dựa vào
 * manifest pack đã bỏ; luật chung của mọi lá ở minipower-catalog.test.js.
 *
 *  - bảng skill của hub còn lại `src/core/docs/hubs/*.md` (toolbox · work) + `src/core/docs/channels.md`
 *    (skill kênh) + `src/agents/README.md` (skill dùng chung `minipower-router*`) + README agent
 *    `src/agents/minipower-agent-{vai}/README.md` (hub theo vai đã gộp về đây, ADR-047 đợt 4): tên skill
 *    trong bảng là lá có thật, mọi lá có dòng ở ít nhất một bảng — đủ và không thừa (bằng chứng cần
 *    test: bảng backend từng thiếu 2 dòng realtime/troubleshooting nhiều tháng)
 *  - backend/frontend: mọi lá của stack (kể cả lá review dev stack đó) chở con trỏ tới hai luật
 *    cắt ngang convention + architecture
 *  - frontend: tên hậu tố -react · template chỉ dùng placeholder đã khai · mock chỉ trong templates/mock/
 *  - presales: đúng hai lá, không chép đơn giá / bảng MH
 *  - tasks: persona ADR-036 nằm cạnh lá
 */

import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"

import { CORE, SKILLS_DIR, AGENTS_DIR, listLeafSkills, listAgents } from "../lib/skill-catalog.js"

const leaves = listLeafSkills()
const ofType = (type) => leaves.filter((s) => s.type === type).map((s) => s.name)

// Bảng skill nằm ở bốn nơi (ADR-047 đợt 4, chủ repo chốt "gộp theo nhóm"): hub còn giữ (toolbox · work),
// `docs/channels.md` (skill kênh theo nhà cung cấp), `src/agents/README.md` (skill dùng chung của agent
// chính) và README của từng agent (hub theo vai đã gộp về đây). Một lá có thể có dòng ở nhiều bảng
// (lá nhiều vai dùng) — chỉ canh hai chiều đủ / không thừa trên toàn bộ các bảng, không ghép bảng ↔ lá theo tên.
const HUBS_DIR = join(CORE, "docs", "hubs")
const agents = listAgents()
const tableFiles = [
  ...readdirSync(HUBS_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => ({ hub: `hubs/${f}`, path: join(HUBS_DIR, f) })),
  { hub: "docs/channels.md", path: join(CORE, "docs", "channels.md") },
  { hub: "agents/README.md", path: join(AGENTS_DIR, "README.md") },
  ...agents.map((a) => ({ hub: `agents/${a.name}/README.md`, path: join(dirname(a.path), "README.md") })),
]
/** Mọi dòng bảng `| …` của mọi hub + README agent, kèm tên file. */
const hubRows = tableFiles.flatMap(({ hub, path }) =>
  readFileSync(path, "utf8")
    .split(/\r?\n/)
    .filter((l) => l.startsWith("| "))
    .map((row) => ({ hub, row })),
)

test("hub: quét đủ bốn nguồn bảng — hub còn giữ + channels + chỉ mục agent + README của mọi agent", () => {
  assert.deepEqual(
    tableFiles.filter((t) => t.hub.startsWith("hubs/")).map((t) => t.hub).sort(),
    ["hubs/toolbox.md", "hubs/work.md"],
    "hub còn giữ chỉ toolbox + work (chủ repo 2026-11-30) — hub khác gộp vào channels.md / agents/README.md",
  )
  assert.ok(existsSync(join(CORE, "docs", "channels.md")), "thiếu src/core/docs/channels.md")
  assert.ok(agents.length > 0, "không thấy agent nào trong src/agents/")
  assert.equal(tableFiles.filter((t) => t.hub.startsWith("agents/minipower-agent-")).length, agents.length)
})

test("hub: mọi tên skill trong bảng hub là lá có thật, dòng đó link đúng thư mục lá (không thừa)", () => {
  const names = new Set(leaves.map((s) => s.name))
  const bad = []
  for (const { hub, row } of hubRows) {
    const named = row.match(/^\| \*\*(minipower-[a-z0-9-]+)\*\* \|/)
    if (named && !names.has(named[1])) bad.push(`${hub}: **${named[1]}** không phải lá`)
    if (named && !row.includes(`skills/${named[1]}/README.md`)) bad.push(`${hub}: **${named[1]}** không link skills/${named[1]}/README.md`)
    for (const m of row.matchAll(/skills\/(minipower-[a-z0-9-]+)\/README\.md/g)) {
      if (!names.has(m[1])) bad.push(`${hub}: link tới ${m[1]} không phải lá`)
    }
  }
  assert.deepEqual(bad, [])
})

test("hub: mọi lá có một dòng bảng link tới README của nó trong ít nhất một hub / README agent (đủ)", () => {
  const missing = leaves
    .map((s) => s.name)
    .filter((name) => !hubRows.some(({ row }) => row.includes(`skills/${name}/README.md`)))
  assert.deepEqual(missing, [], "lá chưa có dòng trong bảng hub / README agent nào")
})

test("backend/frontend: đủ lá + đủ provider/pattern con (walk không hỏng)", () => {
  assert.ok(ofType("backend").length >= 14, `chỉ thấy ${ofType("backend").length} lá backend — thiếu?`)
  assert.ok(ofType("frontend").length >= 9, `chỉ thấy ${ofType("frontend").length} lá frontend — thiếu?`)
  const variants = (type) =>
    ofType(type).reduce((n, dir) => {
      for (const sub of ["providers", "patterns"]) {
        const d = join(SKILLS_DIR, dir, sub)
        if (existsSync(d)) n += readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).length
      }
      return n
    }, 0)
  assert.ok(variants("backend") >= 20, `chỉ thấy ${variants("backend")} provider backend — walk hỏng?`)
  assert.ok(variants("frontend") >= 2, `chỉ thấy ${variants("frontend")} biến thể frontend — walk hỏng?`)
})

test("frontend: tên theo hệ minipower-frontend-{capability}-react (ADR-022 QĐ-4)", () => {
  for (const dir of ofType("frontend")) {
    assert.match(dir, /^minipower-frontend-[a-z0-9]+(-[a-z0-9]+)*-react$/, `${dir}: thiếu hậu tố -react`)
  }
})

// Hai luật cắt ngang (ADR-029 Điều chỉnh 2026-08-29): mỗi skill lá phải MANG theo con trỏ
// tới convention (viết code thế nào) và architecture (đặt file ở đâu). Minipower không ép
// được agent tuân thủ — nhưng ép được invariant "skill nào cũng chở đủ hai luật", để dù
// skill nào kích hoạt thì luật cũng đi cùng. Không có test, mỗi skill mới lại quên một cái.
const CROSS_CUTTING = [
  { type: "backend", skill: "minipower-backend-convention-dotnet", what: "convention (code trong file viết thế nào)" },
  { type: "backend", skill: "minipower-backend-architecture-dotnet", what: "architecture (file nằm ở đâu, reference thế nào)" },
  { type: "frontend", skill: "minipower-frontend-convention-react", what: "convention (code trong file viết thế nào)" },
  { type: "frontend", skill: "minipower-frontend-architecture-react", what: "architecture (file nằm ở đâu, import thế nào)" },
]

/** Lá cùng stack = loại việc `type` + lá review của dev stack đó (`minipower-review-{type}-developer-…`, ADR-047). */
const ofStack = (type) =>
  leaves.filter((s) => s.type === type || s.name.startsWith(`minipower-review-${type}-developer-`)).map((s) => s.name)

for (const { type, skill, what } of CROSS_CUTTING) {
  test(`${type}: mọi skill lá trỏ tới ${what}`, () => {
    const dirs = ofStack(type)
    assert.ok(dirs.includes(skill), `thiếu chính skill ${skill}`)
    for (const dir of dirs) {
      if (dir === skill) continue // không tự trỏ về mình
      const body = readFileSync(join(SKILLS_DIR, dir, "SKILL.md"), "utf8")
      assert.ok(
        body.includes(`../${skill}/SKILL.md`),
        `${dir}/SKILL.md không trỏ tới ${skill} — agent kích hoạt skill này sẽ không thấy luật ${what}`,
      )
    }
  })
}

// Template là code mẫu thay placeholder rồi dùng — placeholder lạ = agent không biết thay bằng gì.
const PLACEHOLDERS = new Set([
  "Feature", "feature", "FEATURE", "features", "apiPath",
  "Label", "label", "LabelEn", "labelEn", "app", "AppTitle", "kitSpec",
])

function walkFiles(dir) {
  const out = []
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) out.push(...walkFiles(p))
    else out.push(p)
  }
  return out
}

test("frontend: templates chỉ dùng placeholder đã khai trong architecture § Placeholder", () => {
  const unknown = []
  for (const dir of ofType("frontend")) {
    const tplDir = join(SKILLS_DIR, dir, "templates")
    if (!existsSync(tplDir)) continue
    for (const file of walkFiles(tplDir)) {
      const rel = file.slice(SKILLS_DIR.length + 1)
      for (const m of rel.matchAll(/\{([A-Za-z]+)\}/g)) {
        if (!PLACEHOLDERS.has(m[1])) unknown.push(`${rel} (tên file): {${m[1]}}`)
      }
    }
  }
  assert.deepEqual(unknown, [], "placeholder chưa khai")
})

// Mock là nhánh tạm (ADR-040 Điều chỉnh): luồng mặc định thêm feature chỉ dùng call*; dữ liệu giả
// chỉ được nằm trong templates/mock/ để không ai copy nhầm vào feature theo luồng chuẩn.
test("frontend: template ngoài templates/mock/ không chở mock / dữ liệu giả", () => {
  const MOCK_CODE =
    /export\s+(async\s+)?function\s+mock[A-Z]|export\s+const\s+FAKE_|from\s+'[^']*Mock'|from\s+'[^']*\/mocks(\/|')|from\s+'[^']*\.json'/
  const offenders = []
  for (const dir of ofType("frontend")) {
    const tplDir = join(SKILLS_DIR, dir, "templates")
    if (!existsSync(tplDir)) continue
    for (const file of walkFiles(tplDir)) {
      const rel = file.slice(tplDir.length + 1).replace(/\\/g, "/")
      if (rel.startsWith("mock/")) continue
      if (MOCK_CODE.test(readFileSync(file, "utf8"))) offenders.push(`${dir}/templates/${rel}`)
    }
  }
  assert.deepEqual(offenders, [], "template ngoài templates/mock/ đang chở mock / dữ liệu giả")
})

test("presales: đúng hai lá ước lượng + báo giá (ADR-030)", () => {
  assert.deepEqual(ofType("presales"), ["minipower-presales-estimation-ulnl", "minipower-presales-quotation"])
})

test("T10 — estimation không chứa đơn giá", () => {
  const t = readFileSync(join(SKILLS_DIR, "minipower-presales-estimation-ulnl", "SKILL.md"), "utf8")
  assert.doesNotMatch(t, /rate_md|đơn giá MD/i)
})

test("T14 — SKILL.md presales không chép bảng MH / ngưỡng §6", () => {
  for (const dir of ofType("presales")) {
    const t = readFileSync(join(SKILLS_DIR, dir, "SKILL.md"), "utf8")
    assert.doesNotMatch(t, /CN_WEB1/)
    assert.doesNotMatch(t, /&lt; 5 bước/)
  }
})

test("tasks: persona ADR-036 cạnh lá (không qua CLI/registry)", () => {
  for (const p of ["lark", "openproject", "github"]) {
    assert.ok(existsSync(join(SKILLS_DIR, `minipower-tasks-${p}`, "persona.md")), `thiếu persona minipower-tasks-${p}`)
  }
  assert.ok(existsSync(join(CORE, "rules", "l1-l2-l3-tasks.md")))
})
