/**
 * ADR-047 task 4.2 — installer theo agent (QĐ-5: đơn vị cài là agent). Chạy CLI thật vào thư mục
 * tạm: cài 1 vai → 1 thư mục `.agents/…` + 2 file trỏ + đúng số skill (vai + dùng chung) · file trỏ
 * chỉ trỏ `AGENT.md`, không chép thân · sửa tay / link sai → `install --check` FAIL · đổi vai →
 * chỉ đề xuất gỡ, 0 file bị xoá · không biết vai / vai lạ / đối số lạ → dừng, 0 ghi · `all` = mọi vai.
 * Đợt 6 (QĐ-10 cách 2): skill tuỳ chọn cài theo provider trong `memory/profile.json` — không có file → dừng;
 * đổi provider → chỉ đề xuất gỡ; `install --check` FAIL khi lá tuỳ chọn lệch provider. Lá `minipower-meeting-note`
 * cài kèm mọi agent.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { appendFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { agentSkills } from "../lib/install-fragments.js"
import { AGENT_SHARED_PREFIXES, INSTALL_EXCLUDE_PREFIXES, ROLES, roleSkillNames } from "../lib/rules.js"
import { AGENTS_DIR, ROOT, SKILLS_DIR, SRC, frontmatter, listLeafSkills } from "../lib/skill-catalog.js"

const CLI = join(ROOT, "cli", "minipower.mjs")
const CATALOG = listLeafSkills().map((s) => s.name)
const role = (id) => ROLES.find((r) => r.id === id)

function run(args) {
  try {
    return execFileSync(process.execPath, [CLI, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, MINIPOWER_CURSOR_HOME: mkdtempSync(join(tmpdir(), "mp-ia-home-")) },
    })
  } catch (e) {
    e.message = `${e.stderr || ""}${e.stdout || ""}${e.message}`
    throw e
  }
}

/** Provider mặc định của dự án tạm: không mặt nào gọi MCP → không lá tuỳ chọn nào khớp. */
const NO_MCP = { docs_provider: "local", tasks_provider: "none", chat_provider: "none", code_provider: "local" }
/** File `project()` dựng sẵn khi có vai. */
const SEEDED = ["memory/profile.json", "memory/profile.user.json"]

/** Ghi `memory/profile.json` (phần provider — installer chỉ đọc phần này). */
function writeProviders(dir, providers) {
  mkdirSync(join(dir, "memory"), { recursive: true })
  writeFileSync(join(dir, "memory", "profile.json"), JSON.stringify({ version: 3, ...providers }))
}

/** Dự án tạm có `memory/profile.json` (provider) + `memory/profile.user.json` khai `roles` (như sau `init`). */
function project(roles, providers = NO_MCP) {
  const dir = mkdtempSync(join(tmpdir(), "mp-ia-"))
  writeProviders(dir, providers)
  if (roles) writeFileSync(join(dir, "memory", "profile.user.json"), JSON.stringify({ roles }))
  return dir
}

/** Mọi file + link dưới `dir` (không đi vào link) — để chứng minh "0 file bị xoá". */
function tree(dir, rel = "") {
  const out = []
  for (const e of readdirSync(rel ? join(dir, rel) : dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isSymbolicLink() || lstatSync(join(dir, r)).isSymbolicLink()) out.push(r)
    else if (e.isDirectory()) out.push(...tree(dir, r))
    else out.push(r)
  }
  return out
}

test("không lá mồ côi: mọi lá cài được thuộc ≥ 1 vai hoặc khớp agent_shared_prefixes", () => {
  const owned = new Set(ROLES.flatMap(roleSkillNames))
  const shared = (n) => AGENT_SHARED_PREFIXES.some((p) => n.startsWith(p))
  const excluded = (n) => INSTALL_EXCLUDE_PREFIXES.some((p) => n.startsWith(p))
  const orphans = CATALOG.filter((n) => !excluded(n) && !owned.has(n) && !shared(n))
  assert.deepEqual(orphans, [], "lá không vai nào kéo theo sẽ không bao giờ được cài")
  assert.ok(CATALOG.some(shared), "tiền đề: có lá dùng chung")
  assert.ok(CATALOG.filter(shared).every((n) => !ROLES.some((r) => roleSkillNames(r).includes(n))), "lá dùng chung không thuộc riêng vai nào")
})

test("install 1 vai (--client claude): đúng 1 thư mục .agents/ + 2 file trỏ + đúng số skill (vai + dùng chung)", () => {
  const dir = project(["business-analyst"])
  try {
    const out = run(["install", "--client", "claude", "--target", dir])
    const ba = role("business-analyst")
    assert.deepEqual(readdirSync(join(dir, ".agents")), [ba.name])
    const link = join(dir, ".agents", ba.name)
    assert.ok(lstatSync(link).isSymbolicLink(), ".agents/{agent} là link về repo, không chép")
    assert.ok(existsSync(join(link, "AGENT.md")))
    assert.deepEqual(readdirSync(join(dir, ".claude", "agents")), [`${ba.name}.md`])
    assert.deepEqual(readdirSync(join(dir, ".opencode", "agents")), [`${ba.name}.md`], "file trỏ OpenCode sinh cả khi cài client claude")
    const want = agentSkills(ba, CATALOG, NO_MCP).sort()
    assert.deepEqual(readdirSync(join(dir, ".claude", "skills")).sort(), want)
    const own = ba.skills.filter((n) => !INSTALL_EXCLUDE_PREFIXES.some((p) => n.startsWith(p)))
    const shared = CATALOG.filter((n) => AGENT_SHARED_PREFIXES.some((p) => n.startsWith(p)))
    assert.equal(want.length, new Set([...own, ...shared]).size, "số skill = skill của vai + dùng chung")
    assert.ok(existsSync(join(dir, ".minipower", "core", "hooks", "bin", "role-write-guard.js")), "hook settings chạy qua .minipower/core")
    const settings = JSON.parse(readFileSync(join(dir, ".claude", "settings.json"), "utf8"))
    const guard = settings.hooks.PreToolUse.filter((g) => g.hooks.some((h) => h.command.includes("/role-write-guard.js")))
    assert.deepEqual(guard.map((g) => g.matcher), ["Write|Edit|MultiEdit|NotebookEdit"], "role-write-guard là hook settings, đúng một bản")
    assert.match(out, /Agent: business-analyst \(vai trong memory\/profile\.user\.json\)/)
    assert.match(run(["install", "--check", "--target", dir]), /1 agent: link \.agents\/ đúng, file trỏ khớp từng byte/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// WRK-005 task #2 — bản cài tự khai version. Task #1 đã mất một lượt đo chỉ để loại giả thuyết
// "bản cài cũ"; `.minipower/VERSION` biến câu hỏi đó thành một lệnh đọc file.
test("install ghi .minipower/VERSION khớp plugin.json; sửa tay hoặc xoá → --check FAIL", () => {
  const dir = project(["business-analyst"])
  try {
    run(["install", "--client", "claude", "--target", dir])
    const p = join(dir, ".minipower", "VERSION")
    const want = JSON.parse(readFileSync(join(SRC, ".claude-plugin", "plugin.json"), "utf8")).version
    assert.equal(readFileSync(p, "utf8").trim(), want, "VERSION = version của plugin.json")
    assert.match(run(["install", "--check", "--target", dir]), new RegExp(`VERSION ${want.replace(/\./g, "\\.")}`))

    writeFileSync(p, "1.0.0\n")
    assert.throws(
      () => run(["install", "--check", "--target", dir]),
      /FAIL \.minipower\/VERSION: ghi 1\.0\.0, bản đang cài là /,
      "VERSION lệch → FAIL, nêu cả hai số",
    )

    unlinkSync(p)
    assert.throws(() => run(["install", "--check", "--target", dir]), /FAIL \.minipower\/VERSION: thiếu/)

    run(["install", "--client", "claude", "--target", dir])
    assert.equal(readFileSync(p, "utf8").trim(), want, "cài lại thì VERSION về đúng")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("file trỏ: dòng trỏ AGENT.md + ghi chú máy sinh, trường riêng từng client, không chép thân AGENT.md", () => {
  const dir = project(["business-analyst"])
  try {
    run(["install", "--client", "opencode", "--target", dir])
    const ba = role("business-analyst")
    const agentMd = readFileSync(join(AGENTS_DIR, ba.name, "AGENT.md"), "utf8")
    const body = agentMd.replace(/^---[\s\S]*?\n---\n/, "")
    const pointer = `Trước mọi việc, đọc và làm theo \`.agents/${ba.name}/AGENT.md\`.`
    const claude = readFileSync(join(dir, ".claude", "agents", `${ba.name}.md`), "utf8")
    const opencode = readFileSync(join(dir, ".opencode", "agents", `${ba.name}.md`), "utf8")
    for (const f of [claude, opencode]) {
      assert.ok(f.includes(pointer), "có dòng trỏ")
      assert.match(f, /Sinh bởi `minipower install` — không sửa tay; `install --check` báo lệch/)
      for (const h of body.split("\n").filter((l) => l.startsWith("## "))) assert.ok(!f.includes(h), `không chép thân AGENT.md (${h})`)
      assert.ok(f.length < agentMd.length / 2, "file trỏ ngắn hơn hẳn AGENT.md")
    }
    assert.match(claude, new RegExp(`^name: ${ba.name}$`, "m"))
    assert.match(claude, /^description: "Trợ lý cho người giữ vai Business Analyst/m)
    // chủ repo chốt (nhật ký 4.2): không nạp sẵn skill — trường `skills` nạp toàn văn mọi skill mỗi lần gọi
    assert.doesNotMatch(claude, /^skills:/m, "file trỏ Claude không có trường skills")
    for (const s of agentSkills(ba, CATALOG, NO_MCP)) assert.ok(!claude.includes(s), `file trỏ không kê skill ${s}`)
    assert.deepEqual(
      claude.split("\n---")[0].split("\n").filter((l) => /^[a-zA-Z]/.test(l)).map((l) => l.split(":")[0]),
      ["name", "description", "disallowedTools"],
      "frontmatter đúng ba trường: name · description · disallowedTools",
    )
    assert.match(claude, /^disallowedTools:\n {2}- Agent$/m)
    // Claude Code 2.1.319 không chạy hook khai trong frontmatter agent (chạy thật 2026-11-30) —
    // role-write-guard ở .claude/settings.json, nhận vai qua agent_type
    assert.doesNotMatch(claude, /^hooks:|PreToolUse|role-write-guard/m, "file trỏ không còn hooks")
    assert.match(opencode, /^mode: subagent$/m)
    assert.doesNotMatch(opencode, /^permissions:/m, "khoá số nhiều bị opencode 1.18 bỏ qua → quyền thành * allow")
    assert.match(opencode, /^permission:\n {2}edit:\n {4}"\*": deny$/m, "chặn edit mọi nơi trước (luật khớp cuối thắng)")
    assert.match(opencode, /^ {4}"docs\/\*\/\*\/fr\.md": allow$/m)
    assert.match(opencode, /^ {4}"memory\/agents\/business-analyst\/\*\*": allow$/m, "vùng ghi chung của vai")
    assert.match(opencode, /^ {2}task:\n {4}"\*": deny$/m, "chặn agent gọi agent (tool task)")
    assert.match(opencode, /_index\.md[\s\S]*role-write-check/, "ghi rõ phần _index.md dựa lớp kiểm sau bước")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("install --check: sửa tay file trỏ · thiếu file trỏ · link .agents/ trỏ sai → FAIL; cài lại → OK", () => {
  const dir = project(["business-analyst"])
  try {
    run(["install", "--client", "claude", "--target", dir])
    const name = role("business-analyst").name
    const ptr = join(dir, ".claude", "agents", `${name}.md`)
    appendFileSync(ptr, "\nThêm tay một dòng.\n")
    assert.throws(() => run(["install", "--check", "--target", dir]), /FAIL \.claude\/agents\/minipower-agent-business-analyst\.md: lệch nội dung/)

    run(["install", "--client", "claude", "--target", dir])
    unlinkSync(join(dir, ".opencode", "agents", `${name}.md`))
    assert.throws(() => run(["install", "--check", "--target", dir]), /FAIL \.opencode\/agents\/minipower-agent-business-analyst\.md: thiếu/)

    run(["install", "--client", "claude", "--target", dir])
    const link = join(dir, ".agents", name)
    unlinkSync(link)
    symlinkSync(join(AGENTS_DIR, "minipower-agent-presales"), link, process.platform === "win32" ? "junction" : "dir")
    assert.throws(() => run(["install", "--check", "--target", dir]), /FAIL \.agents\/minipower-agent-business-analyst: trỏ /)

    unlinkSync(link)
    mkdirSync(link)
    writeFileSync(join(link, "AGENT.md"), "bản chép tay\n")
    assert.throws(() => run(["install", "--check", "--target", dir]), /không phải link tới repo/)
    rmSync(link, { recursive: true, force: true })

    run(["install", "--client", "claude", "--target", dir])
    assert.match(run(["install", "--check", "--target", dir]), /1 agent/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("đổi vai rồi cài lại: in đề xuất gỡ kèm lệnh cho agent + skill bị bỏ, 0 file bị xoá", () => {
  const dir = project(["business-analyst"])
  try {
    run(["install", "--client", "claude", "--target", dir])
    const before = tree(dir)
    writeFileSync(join(dir, "memory", "profile.user.json"), JSON.stringify({ roles: ["project-manager"] }))
    const out = run(["install", "--client", "claude", "--target", dir])
    const after = new Set(tree(dir))
    assert.deepEqual(before.filter((p) => !after.has(p)), [], "không file / link nào bị xoá")
    assert.match(out, /Đề xuất gỡ — install không tự xoá/)
    assert.match(out, /agent minipower-agent-business-analyst không còn trong danh sách vai/)
    assert.match(out, /node -e "for \(const p of \['\.agents\/minipower-agent-business-analyst','\.claude\/agents\/minipower-agent-business-analyst\.md','\.opencode\/agents\/minipower-agent-business-analyst\.md'\]\) require\('fs'\)\.unlinkSync\(p\)"/)
    assert.match(out, /claude: \d+ skill không thuộc agent nào đang chọn — .*minipower-analyze-srs/)
    assert.ok(existsSync(join(dir, ".claude", "skills", "minipower-analyze-srs", "SKILL.md")), "skill của vai bị bỏ vẫn còn (chỉ đề xuất)")
    assert.ok(existsSync(join(dir, ".agents", role("project-manager").name, "AGENT.md")))
    assert.match(run(["install", "--check", "--target", dir]), /2 agent/, "agent cũ chưa gỡ vẫn được soát")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("không biết vai → dừng, 0 ghi: không --agents và không profile.user.json / roles rỗng", () => {
  for (const roles of [null, []]) {
    const dir = project(roles)
    try {
      const before = tree(dir)
      assert.throws(() => run(["install", "--client", "claude", "--target", dir]), /chưa biết vai — .*chạy `minipower init` hoặc truyền --agents/)
      assert.throws(() => run(["install", "--client", "claude", "--target", dir, "--dry-run"]), /chưa biết vai/)
      assert.deepEqual(tree(dir), before, "không ghi gì")
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

test("vai lạ (--agents hoặc profile.user.json) → dừng, 0 ghi", () => {
  const dir = project(["business-analyst", "vai-gia"])
  try {
    assert.throws(() => run(["install", "--client", "claude", "--target", dir]), /vai lạ trong .*profile\.user\.json: vai-gia/)
    assert.throws(() => run(["install", "--client", "claude", "--target", dir, "--agents", "business-analyst,khong-co"]), /vai lạ trong --agents: khong-co/)
    assert.deepEqual(tree(dir).sort(), SEEDED)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("--agents: id vai hoặc minipower-agent-{id}; all = mọi vai trong rules.json → roles", () => {
  const dir = project()
  try {
    run(["install", "--client", "claude", "--target", dir, "--agents", "minipower-agent-devsecops,support"])
    assert.deepEqual(readdirSync(join(dir, ".agents")).sort(), ["minipower-agent-devsecops", "minipower-agent-support"])
    run(["install", "--client", "claude", "--target", dir, "--agents", "all"])
    assert.deepEqual(readdirSync(join(dir, ".agents")).sort(), ROLES.map((r) => r.name).sort())
    assert.equal(readdirSync(join(dir, ".claude", "agents")).length, ROLES.length)
    assert.equal(readdirSync(join(dir, ".opencode", "agents")).length, ROLES.length)
    const all = [...new Set(ROLES.flatMap((r) => agentSkills(r, CATALOG, NO_MCP)))].sort()
    assert.deepEqual(readdirSync(join(dir, ".claude", "skills")).sort(), all, "skill chung nhiều agent chỉ một link")
    assert.match(run(["install", "--check", "--target", dir]), new RegExp(`${ROLES.length} agent`))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("install: đối số vị trí / flag lạ / thiếu giá trị → dừng, 0 ghi", () => {
  const dir = project(["business-analyst"])
  try {
    for (const [args, err] of [
      [["install", dir, "--client", "claude"], /install: không nhận đối số vị trí/],
      [["install", "--client", "claude", "--targte", dir], /install: flag lạ --targte/],
      [["install", "--client", "claude", "--target"], /--target cần giá trị/],
      [["install", "--client", "claude", "--target", dir, "--agents"], /--agents cần giá trị/],
      [["install", "--client", "claude", "--target", dir, "--dry-run", "yes"], /--dry-run không nhận giá trị/],
      [["install", "--client", "khong-co", "--target", dir], /Client không hỗ trợ: khong-co/],
    ]) {
      assert.throws(() => run(args), err, args.join(" "))
    }
    assert.deepEqual(tree(dir).sort(), SEEDED, "không file nào được ghi")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("cài lại: link skill còn trong catalog nhưng không được chọn KHÔNG bị gỡ; tên không còn trong catalog thì gỡ", () => {
  const dir = project(["business-analyst"])
  try {
    const skills = join(dir, ".claude", "skills")
    mkdirSync(skills, { recursive: true })
    const kind = process.platform === "win32" ? "junction" : "dir"
    const keep = join(skills, "minipower-backend-scaffold-dotnet")
    symlinkSync(join(SRC, "skills", "minipower-backend-scaffold-dotnet"), keep, kind)
    const stale = join(skills, "minipower-ten-la-cu")
    symlinkSync(join(SRC, "skills", "minipower-router"), stale, kind)
    run(["install", "--client", "claude", "--target", dir])
    assert.ok(lstatSync(keep).isSymbolicLink(), "lá còn trong catalog, không thuộc vai đang chọn → giữ, chỉ đề xuất")
    assert.equal(lstatSync(stale, { throwIfNoEntry: false }), undefined, "tên lá cũ (không còn trong catalog) → gỡ")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("install --dry-run: in agent + file trỏ sẽ sinh, không ghi gì", () => {
  const dir = project(["quality-control"])
  try {
    const out = run(["install", "--client", "opencode", "--target", dir, "--dry-run"])
    assert.match(out, /\[dry-run\] \.agents\/minipower-agent-quality-control → src\/agents\/minipower-agent-quality-control/)
    assert.match(out, /\[dry-run\] \.claude\/agents\/minipower-agent-quality-control\.md/)
    assert.match(out, /\[dry-run\] \.opencode\/agents\/minipower-agent-quality-control\.md/)
    assert.deepEqual(tree(dir).sort(), SEEDED)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})


// ── Đợt 4 sửa theo review (4.R): install --check soi hook settings, vai chưa cài, link .minipower/core; link gãy ──

const LINK_KIND = process.platform === "win32" ? "junction" : "dir"

/** Chạy CLI, trả mã thoát + stdout + stderr (không ném). */
function runRaw(args) {
  const r = spawnSync(process.execPath, [CLI, ...args], {
    encoding: "utf8",
    env: { ...process.env, MINIPOWER_CURSOR_HOME: mkdtempSync(join(tmpdir(), "mp-ia-home-")) },
  })
  return { code: r.status, out: r.stdout, err: r.stderr }
}

test("install --check FAIL: thiếu hook trong .claude/settings.json · vai trong profile.user.json chưa cài agent · .minipower/core là thư mục thật", () => {
  const dir = project(["business-analyst"])
  try {
    run(["install", "--client", "claude", "--target", dir])
    assert.match(run(["install", "--check", "--target", dir]), /\.claude\/settings\.json đủ hook/)
    const settings = join(dir, ".claude", "settings.json")
    const fresh = readFileSync(settings, "utf8")
    const j = JSON.parse(fresh)
    delete j.hooks.PreToolUse
    writeFileSync(settings, JSON.stringify(j, null, 2))
    const noHook = runRaw(["install", "--check", "--target", dir])
    assert.equal(noHook.code, 1)
    assert.match(noHook.err, /FAIL \.claude\/settings\.json: thiếu hook workflow-gate \(PreToolUse Agent\|Task\)/)
    assert.match(noHook.err, /FAIL \.claude\/settings\.json: thiếu hook role-write-guard \(PreToolUse Write\|Edit\|MultiEdit\|NotebookEdit\)/)
    writeFileSync(settings, fresh)

    writeFileSync(join(dir, "memory", "profile.user.json"), JSON.stringify({ roles: ["business-analyst", "project-manager"] }))
    assert.throws(() => run(["install", "--check", "--target", dir]), /FAIL minipower-agent-project-manager: vai project-manager khai trong memory\/profile\.user\.json mà agent chưa cài/)
    writeFileSync(join(dir, "memory", "profile.user.json"), JSON.stringify({ roles: ["business-analyst"] }))

    const core = join(dir, ".minipower", "core")
    rmSync(core, { recursive: false, force: true })
    assert.equal(lstatSync(core, { throwIfNoEntry: false }), undefined, "tiền đề: gỡ được link")
    mkdirSync(join(core, "hooks", "bin"), { recursive: true })
    writeFileSync(join(core, "hooks", "bin", "role-write-guard.js"), "// bản chép cũ\n")
    assert.throws(() => run(["install", "--check", "--target", dir]), /FAIL \.minipower\/core: không phải link tới .*thư mục thật \/ bản chép cũ/)
    const again = runRaw(["install", "--client", "claude", "--target", dir])
    assert.equal(again.code, 0, again.err)
    assert.match(again.err, /\.minipower[\\/]core đã có và KHÔNG phải link tới/, "install báo rõ, không lặng lẽ dùng bản chép")
    rmSync(core, { recursive: true, force: true })
    run(["install", "--client", "claude", "--target", dir])
    assert.match(run(["install", "--check", "--target", dir]), /1 agent/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("link gãy: của bản cài minipower cũ (đích …/src/core) → install thay; trỏ chỗ khác → dừng, báo rõ (không chết im lặng)", () => {
  const dir = project(["business-analyst"])
  const old = mkdtempSync(join(tmpdir(), "mp-ia-oldrepo-"))
  try {
    run(["install", "--client", "claude", "--target", dir])
    const core = join(dir, ".minipower", "core")
    rmSync(core, { force: true })
    mkdirSync(join(old, "minipower", "src", "core"), { recursive: true })
    symlinkSync(join(old, "minipower", "src", "core"), core, LINK_KIND)
    rmSync(join(old, "minipower"), { recursive: true, force: true })
    assert.equal(existsSync(core), false, "tiền đề: link gãy")
    const fixed = runRaw(["install", "--client", "claude", "--target", dir])
    assert.equal(fixed.code, 0, fixed.err)
    assert.ok(existsSync(join(core, "hooks", "bin", "role-write-guard.js")), "link gãy của repo cũ được thay bằng link về repo này")

    rmSync(core, { force: true })
    mkdirSync(join(old, "khac"), { recursive: true })
    symlinkSync(join(old, "khac"), core, LINK_KIND)
    rmSync(join(old, "khac"), { recursive: true, force: true })
    const stopped = runRaw(["install", "--client", "claude", "--target", dir])
    assert.equal(stopped.code, 1)
    assert.match(stopped.err, /core: link gãy trỏ .*khac — không phải bản cài minipower cũ \(đích không kết thúc bằng src\/core\); gỡ tay link này/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(old, { recursive: true, force: true })
  }
})


// ── Đợt 6 (ADR-047 QĐ-10 cách 2): skill tuỳ chọn theo provider · lá dùng chung meeting-note ──

const OPENPROJECT = { ...NO_MCP, tasks_provider: "openproject" }
const optionalOf = (r) => r.skills_optional.map((o) => o.skill)
const skillDir = (dir) => join(dir, ".claude", "skills")

/** `description` (frontmatter) của một lá — đếm như A17 (`.length`). */
const descLen = (name) => ((frontmatter(join(SKILLS_DIR, name, "SKILL.md")).match(/^description:\s*(.*)$/m) || [])[1] || "").trim().length

test("lá dùng chung minipower-meeting-note cài kèm agent bất kỳ (cài 1 vai → có link lá này)", () => {
  assert.ok(CATALOG.includes("minipower-meeting-note"), "tiền đề: lá có thật")
  for (const r of ROLES) assert.ok(agentSkills(r, CATALOG, NO_MCP).includes("minipower-meeting-note"), `${r.id}: thiếu minipower-meeting-note`)
  const dir = project(["data-engineer"])
  try {
    run(["install", "--client", "claude", "--target", dir])
    assert.ok(existsSync(join(skillDir(dir), "minipower-meeting-note", "SKILL.md")), "vai khung vẫn có lá dùng chung")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("tasks_provider openproject → cài đúng minipower-tasks-openproject, 0 lá tasks-* khác; install --check OK", () => {
  const dir = project(["project-manager"], OPENPROJECT)
  try {
    const out = run(["install", "--client", "claude", "--target", dir])
    const got = readdirSync(skillDir(dir)).sort()
    assert.deepEqual(got.filter((n) => n.startsWith("minipower-tasks-")), ["minipower-tasks-openproject"])
    assert.ok(!got.includes("minipower-chat-lark") && !got.includes("minipower-docs-outline"), "chat none, docs local → không lá kênh chat / docs")
    assert.ok(got.includes("minipower-meeting-note"))
    assert.deepEqual(got, agentSkills(role("project-manager"), CATALOG, OPENPROJECT).sort())
    assert.match(out, /Provider \(memory\/profile\.json\): .*tasks_provider = openproject/)
    assert.match(run(["install", "--check", "--target", dir]), /skill tuỳ chọn khớp provider/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("PM (openproject · chat none · docs local · code local): tổng description các lá cài giảm ≥ 400 so với cài mọi lá kênh của vai", () => {
  const pm = role("project-manager")
  const after = agentSkills(pm, CATALOG, OPENPROJECT)
  // cách cài trước đợt 6: lá kênh nằm trong skills → cài hết, lá dùng chung chỉ có minipower-router*
  const excluded = (n) => INSTALL_EXCLUDE_PREFIXES.some((p) => n.startsWith(p))
  const before = [...new Set([...pm.skills, ...optionalOf(pm), ...CATALOG.filter((n) => n.startsWith("minipower-router"))])].filter((n) => !excluded(n))
  const sum = (list) => list.reduce((a, n) => a + descLen(n), 0)
  assert.ok(sum(before) - sum(after) >= 400, `trước ${sum(before)} · sau ${sum(after)} · giảm ${sum(before) - sum(after)}`)
})

test("đổi provider (openproject → lark) rồi cài lại: cài tasks-lark, đề xuất gỡ tasks-openproject, 0 file bị xoá; --check FAIL tới khi gỡ", () => {
  const dir = project(["project-manager"], OPENPROJECT)
  try {
    run(["install", "--client", "claude", "--target", dir])
    const before = tree(dir)
    writeProviders(dir, { ...NO_MCP, tasks_provider: "lark" })
    const out = run(["install", "--client", "claude", "--target", dir])
    const after = new Set(tree(dir))
    assert.deepEqual(before.filter((p) => !after.has(p)), [], "không file / link nào bị xoá")
    assert.ok(existsSync(join(skillDir(dir), "minipower-tasks-lark", "SKILL.md")), "lá khớp provider mới được cài")
    assert.ok(existsSync(join(skillDir(dir), "minipower-tasks-openproject", "SKILL.md")), "lá không còn khớp vẫn còn (chỉ đề xuất)")
    assert.match(out, /Đề xuất gỡ — install không tự xoá/)
    assert.match(out, /claude: 1 skill tuỳ chọn không còn khớp provider trong memory\/profile\.json — minipower-tasks-openproject \(cần tasks_provider = openproject\)/)
    assert.match(out, /node -e "for \(const p of \['\.claude\/skills\/minipower-tasks-openproject'\]\) require\('fs'\)\.unlinkSync\(p\)"/)
    const bad = runRaw(["install", "--check", "--target", dir])
    assert.equal(bad.code, 1)
    assert.match(bad.err, /FAIL \.claude\/skills\/minipower-tasks-openproject: đã cài mà không khớp provider — lá cần tasks_provider = openproject, memory\/profile\.json khai tasks_provider = lark/)
    unlinkSync(join(skillDir(dir), "minipower-tasks-openproject"))
    assert.match(run(["install", "--check", "--target", dir]), /skill tuỳ chọn khớp provider/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("install --check FAIL khi thiếu lá tuỳ chọn khớp provider (gỡ tay tasks-openproject)", () => {
  const dir = project(["project-manager"], OPENPROJECT)
  try {
    run(["install", "--client", "claude", "--target", dir])
    unlinkSync(join(skillDir(dir), "minipower-tasks-openproject"))
    assert.throws(
      () => run(["install", "--check", "--target", dir]),
      /FAIL \.claude\/skills\/minipower-tasks-openproject: thiếu — minipower-agent-project-manager cần khi tasks_provider = openproject/,
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("không có memory/profile.json → dừng, báo rõ, 0 ghi (kể cả --dry-run); provider lạ → dừng", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-ia-noprof-"))
  try {
    mkdirSync(join(dir, "memory"))
    writeFileSync(join(dir, "memory", "profile.user.json"), JSON.stringify({ roles: ["project-manager"] }))
    for (const extra of [[], ["--dry-run"]]) {
      const r = runRaw(["install", "--client", "claude", "--target", dir, ...extra])
      assert.equal(r.code, 1)
      assert.match(r.err, /install: chưa biết provider của dự án — .*profile\.json chưa có: chạy `minipower init` trước/)
      assert.deepEqual(tree(dir), ["memory/profile.user.json"], "không ghi gì")
    }
    writeProviders(dir, { ...NO_MCP, tasks_provider: "jira" })
    const odd = runRaw(["install", "--client", "claude", "--target", dir])
    assert.equal(odd.code, 1)
    assert.match(odd.err, /tasks_provider = "jira" — phải là một trong: openproject, lark, github, none/)
    assert.deepEqual(tree(dir).sort(), SEEDED, "không ghi gì")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("agentSkills không có provider → ném lỗi (không cài hết, không bỏ hết lá tuỳ chọn)", () => {
  assert.throws(() => agentSkills(role("project-manager"), CATALOG), /thiếu provider của dự án/)
})
