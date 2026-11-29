import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { INSTALL_EXCLUDE_PREFIXES } from "../lib/rules.js"
import { CORE, listLeafSkills } from "../lib/skill-catalog.js"

const HOOKS = dirname(dirname(fileURLToPath(import.meta.url)))
const CLI = join(HOOKS, "..", "..", "..", "cli", "minipower.mjs")
const node = process.execPath

function run(args, cwd, envExtra = {}) {
  const home = envExtra.MINIPOWER_CURSOR_HOME || mkdtempSync(join(tmpdir(), "mp-curhome-"))
  try {
    return execFileSync(node, [CLI, ...args], {
      encoding: "utf8",
      cwd: cwd || HOOKS,
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        MINIPOWER_CURSOR_HOME: home,
        ...envExtra,
      },
    })
  } catch (e) {
    e.message = `${e.stderr || ""}${e.stdout || ""}${e.message}`
    throw e
  }
}

test("install --print-user-rules in always-on + codegraph", () => {
  const out = run(["install", "--print-user-rules"])
  assert.match(out, /Bước 0/)
  assert.match(out, /alwaysApply: true/)
  assert.match(out, /test -d \.minipower/)
  assert.match(out, /codegraph_explore/)
  assert.match(out, /codegraph-offer\.json/)
  assert.match(out, /declined/)
  assert.match(out, /colbymchenry\/codegraph/)
})

test("install --with / --list-modules đã bỏ (ADR-047) → FAIL rõ, không lặng lẽ bỏ qua", () => {
  assert.throws(() => run(["install", "--list-modules"]), /đã bỏ/)
  assert.throws(() => run(["install", "--client", "cursor", "--with", "router", "--dry-run"]), /đã bỏ/)
})

test("install không --client thì hỏi (stdin)", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-ask-i-"))
  try {
    const out = execFileSync(node, [CLI, "install", "--dry-run"], {
      encoding: "utf8",
      input: `${dir}\n1\n\nY\n`,
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, MINIPOWER_CURSOR_HOME: dir },
    })
    assert.match(out, /cursor/)
    assert.match(out, /dry-run/)
    assert.match(out, /user-rule/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("install --client cursor — link .minipower/core, hook gọi .minipower/core, cài mọi lá trừ tiền tố loại trừ", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-install-"))
  const home = mkdtempSync(join(tmpdir(), "mp-curu-"))
  try {
    run(["install", "--client", "cursor", "--target", dir], undefined, {
      MINIPOWER_CURSOR_HOME: home,
    })
    assert.ok(existsSync(join(dir, ".cursor", "hooks.json")))
    assert.ok(
      existsSync(join(dir, ".minipower", "core", "hooks", "bin", "profile-guard.js")),
      ".minipower/core phải link tới src/core (hooks/bin/profile-guard.js)",
    )
    const routerLeaf = join(dir, ".cursor", "skills", "minipower-router")
    assert.ok(existsSync(join(routerLeaf, "SKILL.md")), "lá minipower-router được cài như mọi lá")
    assert.ok(!existsSync(join(routerLeaf, "hooks")), "không còn link nguyên thư mục router vào .cursor/skills")
    const excluded = (n) => INSTALL_EXCLUDE_PREFIXES.some((p) => n.startsWith(p))
    const want = listLeafSkills().map((s) => s.name).filter((n) => !excluded(n)).sort()
    const got = readdirSync(join(dir, ".cursor", "skills")).sort()
    assert.deepEqual(got, want, "cài đúng mọi lá src/skills/ trừ install_exclude_prefixes")
    assert.ok(listLeafSkills().some((s) => excluded(s.name)), "tiền đề: repo có lá thuộc tiền tố loại trừ")
    assert.ok(existsSync(join(dir, ".minipower", "clients.json")))
    assert.ok(existsSync(join(dir, ".minipower", "bin", "minipower")))
    const userRule = join(home, ".cursor", "rules", "minipower-always-on.mdc")
    const userCodegraph = join(home, ".cursor", "rules", "codegraph-when-indexed.mdc")
    assert.ok(existsSync(userRule))
    assert.ok(existsSync(userCodegraph))
    assert.match(readFileSync(userRule, "utf8"), /Bước 0/)
    assert.match(readFileSync(userCodegraph, "utf8"), /codegraph_explore/)
    assert.match(readFileSync(userCodegraph, "utf8"), /codegraph-offer\.json/)
    assert.match(readFileSync(userCodegraph, "utf8"), /declined/)
    const launcher = readFileSync(join(dir, ".minipower", "bin", "minipower"), "utf8")
    assert.match(launcher, /"cli", "minipower\.mjs"/)
    assert.doesNotMatch(launcher, /sdlc\/install\/minipower\.mjs/)
    const cfg = JSON.parse(readFileSync(join(dir, ".minipower", "clients.json"), "utf8"))
    assert.ok(cfg.factory_root)
    const hooks = JSON.parse(readFileSync(join(dir, ".cursor", "hooks.json"), "utf8"))
    assert.ok(hooks.hooks.beforeSubmitPrompt.length >= 5)
    for (const h of hooks.hooks.beforeSubmitPrompt) {
      assert.match(h.command, /^node \.minipower\/core\/hooks\/bin\/[\w-]+\.js$/)
    }
    run(["install", "--client", "cursor", "--target", dir], undefined, {
      MINIPOWER_CURSOR_HOME: home,
    })
    const hooks2 = JSON.parse(readFileSync(join(dir, ".cursor", "hooks.json"), "utf8"))
    assert.equal(hooks2.hooks.beforeSubmitPrompt.length, hooks.hooks.beforeSubmitPrompt.length)
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(home, { recursive: true, force: true })
  }
})

test("install --no-user-rules không ghi ~/.cursor/rules", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-nour-"))
  const home = mkdtempSync(join(tmpdir(), "mp-nourh-"))
  try {
    run(
      ["install", "--client", "cursor", "--target", dir, "--no-user-rules"],
      undefined,
      { MINIPOWER_CURSOR_HOME: home },
    )
    assert.ok(!existsSync(join(home, ".cursor", "rules", "minipower-always-on.mdc")))
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(home, { recursive: true, force: true })
  }
})

test("init không ghi AGENTS.md, in prompt để người tự tạo", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-nollm-"))
  try {
    const out = run(["init", "--answers", answersFile(dir), "--target", dir])
    assert.match(out, /AGENTS\.md chưa có/)
    assert.match(out, /SAMPLE-agents\.md/)
    assert.match(out, /project_name: sample/)
    assert.match(out, /Bề mặt đang có: `docs`/)
    assert.ok(!existsSync(join(dir, "AGENTS.md")))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("init --answers + --check", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-init-"))
  const answers = join(dir, "a.json")
  writeFileSync(
    answers,
    JSON.stringify({
      project_name: "sample",
      project_summary: "demo",
      current_phase: "discovery",
      docs_provider: "local",
      tasks_provider: "none",
      chat_provider: "none",
      code_provider: "local",
      user_name: "Test",
      honorific: "anh",
      roles: ["BA"],
      minipower_experience: "new",
      os_username: "test",
    }),
  )
  try {
    run(["init", "--answers", answers, "--target", dir])
    assert.ok(existsSync(join(dir, ".minipower", "identity.json")))
    assert.ok(existsSync(join(dir, ".minipower", "minipower.sqlite")))
    assert.ok(existsSync(join(dir, "memory", "profile.json")))
    const p = JSON.parse(readFileSync(join(dir, "memory", "profile.json"), "utf8"))
    assert.equal(p.version, 3)
    assert.deepEqual(p.surfaces, ["docs"])
    assert.ok(existsSync(join(dir, "docs")))
    assert.ok(!existsSync(join(dir, "backend")))
    assert.ok(existsSync(join(dir, "memory", "doc-debt.md")))
    const check = run(["init", "--check", "--target", dir])
    assert.match(check, /OK/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("init --check thiếu .minipower → FAIL", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-chk-"))
  try {
    assert.throws(() => run(["init", "--check", "--target", dir]), /FAIL/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("init hỏi lựa chọn qua stdin (không LLM)", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-ask-"))
  try {
    const input = Array(20).fill("").join("\n") + "\n"
    execFileSync(node, [CLI, "init", "--target", dir], {
      encoding: "utf8",
      input,
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env },
    })
    const p = JSON.parse(readFileSync(join(dir, "memory", "profile.json"), "utf8"))
    assert.equal(p.version, 3)
    assert.equal(p.docs_provider, "local")
    assert.equal(p.tasks_provider, "none")
    assert.deepEqual(p.surfaces, ["docs"])
    assert.ok(existsSync(join(dir, ".minipower", "bin", "minipower")))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

function answersFile(dir, extra = {}) {
  const answers = join(dir, "a.json")
  writeFileSync(
    answers,
    JSON.stringify({
      project_name: "sample",
      project_summary: "demo",
      current_phase: "discovery",
      docs_provider: "local",
      tasks_provider: "none",
      chat_provider: "none",
      code_provider: "local",
      user_name: "Test",
      honorific: "anh",
      roles: ["DEV"],
      minipower_experience: "new",
      os_username: "test",
      ...extra,
    }),
  )
  return answers
}

test("init surfaces docs+backend+frontend — không tạo mobile/autotest, không sinh .sln", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-surf-"))
  try {
    const out = run(["init", "--answers", answersFile(dir, { surfaces: ["frontend", "backend", "docs"] }), "--target", dir])
    const p = JSON.parse(readFileSync(join(dir, "memory", "profile.json"), "utf8"))
    assert.deepEqual(p.surfaces, ["docs", "backend", "frontend"])
    assert.ok(existsSync(join(dir, "docs", "01-project")))
    assert.ok(existsSync(join(dir, "assets")))
    assert.match(readFileSync(join(dir, "backend", "README.md"), "utf8"), /scaffold/)
    assert.ok(existsSync(join(dir, "backend", "src", "README.md")))
    assert.ok(existsSync(join(dir, "backend", "tests", "README.md")))
    assert.ok(existsSync(join(dir, "backend", "docs", "Architecture.md")))
    assert.ok(!existsSync(join(dir, "backend", "src", "App.sln")))
    assert.ok(existsSync(join(dir, "frontend", "src", "README.md")))
    assert.match(out, /Bề mặt đang có: `docs, backend, frontend`/)
    assert.match(out, /backend\/src\//)
    assert.ok(!existsSync(join(dir, "AGENTS.md")))
    assert.ok(!existsSync(join(dir, "mobile")))
    assert.ok(!existsSync(join(dir, "autotest")))
    assert.match(readFileSync(join(dir, "README.md"), "utf8"), /<!-- surfaces:start -->/)
    assert.match(run(["init", "--check", "--target", dir]), /OK/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("init surfaces backend — không dựng cây docs", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-be-"))
  try {
    const out = run(["init", "--answers", answersFile(dir, { surfaces: ["backend"] }), "--target", dir])
    assert.ok(existsSync(join(dir, "backend", "src", "README.md")))
    assert.match(out, /Bề mặt đang có: `backend`/)
    assert.ok(!existsSync(join(dir, "AGENTS.md")))
    assert.ok(existsSync(join(dir, "memory", "memory.md")))
    assert.ok(existsSync(join(dir, ".minipower", "identity.json")))
    assert.ok(!existsSync(join(dir, "docs")))
    assert.ok(!existsSync(join(dir, "assets")))
    assert.ok(!existsSync(join(dir, "brainstorm")))
    assert.match(run(["init", "--check", "--target", dir]), /OK/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("init surfaces id lạ → FAIL", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-badsurf-"))
  try {
    assert.throws(
      () => run(["init", "--answers", answersFile(dir, { surfaces: ["ios"] }), "--target", dir]),
      /surfaces/,
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// nhắc tên cũ có chủ đích: test canh đúng việc phát hiện shim bản cũ
test("init --check FAIL khi shim trỏ sdlc/install", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-stale-"))
  const answers = join(dir, "a.json")
  writeFileSync(
    answers,
    JSON.stringify({
      project_name: "sample",
      project_summary: "demo",
      current_phase: "discovery",
      docs_provider: "local",
      tasks_provider: "none",
      chat_provider: "none",
      code_provider: "local",
      user_name: "Test",
      honorific: "anh",
      roles: ["BA"],
      minipower_experience: "new",
      os_username: "test",
    }),
  )
  try {
    run(["init", "--answers", answers, "--target", dir])
    writeFileSync(
      join(dir, ".minipower", "bin", "minipower"),
      `#!/usr/bin/env node
// nhắc tên cũ có chủ đích: fixture dựng shim bản cũ để test phát hiện
const cli = join(cfg.factory_root, "sdlc/install/minipower.mjs")
`,
    )
    assert.throws(() => run(["init", "--check", "--target", dir]), /shim cũ/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("claude/install.mjs --print uỷ quyền CLI", () => {
  const shim = join(HOOKS, "..", "..", "..", "cli", "claude", "install.mjs")
  const out = execFileSync(node, [shim, "--print"], { encoding: "utf8" })
  const frag = JSON.parse(out)
  assert.ok(frag.hooks.UserPromptSubmit)
  assert.equal(frag.permissions, undefined)
})

test("install chạy lại dọn hook của minipower ở sự kiện fragment không còn khai", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-reinstall-"))
  const home = mkdtempSync(join(tmpdir(), "mp-curu-"))
  const ours = "node \"/abs/minipower/src/router/hooks/bin/old-guard.js\"" // nhắc tên cũ có chủ đích: dọn hook của bản cài cũ khi cài lại
  const mine = "node my-own-guard.js"
  try {
    const claudeSettings = join(dir, ".claude", "settings.json")
    const cursorHooks = join(dir, ".cursor", "hooks.json")
    mkdirSync(dirname(claudeSettings), { recursive: true })
    mkdirSync(dirname(cursorHooks), { recursive: true })
    writeFileSync(claudeSettings, JSON.stringify({
      hooks: {
        PreToolUse: [
          { matcher: "Read", hooks: [{ type: "command", command: ours }] },
          { matcher: "Bash", hooks: [{ type: "command", command: mine }] },
        ],
        Stop: [{ hooks: [{ type: "command", command: ours }] }],
      },
    }))
    writeFileSync(cursorHooks, JSON.stringify({
      version: 1,
      hooks: {
        beforeReadFile: [
          { command: "node .cursor/skills/minipower-router/hooks/bin/old-guard.js" },
          { command: mine },
        ],
      },
    }))
    run(["install", "--client", "claude,cursor", "--target", dir, "--no-user-rules"], undefined, {
      MINIPOWER_CURSOR_HOME: home,
    })
    const claude = JSON.parse(readFileSync(claudeSettings, "utf8"))
    const allClaude = Object.values(claude.hooks).flat().flatMap((g) => g.hooks || []).map((h) => h.command)
    assert.ok(!allClaude.includes(ours), "hook cũ của minipower phải bị dọn")
    assert.deepEqual(claude.hooks.PreToolUse.map((g) => g.hooks[0].command), [mine], "hook của người dùng giữ nguyên")
    assert.equal(claude.hooks.Stop, undefined, "sự kiện chỉ còn hook cũ của minipower → bỏ hẳn")
    assert.ok(claude.hooks.UserPromptSubmit.length >= 1, "hook mới vẫn được thêm")
    const fresh = claude.hooks.UserPromptSubmit.flatMap((g) => g.hooks || []).map((h) => h.command)
    for (const c of fresh) {
      assert.ok(c.includes(CORE), `hook Claude phải gọi đường dẫn tuyệt đối tới src/core: ${c}`)
      assert.match(c, /hooks\/bin\/[\w-]+\.js"$/)
    }
    const cursor = JSON.parse(readFileSync(cursorHooks, "utf8"))
    assert.deepEqual(cursor.hooks.beforeReadFile.map((h) => h.command), [mine])
    assert.ok(cursor.hooks.beforeSubmitPrompt.length >= 1)
    // cài lại lần hai: hook bản mới cũng được nhận là của minipower → không nhân đôi
    run(["install", "--client", "claude,cursor", "--target", dir, "--no-user-rules"], undefined, {
      MINIPOWER_CURSOR_HOME: home,
    })
    const again = JSON.parse(readFileSync(claudeSettings, "utf8"))
    assert.deepEqual(again.hooks.UserPromptSubmit, claude.hooks.UserPromptSubmit, "Claude: cài lại không nhân đôi hook")
    const cursor2 = JSON.parse(readFileSync(cursorHooks, "utf8"))
    assert.deepEqual(cursor2.hooks.beforeSubmitPrompt, cursor.hooks.beforeSubmitPrompt, "Cursor: cài lại không nhân đôi hook")
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(home, { recursive: true, force: true })
  }
})

test("install chạy lại gỡ link skill cũ của minipower, giữ thư mục người dùng", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-prune-"))
  const home = mkdtempSync(join(tmpdir(), "mp-curu-"))
  try {
    const skills = join(dir, ".claude", "skills")
    mkdirSync(skills, { recursive: true })
    // Link tên lá đã đổi, trỏ vào repo minipower — giống bản cài trước khi đổi tên.
    const someLeaf = dirname(listLeafSkills()[0].skillMd)
    const stale = join(skills, "minipower-ten-la-cu")
    symlinkSync(someLeaf, stale, process.platform === "win32" ? "junction" : "dir")
    // Thư mục thật do người dùng tự tạo — không được đụng.
    const mine = join(skills, "minipower-cua-toi")
    mkdirSync(mine)
    writeFileSync(join(mine, "SKILL.md"), "---\nname: minipower-cua-toi\n---\n")
    run(["install", "--client", "claude", "--target", dir, "--no-user-rules"], undefined, { MINIPOWER_CURSOR_HOME: home })
    assert.equal(lstatSync(stale, { throwIfNoEntry: false }), undefined, "link lá cũ phải bị gỡ")
    assert.ok(existsSync(join(mine, "SKILL.md")), "thư mục người dùng giữ nguyên")
    assert.ok(existsSync(join(skills, listLeafSkills()[0].name)), "lá hiện hành vẫn được cài")
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(home, { recursive: true, force: true })
  }
})
