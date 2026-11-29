import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, symlinkSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { INSTALL_EXCLUDE_PREFIXES, ROLES } from "../lib/rules.js"
import { CORE, listLeafSkills } from "../lib/skill-catalog.js"

const HOOKS = dirname(dirname(fileURLToPath(import.meta.url)))
const CLI = join(HOOKS, "..", "..", "..", "cli", "minipower.mjs")
const node = process.execPath
/** stdin cho `init` tương tác: 8 câu trước câu vai (tên, tóm tắt, 4 provider, tên người, danh xưng) để Enter; câu vai không có mặc định. */
const initStdin = (rolesAnswer) => [...Array(8).fill(""), rolesAnswer, ...Array(12).fill("")].join("\n") + "\n"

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
      docs_provider: "local",
      tasks_provider: "none",
      chat_provider: "none",
      code_provider: "local",
      user_name: "Test",
      honorific: "anh",
      roles: ["business-analyst"],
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
    assert.equal(Object.hasOwn(p, "current_phase"), false, "ADR-047 đợt 3: profile.json không còn current_phase")
    assert.ok(existsSync(join(dir, "docs")))
    assert.ok(!existsSync(join(dir, "backend")))
    assert.ok(existsSync(join(dir, "memory", "doc-debt.md")))
    for (const rel of NEW_TREE) assert.ok(existsSync(join(dir, ...rel.split("/"))), `init phải dựng ${rel}/`)
    const user = JSON.parse(readFileSync(join(dir, "memory", "profile.user.json"), "utf8"))
    assert.deepEqual(user.roles, ["business-analyst"], "vai của người ngồi máy này ghi ở profile.user.json")
    const check = run(["init", "--check", "--target", dir])
    assert.match(check, /OK/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** Cây doc-graph `init --check` soát (ADR-047 đợt 3, nháp §16). */
const NEW_TREE = [
  "assets/client",
  "assets/survey",
  "assets/meeting-note",
  "assets/links",
  "assets/archive",
  "workflows",
  "docs/_shared",
  "docs/_governance",
  "delivery",
  "memory/agents",
]

test("init --check FAIL khi thiếu một nhánh cây mới", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-newtree-"))
  try {
    run(["init", "--answers", answersFile(dir), "--target", dir])
    for (const rel of NEW_TREE) {
      const p = join(dir, ...rel.split("/"))
      const moved = `${p}.tam`
      renameSync(p, moved)
      try {
        assert.throws(() => run(["init", "--check", "--target", dir]), new RegExp(`FAIL ${rel}/`), rel)
      } finally {
        renameSync(moved, p)
      }
    }
    assert.match(run(["init", "--check", "--target", dir]), /OK/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("init --check FAIL khi còn cây cũ — từng nhánh, kèm gợi ý migrate", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-oldtree-"))
  try {
    run(["init", "--answers", answersFile(dir), "--target", dir])
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ — mỗi nhánh cây cũ phải bị init --check bắt
    const OLD = ["docs/00-governance", "docs/03-modules", "docs/06-changes", "docs/05-traceability", "brainstorm", "assets/public", "assets/internal"]
    for (const rel of OLD) {
      const p = join(dir, ...rel.split("/"))
      mkdirSync(p, { recursive: true })
      writeFileSync(join(p, "x.md"), "# cũ\n")
      try {
        assert.throws(
          () => run(["init", "--check", "--target", dir]),
          (e) => e.message.includes(`FAIL ${rel} — cây cũ`) && /minipower migrate/.test(e.message),
          rel,
        )
      } finally {
        rmSync(p, { recursive: true, force: true })
      }
    }
    assert.match(run(["init", "--check", "--target", dir]), /OK/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("init hỏi vai: đủ 12 vai `id — title` từ rules.json, không còn câu Phase hiện tại", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-ask-roles-"))
  try {
    const out = execFileSync(node, [CLI, "init", "--target", dir], {
      encoding: "utf8",
      input: initStdin("2 3"),
      stdio: ["pipe", "pipe", "pipe"],
    })
    for (const r of ROLES) assert.ok(out.includes(`) ${r.id} — ${r.title}`), `thiếu vai ${r.id}`)
    assert.doesNotMatch(out, /Phase hiện tại/)
    const p = JSON.parse(readFileSync(join(dir, "memory", "profile.json"), "utf8"))
    assert.equal(Object.hasOwn(p, "current_phase"), false)
    const u = JSON.parse(readFileSync(join(dir, "memory", "profile.user.json"), "utf8"))
    assert.deepEqual(u.roles, [ROLES[1].id, ROLES[2].id])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("init hỏi vai: không có mặc định — Enter trống hỏi lại, hết đầu vào thì dừng, không ghi gì", async (t) => {
  await t.test("Enter trống rồi chọn → nhận vai đã chọn", () => {
    const dir = mkdtempSync(join(tmpdir(), "mp-ask-roles-"))
    try {
      const out = execFileSync(node, [CLI, "init", "--target", dir], {
        encoding: "utf8",
        input: initStdin("\n4"),
        stdio: ["pipe", "pipe", "pipe"],
      })
      assert.match(out, /Chọn ít nhất một vai/)
      assert.ok(!ROLES.some((r) => out.includes(`${r.id} — ${r.title}  ← mặc định`)), "câu vai không được có mặc định")
      const u = JSON.parse(readFileSync(join(dir, "memory", "profile.user.json"), "utf8"))
      assert.deepEqual(u.roles, [ROLES[3].id])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  await t.test("toàn Enter tới hết đầu vào → dừng, chưa ghi profile", () => {
    const dir = mkdtempSync(join(tmpdir(), "mp-ask-roles-"))
    try {
      assert.throws(
        () =>
          execFileSync(node, [CLI, "init", "--target", dir], {
            encoding: "utf8",
            input: Array(20).fill("").join("\n") + "\n",
            stdio: ["pipe", "pipe", "pipe"],
          }),
        /chưa chọn vai/,
      )
      assert.equal(existsSync(join(dir, "memory", "profile.json")), false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

test("gợi ý AGENTS.md — mục Đội và vai đọc members.json, chỉ id vai, không tên người", async (t) => {
  await t.test("có members.json → liệt kê vai của đội, nêu vai lạ", () => {
    const dir = mkdtempSync(join(tmpdir(), "mp-team-"))
    try {
      mkdirSync(join(dir, "memory", "tasks-config"), { recursive: true })
      writeFileSync(
        join(dir, "memory", "tasks-config", "members.json"),
        JSON.stringify({
          people: [
            { open_id: "ou_A", name: "Người Giả A", roles: ["business-analyst", "project-manager"] },
            { open_id: "ou_B", name: "Người Giả B", roles: ["project-manager", "vai-la"] },
          ],
        }),
      )
      const out = run(["init", "--answers", answersFile(dir), "--target", dir])
      assert.match(out, /Mục "Đội và vai"/)
      assert.match(out, /vai của đội: business-analyst, project-manager, vai-la/)
      assert.match(out, /vai không thuộc rules\.json → roles .*: vai-la/)
      assert.doesNotMatch(out, /Người Giả/, "không chép tên người vào prompt AGENTS.md")
      assert.ok(!existsSync(join(dir, "AGENTS.md")))
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  await t.test("chưa có members.json → nói rõ chưa khai, không đoán", () => {
    const dir = mkdtempSync(join(tmpdir(), "mp-noteam-"))
    try {
      const out = run(["init", "--answers", answersFile(dir), "--target", dir])
      assert.match(out, /vai của đội: chưa có memory\/tasks-config\/members\.json/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  await t.test("members.json hỏng → dừng trước khi ghi gì", () => {
    const dir = mkdtempSync(join(tmpdir(), "mp-badteam-"))
    try {
      mkdirSync(join(dir, "memory", "tasks-config"), { recursive: true })
      writeFileSync(join(dir, "memory", "tasks-config", "members.json"), "{ hỏng")
      assert.throws(() => run(["init", "--answers", answersFile(dir), "--target", dir]), /members\.json/)
      assert.ok(!existsSync(join(dir, "memory", "profile.json")), "không dựng cây dở khi members.json hỏng")
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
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
    const input = initStdin("1")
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
      docs_provider: "local",
      tasks_provider: "none",
      chat_provider: "none",
      code_provider: "local",
      user_name: "Test",
      honorific: "anh",
      roles: ["backend-developer"],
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
    assert.ok(existsSync(join(dir, "docs", "_shared", "brd", "_index.md")))
    assert.ok(existsSync(join(dir, "docs", "_template", "feature", "fr.md")))
    assert.ok(existsSync(join(dir, "workflows", "README.md")))
    assert.ok(existsSync(join(dir, "memory", "agents", "README.md")))
    assert.ok(!existsSync(join(dir, "brainstorm"))) // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ — canh init không dựng lại cây cũ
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
    assert.ok(!existsSync(join(dir, "brainstorm"))) // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ — canh init không dựng lại cây cũ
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
      docs_provider: "local",
      tasks_provider: "none",
      chat_provider: "none",
      code_provider: "local",
      user_name: "Test",
      honorific: "anh",
      roles: ["business-analyst"],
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

test("init --check: cây cũ nhận đúng tên (không theo mẫu số, không phân biệt hoa thường), in TRƯỚC nhánh mới thiếu", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-oldname-"))
  try {
    run(["init", "--answers", answersFile(dir), "--target", dir])
    mkdirSync(join(dir, "docs", "01-auth", "dang-nhap"), { recursive: true })
    writeFileSync(join(dir, "docs", "01-auth", "dang-nhap", "fr.md"), "# FR\n")
    assert.match(run(["init", "--check", "--target", dir]), /OK/, "docs/01-auth/ là module của cây mới")

    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ — viết hoa khác vẫn là cây cũ
    mkdirSync(join(dir, "docs", "03-Modules", "ORD"), { recursive: true })
    rmSync(join(dir, "memory", "agents"), { recursive: true, force: true })
    let err = ""
    try {
      run(["init", "--check", "--target", dir])
    } catch (e) {
      err = String(e.stderr)
    }
    const fails = err.split("\n").filter((l) => l.startsWith("FAIL"))
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    assert.match(fails[0] || "", /^FAIL docs\/03-Modules — cây cũ/, `dòng đầu phải là cây cũ:\n${err}`)
    assert.ok(fails.some((l) => l === "FAIL memory/agents/"), err)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("init: đối số vị trí / flag lạ / thiếu giá trị → dừng, không ghi gì", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-init-args-"))
  try {
    const a = answersFile(dir)
    for (const [args, err] of [
      [["init", dir, "--answers", a], /không nhận đối số vị trí/],
      [["init", "--answers", a, "--targte", dir], /flag lạ --targte/],
      [["init", "--answers", a, "--target"], /--target cần giá trị/],
      [["init", "--check", "yes", "--target", dir], /--check không nhận giá trị/],
    ]) {
      assert.throws(() => run(args, dir), err, args.join(" "))
    }
    assert.deepEqual(readdirSync(dir), ["a.json"], "không file nào được ghi")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
