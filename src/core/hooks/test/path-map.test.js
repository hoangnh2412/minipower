/**
 * path_map — tuỳ chỉnh đường dẫn surface cho dự án cũ.
 * Kiểm: validate profile · mapPattern · rolePatterns · decideWrite · checkRoleWrite ·
 *       denyMessage · checkSince · agentPointerFiles (OpenCode permission).
 */
import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { validateProfile, readPathMap } from "../lib/profile-guard.js"
import {
  checkRoleWrite,
  decideWrite,
  denyMessage,
  findRole,
  mapPattern,
  rolePatterns,
  zoneSummary,
} from "../lib/role-write-guard.js"
import { ROLE_COMMON_WRITES } from "../lib/rules.js"
import { agentPointerFiles } from "../lib/install-fragments.js"

const GUARD_BIN = fileURLToPath(new URL("../bin/role-write-guard.js", import.meta.url))
const CHECK_BIN = fileURLToPath(new URL("../bin/role-write-check.js", import.meta.url))

const role = (id) => findRole(id)

function project(files = {}) {
  const root = mkdtempSync(join(tmpdir(), "mp-pm-"))
  // #71: shim suy gốc dự án bằng cách lần ngược lên `.minipower/` — thiếu dấu mốc thì mọi đường dẫn
  // thành "ngoài dự án". Dựng đủ dấu vết bản cài để không lẫn dòng cảnh báo vào stderr của test.
  const mp = join(root, ".minipower")
  mkdirSync(join(mp, "core-target"), { recursive: true })
  symlinkSync(join(mp, "core-target"), join(mp, "core"), process.platform === "win32" ? "junction" : "dir")
  writeFileSync(join(mp, "VERSION"), "0.0.0-test\n")
  writeFileSync(join(root, "AGENTS.md"), "# agents\n")
  for (const [rel, text] of Object.entries(files)) {
    const p = join(root, ...rel.split("/"))
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, text)
  }
  return root
}

const VALID_V3 = {
  version: 3,
  project_name: "legacy",
  project_summary: "dự án cũ",
  docs_provider: "local",
  tasks_provider: "none",
  chat_provider: "none",
  code_provider: "local",
  surfaces: ["docs", "backend", "frontend"],
}

// ── validateProfile: path_map ────────────────────────────────────────────────

test("validateProfile: path_map hợp lệ — chuỗi đơn", () => {
  const r = validateProfile({ ...VALID_V3, path_map: { backend: "src/api" } })
  assert.equal(r.valid, true, r.errors.join("; "))
})

test("validateProfile: path_map hợp lệ — mảng nhiều folder", () => {
  const r = validateProfile({ ...VALID_V3, path_map: { backend: ["src/api", "src/services"] } })
  assert.equal(r.valid, true, r.errors.join("; "))
})

test("validateProfile: path_map rỗng → hợp lệ (không tuỳ chỉnh gì)", () => {
  const r = validateProfile({ ...VALID_V3, path_map: {} })
  assert.equal(r.valid, true)
})

test("validateProfile: không có path_map → hợp lệ", () => {
  const r = validateProfile(VALID_V3)
  assert.equal(r.valid, true)
})

test("validateProfile: path_map docs → FAIL", () => {
  const r = validateProfile({ ...VALID_V3, path_map: { docs: "project-docs" } })
  assert.equal(r.valid, false)
  assert.ok(r.errors.some((e) => e.includes('"docs"') && e.includes("không được tuỳ chỉnh")))
})

test("validateProfile: path_map surface lạ → FAIL", () => {
  const r = validateProfile({ ...VALID_V3, path_map: { ios: "ios-app" } })
  assert.equal(r.valid, false)
  assert.ok(r.errors.some((e) => e.includes('"ios"') && e.includes("không phải surface hợp lệ")))
})

test("validateProfile: path_map surface không trong surfaces đã chọn → FAIL", () => {
  const r = validateProfile({ ...VALID_V3, path_map: { mobile: "mobile-app" } })
  assert.equal(r.valid, false)
  assert.ok(r.errors.some((e) => e.includes('"mobile"') && e.includes("không nằm trong surfaces")))
})

test("validateProfile: path_map giá trị rỗng → FAIL", () => {
  const r = validateProfile({ ...VALID_V3, path_map: { backend: "" } })
  assert.equal(r.valid, false)
  assert.ok(r.errors.some((e) => e.includes("path_map.backend")))
})

test("validateProfile: path_map chứa .. → FAIL", () => {
  const r = validateProfile({ ...VALID_V3, path_map: { backend: "src/../etc" } })
  assert.equal(r.valid, false)
  assert.ok(r.errors.some((e) => e.includes("..") && e.includes("path_map.backend")))
})

test("validateProfile: path_map mảng có phần tử rỗng → FAIL", () => {
  const r = validateProfile({ ...VALID_V3, path_map: { backend: ["src/api", ""] } })
  assert.equal(r.valid, false)
})

test("validateProfile: path_map mảng rỗng → FAIL", () => {
  const r = validateProfile({ ...VALID_V3, path_map: { backend: [] } })
  assert.equal(r.valid, false)
})

test("validateProfile: path_map không phải object → FAIL", () => {
  for (const v of ["bad", 42, [["backend", "x"]], null]) {
    const r = validateProfile({ ...VALID_V3, path_map: v })
    assert.equal(r.valid, false, `path_map = ${JSON.stringify(v)} phải FAIL`)
  }
})

// ── readPathMap ──────────────────────────────────────────────────────────────

test("readPathMap: có path_map → trả object", () => {
  const root = project({ "memory/profile.json": JSON.stringify({ ...VALID_V3, path_map: { backend: "src/api" } }) })
  try {
    assert.deepEqual(readPathMap(root), { backend: "src/api" })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("readPathMap: không có path_map → null", () => {
  const root = project({ "memory/profile.json": JSON.stringify(VALID_V3) })
  try {
    assert.equal(readPathMap(root), null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("readPathMap: profile.json không tồn tại → null", () => {
  const root = project()
  try {
    assert.equal(readPathMap(root), null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("readPathMap: path_map rỗng → null", () => {
  const root = project({ "memory/profile.json": JSON.stringify({ ...VALID_V3, path_map: {} }) })
  try {
    assert.equal(readPathMap(root), null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── mapPattern ───────────────────────────────────────────────────────────────

test("mapPattern: chuỗi đơn — thay prefix", () => {
  const pm = { backend: "src/api" }
  assert.deepEqual(mapPattern("backend/**", pm), ["src/api/**"])
  assert.deepEqual(mapPattern("backend/src/Order.cs", pm), ["src/api/src/Order.cs"])
})

test("mapPattern: mảng — mở ra nhiều mẫu", () => {
  const pm = { backend: ["src/api", "src/services", "src/workers"] }
  assert.deepEqual(mapPattern("backend/**", pm), ["src/api/**", "src/services/**", "src/workers/**"])
})

test("mapPattern: surface không trong pathMap → giữ nguyên", () => {
  const pm = { backend: "src/api" }
  assert.deepEqual(mapPattern("frontend/**", pm), ["frontend/**"])
})

test("mapPattern: pathMap null → giữ nguyên", () => {
  assert.deepEqual(mapPattern("backend/**", null), ["backend/**"])
})

test("mapPattern: docs không bao giờ bị map", () => {
  const pm = { docs: "project-docs" }
  assert.deepEqual(mapPattern("docs/_shared/adr/**", pm), ["docs/_shared/adr/**"])
  assert.deepEqual(mapPattern("docs/*/*/fr.md", pm), ["docs/*/*/fr.md"])
})

test("mapPattern: pattern không bắt đầu bằng surface path → giữ nguyên", () => {
  const pm = { backend: "src/api" }
  assert.deepEqual(mapPattern("memory/agents/backend-developer/**", pm), ["memory/agents/backend-developer/**"])
  assert.deepEqual(mapPattern("workflows/*/??-develop-backend.md", pm), ["workflows/*/??-develop-backend.md"])
})

test("mapPattern: giá trị bằng mặc định → giữ nguyên", () => {
  const pm = { backend: "backend" }
  assert.deepEqual(mapPattern("backend/**", pm), ["backend/**"])
})

// ── rolePatterns với pathMap ──────────────────────────────────────────────────

test("rolePatterns: pathMap null → giống không có pathMap", () => {
  const be = role("backend-developer")
  assert.deepEqual(rolePatterns(be, ROLE_COMMON_WRITES, null), rolePatterns(be))
})

test("rolePatterns: pathMap thay prefix, role_common_writes không bị ảnh hưởng", () => {
  const be = role("backend-developer")
  const pm = { backend: "src/api" }
  const patterns = rolePatterns(be, ROLE_COMMON_WRITES, pm)
  // writes ban đầu có "backend/**" → phải thành "src/api/**"
  assert.ok(patterns.includes("src/api/**"), `thiếu src/api/** trong ${JSON.stringify(patterns.slice(0, 5))}`)
  assert.ok(!patterns.includes("backend/**"), "backend/** phải bị thay")
  // role_common_writes giữ nguyên
  assert.ok(patterns.includes("memory/agents/backend-developer/**"), "memory/agents/ không bị map")
  assert.ok(patterns.includes("memory/open-questions.md"))
})

test("rolePatterns: pathMap mảng → flatMap tạo nhiều mẫu hơn so với không có pathMap", () => {
  const be = role("backend-developer")
  const pm = { backend: ["src/api", "src/services"] }
  const withMap = rolePatterns(be, ROLE_COMMON_WRITES, pm)
  const without = rolePatterns(be)
  assert.ok(withMap.length > without.length, `${withMap.length} phải > ${without.length}`)
  assert.ok(withMap.includes("src/api/**"))
  assert.ok(withMap.includes("src/services/**"))
})

// ── decideWrite với pathMap ───────────────────────────────────────────────────

test("decideWrite: file trong folder map → cho; file folder chuẩn cũ → chặn", () => {
  const root = project()
  try {
    const be = role("backend-developer")
    const pm = { backend: "src/api" }
    // file ở đường dẫn mới → cho
    assert.equal(decideWrite("src/api/main.js", be, root, new Map(), undefined, pm).allow, true)
    assert.equal(decideWrite("src/api/deep/nested/file.cs", be, root, new Map(), undefined, pm).allow, true)
    // file ở đường dẫn chuẩn → chặn (vì pattern đã được map)
    assert.equal(decideWrite("backend/main.js", be, root, new Map(), undefined, pm).allow, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("decideWrite: pathMap mảng — file bất kỳ folder nào đều cho", () => {
  const root = project()
  try {
    const be = role("backend-developer")
    const pm = { backend: ["src/api", "src/services", "src/workers"] }
    assert.equal(decideWrite("src/api/main.js", be, root, new Map(), undefined, pm).allow, true)
    assert.equal(decideWrite("src/services/UserService.cs", be, root, new Map(), undefined, pm).allow, true)
    assert.equal(decideWrite("src/workers/Worker.cs", be, root, new Map(), undefined, pm).allow, true)
    assert.equal(decideWrite("src/other/file.cs", be, root, new Map(), undefined, pm).allow, false)
    assert.equal(decideWrite("backend/main.js", be, root, new Map(), undefined, pm).allow, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("decideWrite: pathMap không ảnh hưởng docs/_shared/ logic", () => {
  const root = project({
    "docs/_shared/adr/README.md": "# ADR\n",
  })
  try {
    const sa = role("solution-architect")
    const pm = { backend: "src/api" }
    // docs không bị map → luật _shared vẫn hoạt động
    assert.equal(decideWrite("docs/_shared/adr/ADR-001.md", sa, root, new Map(), undefined, pm).allow, true)
    assert.equal(decideWrite("docs/_shared/adr/ADR-001.md", role("business-analyst"), root, new Map(), undefined, pm).allow, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("decideWrite: role_common_writes vẫn hoạt động với pathMap", () => {
  const root = project()
  try {
    const be = role("backend-developer")
    const pm = { backend: "src/api" }
    assert.equal(decideWrite("memory/agents/backend-developer/x.md", be, root, new Map(), undefined, pm).allow, true)
    assert.equal(decideWrite("memory/open-questions.md", be, root, new Map(), undefined, pm).allow, true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("decideWrite: vai khác không bị ảnh hưởng bởi pathMap của surface khác", () => {
  const root = project()
  try {
    const fe = role("frontend-developer")
    const pm = { backend: "src/api" }
    // frontend vẫn ghi frontend/** (không có map cho frontend)
    assert.equal(decideWrite("frontend/index.html", fe, root, new Map(), undefined, pm).allow, true)
    // frontend không ghi src/api/**
    assert.equal(decideWrite("src/api/main.js", fe, root, new Map(), undefined, pm).allow, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("decideWrite: hai surface map cùng lúc", () => {
  const root = project()
  try {
    const be = role("backend-developer")
    const fe = role("frontend-developer")
    const pm = { backend: "src/api", frontend: "web-app" }
    assert.equal(decideWrite("src/api/main.js", be, root, new Map(), undefined, pm).allow, true)
    assert.equal(decideWrite("web-app/index.html", fe, root, new Map(), undefined, pm).allow, true)
    assert.equal(decideWrite("web-app/index.html", be, root, new Map(), undefined, pm).allow, false)
    assert.equal(decideWrite("src/api/main.js", fe, root, new Map(), undefined, pm).allow, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── checkRoleWrite với pathMap ────────────────────────────────────────────────

test("checkRoleWrite: pathMap cho ghi file ở đường dẫn mới", () => {
  const root = project()
  try {
    const be = role("backend-developer")
    const pm = { backend: "src/api" }
    const r = checkRoleWrite(join(root, "src", "api", "Order.cs"), be, root, pm)
    assert.equal(r.allow, true, r.why)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("checkRoleWrite: pathMap chặn file ở đường dẫn chuẩn cũ", () => {
  const root = project()
  try {
    const be = role("backend-developer")
    const pm = { backend: "src/api" }
    const r = checkRoleWrite(join(root, "backend", "Order.cs"), be, root, pm)
    assert.equal(r.allow, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── zoneSummary / denyMessage với pathMap ─────────────────────────────────────

test("zoneSummary: pathMap → hiển thị mẫu đã map", () => {
  const be = role("backend-developer")
  const pm = { backend: "src/api" }
  const summary = zoneSummary(be, 10, pm)
  assert.ok(summary.includes("src/api/"), `summary phải chứa src/api/: ${summary}`)
  assert.ok(!summary.includes("`backend/"), `summary không được chứa backend/: ${summary}`)
})

test("denyMessage: pathMap → vùng ghi trong thông điệp dùng mẫu đã map", () => {
  const root = project()
  try {
    const be = role("backend-developer")
    const pm = { backend: "src/api" }
    const r = checkRoleWrite(join(root, "frontend", "x.js"), be, root, pm)
    const msg = denyMessage(join(root, "frontend", "x.js"), be, r, pm)
    assert.ok(msg.includes("src/api/"), `denyMessage phải chứa src/api/: ${msg}`)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── bin/role-write-guard.js shim: đọc pathMap từ profile ─────────────────────

test("shim role-write-guard: profile có path_map → cho ghi vào folder map", () => {
  const root = project({
    "memory/profile.json": JSON.stringify({ ...VALID_V3, path_map: { backend: "src/api" } }),
  })
  try {
    const input = {
      session_id: "s",
      hook_event_name: "PreToolUse",
      tool_name: "Write",
      tool_input: { file_path: join(root, "src", "api", "Order.cs"), content: "x" },
      agent_type: "minipower-agent-backend-developer",
      agent_id: "a1",
    }
    const r = spawnSync(process.execPath, [GUARD_BIN], {
      cwd: root,
      input: JSON.stringify(input),
      encoding: "utf8",
      env: { ...process.env, MP_PROJECT_ROOT: root },
    })
    assert.equal(r.status, 0, `phải cho ghi src/api/: ${r.stderr}`)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("shim role-write-guard: profile có path_map → chặn ghi folder chuẩn cũ", () => {
  const root = project({
    "memory/profile.json": JSON.stringify({ ...VALID_V3, path_map: { backend: "src/api" } }),
  })
  try {
    const input = {
      session_id: "s",
      hook_event_name: "PreToolUse",
      tool_name: "Write",
      tool_input: { file_path: join(root, "backend", "Order.cs"), content: "x" },
      agent_type: "minipower-agent-backend-developer",
      agent_id: "a1",
    }
    const r = spawnSync(process.execPath, [GUARD_BIN], {
      cwd: root,
      input: JSON.stringify(input),
      encoding: "utf8",
      env: { ...process.env, MP_PROJECT_ROOT: root },
    })
    assert.equal(r.status, 2, "phải chặn ghi backend/ khi đã map sang src/api/")
    assert.match(r.stderr, /CHẶN ghi/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("shim role-write-guard: profile có path_map mảng → cho ghi vào mọi folder", () => {
  const root = project({
    "memory/profile.json": JSON.stringify({
      ...VALID_V3,
      path_map: { backend: ["src/api", "src/services"] },
    }),
  })
  try {
    for (const folder of ["src/api", "src/services"]) {
      const input = {
        session_id: "s",
        hook_event_name: "PreToolUse",
        tool_name: "Write",
        tool_input: { file_path: join(root, ...folder.split("/"), "X.cs"), content: "x" },
        agent_type: "minipower-agent-backend-developer",
        agent_id: "a1",
      }
      const r = spawnSync(process.execPath, [GUARD_BIN], {
        cwd: root,
        input: JSON.stringify(input),
        encoding: "utf8",
        env: { ...process.env, MP_PROJECT_ROOT: root },
      })
      assert.equal(r.status, 0, `phải cho ghi ${folder}/: ${r.stderr}`)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── bin/role-write-check.js: checkSince với pathMap ──────────────────────────

const git = (root, args) => execFileSync("git", args, { cwd: root, encoding: "utf8" })
const put = (root, rel, text) => {
  const p = join(root, ...rel.split("/"))
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, text)
}

function gitRepo(files = {}) {
  const root = mkdtempSync(join(tmpdir(), "mp-pm-repo-"))
  git(root, ["init", "-q"])
  git(root, ["config", "user.email", "test@test.com"])
  git(root, ["config", "user.name", "Test"])
  for (const [rel, text] of Object.entries(files)) put(root, rel, text)
  git(root, ["add", "-A"])
  git(root, ["commit", "-q", "-m", "init"])
  return root
}

function checkBin(root, args) {
  const r = spawnSync(process.execPath, [CHECK_BIN, ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, MP_PROJECT_ROOT: root },
  })
  return { code: r.status, out: r.stdout, err: r.stderr }
}

function snap(root) {
  const r = checkBin(root, ["--snapshot"])
  assert.equal(r.code, 0, r.err)
  const file = join(mkdtempSync(join(tmpdir(), "mp-pm-snap-")), "snap.json")
  writeFileSync(file, r.out)
  return file
}

test("role-write-check --since: path_map → file folder map = OK; file folder chuẩn = FAIL", () => {
  const root = gitRepo({
    "memory/profile.json": JSON.stringify({ ...VALID_V3, path_map: { backend: "src/api" } }),
    "src/api/init.cs": "// init\n",
    "memory/open-questions.md": "# oq\n",
  })
  try {
    const s = snap(root)
    put(root, "src/api/init.cs", "// changed\n")
    const ok = checkBin(root, ["--role", "backend-developer", "--since", s])
    assert.equal(ok.code, 0, ok.out + ok.err)

    // ghi thêm vào backend/ (chuẩn cũ, bị map) → FAIL
    put(root, "backend/stray.cs", "stray\n")
    const fail = checkBin(root, ["--role", "backend-developer", "--since", s])
    assert.equal(fail.code, 1, fail.out + fail.err)
    assert.match(fail.out, /FAIL backend\/stray\.cs/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("role-write-check --since: path_map mảng → file bất kỳ folder nào đều OK", () => {
  const root = gitRepo({
    "memory/profile.json": JSON.stringify({
      ...VALID_V3,
      path_map: { backend: ["src/api", "src/services"] },
    }),
    "src/api/a.cs": "a\n",
    "src/services/b.cs": "b\n",
    "memory/open-questions.md": "# oq\n",
  })
  try {
    const s = snap(root)
    put(root, "src/api/a.cs", "a changed\n")
    put(root, "src/services/b.cs", "b changed\n")
    const r = checkBin(root, ["--role", "backend-developer", "--since", s])
    assert.equal(r.code, 0, r.out + r.err)
    assert.match(r.out, /OK, 2 file đổi sau snapshot, 0 ngoài vùng ghi/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── agentPointerFiles: OpenCode permission dùng mẫu đã map ──────────────────

const AGENTS_DIR = fileURLToPath(new URL("../../../agents", import.meta.url))

test("agentPointerFiles: pathMap → OpenCode permission chứa mẫu map, không chứa mẫu chuẩn", () => {
  const be = role("backend-developer")
  const agentMd = join(AGENTS_DIR, be.name, "AGENT.md")
  const pm = { backend: "src/api" }
  const files = agentPointerFiles(be, agentMd, pm)
  const oc = files.find((f) => f.client === "opencode")
  assert.ok(oc, "phải có file trỏ opencode")
  assert.ok(oc.content.includes('"src/api/**"'), `OpenCode phải có src/api/**: ${oc.content.slice(0, 500)}`)
  assert.ok(!oc.content.includes('"backend/**"'), "OpenCode không được có backend/**")
  // Claude pointer không có permission → không bị ảnh hưởng
  const claude = files.find((f) => f.client === "claude")
  assert.ok(!claude.content.includes("src/api"), "Claude pointer không chứa permission → không map")
})

test("agentPointerFiles: pathMap mảng → OpenCode liệt kê tất cả folder", () => {
  const be = role("backend-developer")
  const agentMd = join(AGENTS_DIR, be.name, "AGENT.md")
  const pm = { backend: ["src/api", "src/services"] }
  const files = agentPointerFiles(be, agentMd, pm)
  const oc = files.find((f) => f.client === "opencode")
  assert.ok(oc.content.includes('"src/api/**"'), "phải có src/api/**")
  assert.ok(oc.content.includes('"src/services/**"'), "phải có src/services/**")
  assert.ok(!oc.content.includes('"backend/**"'), "không có backend/**")
})

test("agentPointerFiles: pathMap null → OpenCode dùng mẫu chuẩn (backward compat)", () => {
  const be = role("backend-developer")
  const agentMd = join(AGENTS_DIR, be.name, "AGENT.md")
  const withMap = agentPointerFiles(be, agentMd, null)
  const without = agentPointerFiles(be, agentMd)
  const ocWith = withMap.find((f) => f.client === "opencode")
  const ocWithout = without.find((f) => f.client === "opencode")
  assert.equal(ocWith.content, ocWithout.content, "null pathMap = không pathMap")
  assert.ok(ocWith.content.includes('"backend/**"'))
})
