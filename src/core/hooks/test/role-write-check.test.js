/**
 * ADR-047 task 4.3 — lớp kiểm sau bước (`role-write-check`), chạy thật trên repo git tạm:
 * `--snapshot` trước khi gọi agent vai, `--role … --since` khi agent vai trả về. File ngoài vùng
 * → exit 1 liệt kê · trong vùng → exit 0 · file đã đổi trước snapshot không bị tính · không kiểm
 * được (không có git, vai lạ, snapshot hỏng, HEAD đổi) → exit 2.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const BIN = fileURLToPath(new URL("../bin/role-write-check.js", import.meta.url))

const put = (root, rel, text) => {
  const p = join(root, ...rel.split("/"))
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, text)
}
const git = (root, args) => execFileSync("git", args, { cwd: root, encoding: "utf8" })

/** Repo git tạm, đã commit một cây dự án nhỏ. */
function repo() {
  const root = mkdtempSync(join(tmpdir(), "mp-rwc-"))
  git(root, ["init", "-q"])
  git(root, ["config", "user.email", "test@example.com"])
  git(root, ["config", "user.name", "Test"])
  put(root, "docs/ord/dat-hang/fr.md", "# FR v1\n")
  put(root, "backend/src/Order.cs", "class Order {}\n")
  put(root, "memory/open-questions.md", "# Câu hỏi mở\n")
  git(root, ["add", "-A"])
  git(root, ["commit", "-q", "-m", "base"])
  return root
}

function check(root, args) {
  const r = spawnSync(process.execPath, [BIN, ...args], { cwd: root, encoding: "utf8", env: { ...process.env, MP_PROJECT_ROOT: "" } })
  return { code: r.status, out: r.stdout, err: r.stderr }
}

/** Chụp snapshot ra file tạm ngoài repo, như agent chính làm. */
function snapshot(root) {
  const r = check(root, ["--snapshot"])
  assert.equal(r.code, 0, r.err)
  const file = join(mkdtempSync(join(tmpdir(), "mp-rwc-snap-")), "snap.json")
  writeFileSync(file, r.out)
  return file
}

test("--snapshot: JSON liệt kê file đổi so với HEAD + chưa theo dõi, kèm hash", () => {
  const root = repo()
  try {
    put(root, "docs/ord/dat-hang/fr.md", "# FR v2\n")
    put(root, "docs/ord/dat-hang/ac.md", "# AC\n")
    const r = check(root, ["--snapshot"])
    assert.equal(r.code, 0, r.err)
    const s = JSON.parse(r.out)
    assert.equal(s.kind, "minipower-role-write-snapshot")
    assert.match(s.head, /^[0-9a-f]{40}$/)
    assert.deepEqual(Object.keys(s.files).sort(), ["docs/ord/dat-hang/ac.md", "docs/ord/dat-hang/fr.md"])
    for (const h of Object.values(s.files)) assert.match(h, /^[0-9a-f]{64}$/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("--since: chỉ file trong vùng ghi → exit 0", () => {
  const root = repo()
  try {
    const snap = snapshot(root)
    put(root, "docs/ord/dat-hang/fr.md", "# FR v2\n")
    put(root, "docs/ord/dat-hang/ac.md", "# AC mới\n")
    put(root, "memory/agents/business-analyst/lessons.md", "# bài học\n")
    const r = check(root, ["--role", "business-analyst", "--since", snap])
    assert.equal(r.code, 0, r.out + r.err)
    assert.match(r.out, /OK, 3 file đổi sau snapshot, 0 ngoài vùng ghi/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("--since: file ngoài vùng → exit 1, liệt kê file + lý do + vai sở hữu", () => {
  const root = repo()
  try {
    const snap = snapshot(root)
    put(root, "docs/ord/dat-hang/fr.md", "# FR v2\n")
    put(root, "backend/src/Order.cs", "class Order { int Id; }\n")
    put(root, "memory/agents/project-manager/x.md", "ghi nhầm memory vai khác\n")
    unlinkSync(join(root, "memory", "open-questions.md"))
    const r = check(root, ["--role", "business-analyst", "--since", snap])
    assert.equal(r.code, 1, r.out + r.err)
    assert.match(r.out, /2\/4 file đổi sau snapshot nằm ngoài vùng ghi/)
    assert.match(r.out, /FAIL backend\/src\/Order\.cs — ngoài vùng ghi của vai — vai sở hữu: backend-developer/)
    assert.match(r.out, /FAIL memory\/agents\/project-manager\/x\.md/)
    assert.doesNotMatch(r.out, /FAIL docs\/ord/, "fr.md trong vùng không bị liệt kê")
    assert.match(r.out, /Bước chưa đạt/)
    // xoá memory/open-questions.md là việc trong vùng chung → không FAIL; đếm vào 4 file đổi
    assert.doesNotMatch(r.out, /FAIL memory\/open-questions\.md/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("--since: file đã đổi trước snapshot không bị tính; đổi tiếp sau snapshot thì tính", () => {
  const root = repo()
  try {
    put(root, "backend/src/Order.cs", "class Order { /* bước trước */ }\n")
    put(root, "backend/src/New.cs", "class New {}\n")
    const snap = snapshot(root)
    put(root, "docs/ord/dat-hang/fr.md", "# FR v2\n")
    const clean = check(root, ["--role", "business-analyst", "--since", snap])
    assert.equal(clean.code, 0, clean.out + clean.err)
    assert.match(clean.out, /1 file đổi sau snapshot/)

    put(root, "backend/src/New.cs", "class New { /* agent BA sửa tiếp */ }\n")
    const dirty = check(root, ["--role", "business-analyst", "--since", snap])
    assert.equal(dirty.code, 1)
    assert.match(dirty.out, /FAIL backend\/src\/New\.cs/)
    assert.doesNotMatch(dirty.out, /Order\.cs/, "đổi trước snapshot, sau đó không đổi")

    git(root, ["checkout", "--", "backend/src/Order.cs"])
    const reverted = check(root, ["--role", "business-analyst", "--since", snap])
    assert.match(reverted.out, /FAIL backend\/src\/Order\.cs/, "hoàn lại file về HEAD sau snapshot cũng là một lần ghi")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("--since: luật _index.md như lớp chặn trước — mục của vai khác / _index.md bởi vai khác PM → FAIL", () => {
  const root = repo()
  try {
    put(root, "docs/_shared/brd/_index.md", "---\nkind: doc-index\nwriter_default: business-analyst\nsections:\n  - file: 01-a.md\n  - file: 02-b.md\n    writer: solution-architect\n---\n")
    git(root, ["add", "-A"])
    git(root, ["commit", "-q", "-m", "brd"])
    const snap = snapshot(root)
    put(root, "docs/_shared/brd/01-a.md", "# mục BA\n")
    put(root, "docs/_shared/brd/02-b.md", "# mục giao SA\n")
    put(root, "docs/_shared/brd/_index.md", "---\nkind: doc-index\nwriter_default: business-analyst\nsections:\n  - file: 01-a.md\n  - file: 02-b.md\n    writer: solution-architect\n  - file: 03-c.md\n---\n")
    const r = check(root, ["--role", "business-analyst", "--since", snap])
    assert.equal(r.code, 1)
    assert.match(r.out, /FAIL docs\/_shared\/brd\/02-b\.md — mục `02-b\.md` được docs\/_shared\/brd\/_index\.md giao cho solution-architect/)
    assert.match(r.out, /FAIL docs\/_shared\/brd\/_index\.md — đầu mục `_index\.md` chỉ project-manager ghi/)
    assert.doesNotMatch(r.out, /FAIL docs\/_shared\/brd\/01-a\.md/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("--since: file snapshot nằm trong repo không bị tính là lần ghi của vai", () => {
  const root = repo()
  try {
    const r0 = check(root, ["--snapshot"])
    put(root, ".minipower/tmp/snap.json", r0.out)
    put(root, "docs/ord/dat-hang/fr.md", "# FR v2\n")
    const r = check(root, ["--role", "business-analyst", "--since", ".minipower/tmp/snap.json"])
    assert.equal(r.code, 0, r.out + r.err)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("không kiểm được → exit 2, nói rõ: không có repo git · vai lạ · gọi sai · snapshot hỏng · HEAD đổi sau snapshot", () => {
  const plain = mkdtempSync(join(tmpdir(), "mp-rwc-nogit-"))
  const root = repo()
  try {
    const nogit = check(plain, ["--snapshot"])
    assert.equal(nogit.code, 2)
    assert.match(nogit.err, /không nằm trong repo git/)

    const snap = snapshot(root)
    for (const [args, re] of [
      [["--role", "vai-la", "--since", snap], /vai "vai-la" không có/],
      [["--role", "business-analyst"], /thiếu --since/],
      [["--since", snap], /thiếu --role/],
      [["--snapshot", "--role", "business-analyst"], /đối số không nhận/],
      [[], /đối số không nhận|thiếu/],
      [["--role", "business-analyst", "--since", join(plain, "khong-co.json")], /không đọc được snapshot/],
    ]) {
      const r = check(root, args)
      assert.equal(r.code, 2, `${args.join(" ")}: ${r.out}${r.err}`)
      assert.match(r.err, re)
    }

    const bad = join(plain, "bad.json")
    writeFileSync(bad, "{ hỏng")
    assert.match(check(root, ["--role", "business-analyst", "--since", bad]).err, /không phải JSON snapshot/)
    writeFileSync(bad, JSON.stringify({ files: {} }))
    assert.match(check(root, ["--role", "business-analyst", "--since", bad]).err, /không phải snapshot của role-write-check/)

    put(root, "docs/ord/dat-hang/fr.md", "# FR v2\n")
    git(root, ["add", "-A"])
    git(root, ["commit", "-q", "-m", "agent vai tự commit"])
    const moved = check(root, ["--role", "business-analyst", "--since", snap])
    assert.equal(moved.code, 2)
    assert.match(moved.err, /HEAD đổi sau snapshot/)
  } finally {
    rmSync(plain, { recursive: true, force: true })
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Đợt 4 sửa theo bằng chứng chạy thật + review (4.R) ───────────────────────

/** Snapshot đặt ở `.minipower/snap-…json` như router-plan dặn (Claude Code chặn ghi vào `.git/`). */
function snapshotInGit(root, name = "WF-001-01-requirements") {
  const r = check(root, ["--snapshot"])
  assert.equal(r.code, 0, r.err)
  const rel = `.minipower/snap-${name}.json`
  put(root, rel, r.out)
  return rel
}

test("snapshot ở .minipower/ (kể cả khi dự án chưa ignore .minipower/): --since không tính nó là lần ghi", () => {
  const root = repo()
  try {
    const snap = snapshotInGit(root)
    assert.match(git(root, ["status", "--porcelain", "--untracked-files=all"]), /\.minipower\/snap-/, "fixture: .minipower/ chưa ignore — git thấy file snapshot")
    assert.doesNotMatch(JSON.stringify(JSON.parse(check(root, ["--snapshot"]).out).files), /\.minipower\/snap-/, "snapshot không chứa file snapshot")
    put(root, "docs/ord/dat-hang/fr.md", "# FR v2\n")
    const r = check(root, ["--role", "business-analyst", "--since", snap])
    assert.equal(r.code, 0, r.out + r.err)
    assert.match(r.out, /OK, 1 file đổi sau snapshot/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("file điều khiển client bị .gitignore (settings, file trỏ, plugin, opencode.json, link .minipower/core) đổi trong bước vai → FAIL", () => {
  const root = repo()
  const core = mkdtempSync(join(tmpdir(), "mp-rwc-core-"))
  try {
    put(root, ".gitignore", ".claude/\n.opencode/\nopencode.json\n.minipower/\n")
    git(root, ["add", "-A"])
    git(root, ["commit", "-q", "-m", "ignore"])
    put(root, ".claude/settings.json", "{}\n")
    put(root, ".claude/agents/minipower-agent-business-analyst.md", "---\nname: x\n---\n")
    put(root, ".opencode/plugins/lib/parts.ts", "// sinh\n")
    put(root, "opencode.json", "{}\n")
    mkdirSync(join(root, ".minipower"))
    symlinkSync(core, join(root, ".minipower", "core"), "junction")
    const snap = snapshotInGit(root)
    put(root, ".claude/settings.json", '{"hooks":{}}\n')
    put(root, ".claude/agents/minipower-agent-business-analyst.md", "---\nname: x\nhooks: {}\n---\n")
    put(root, ".claude/agents/minipower-agent-moi.md", "mới\n")
    put(root, ".opencode/plugins/lib/parts.ts", "// sửa tay\n")
    put(root, "opencode.json", '{"plugin":[]}\n')
    rmSync(join(root, ".minipower", "core"))
    mkdirSync(join(root, ".minipower", "core"))
    assert.equal(git(root, ["status", "--porcelain", "--untracked-files=all"]), "", "tiền đề: git không thấy gì")
    const r = check(root, ["--role", "business-analyst", "--since", snap])
    assert.equal(r.code, 1, r.out + r.err)
    for (const f of [".claude/settings.json", ".claude/agents/minipower-agent-business-analyst.md", ".claude/agents/minipower-agent-moi.md", ".opencode/plugins/lib/parts.ts", "opencode.json", ".minipower/core"]) {
      assert.match(r.out, new RegExp(`FAIL ${f.replace(/[.]/g, "\\.")} — `), f)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
    rmSync(core, { recursive: true, force: true })
  }
})

test("GIỚI HẠN ĐÃ BIẾT: file sửa BÊN TRONG junction .minipower/core không vào snapshot — chỉ bản thân link được canh (#49)", () => {
  const root = repo()
  const core = mkdtempSync(join(tmpdir(), "mp-rwc-core2-"))
  try {
    put(core, "hooks/lib/rules.json", '{"a":1}\n')
    put(root, ".gitignore", ".minipower/\n")
    git(root, ["add", "-A"])
    git(root, ["commit", "-q", "-m", "ignore"])
    mkdirSync(join(root, ".minipower"))
    symlinkSync(core, join(root, ".minipower", "core"), "junction")
    const snap = snapshotInGit(root)
    assert.doesNotMatch(JSON.stringify(JSON.parse(check(root, ["--snapshot"]).out).files), /core\/hooks/, "snapshot không liệt kê file bên trong junction")
    // agent vai sửa thẳng lõi minipower qua junction (bằng Bash, không qua lớp chặn trước)
    writeFileSync(join(core, "hooks", "lib", "rules.json"), '{"a":2}\n')
    const r = check(root, ["--role", "business-analyst", "--since", snap])
    assert.equal(r.code, 0, r.out + r.err)
    assert.match(r.out, /OK, 0 file đổi sau snapshot/, "lớp kiểm sau bước KHÔNG thấy — cổng duy nhất cho ca này là protected_paths của role-write-guard")
    // đổi chính cái link thì vẫn thấy (CONTROL_FILES)
    rmSync(join(root, ".minipower", "core"))
    mkdirSync(join(root, ".minipower", "core"))
    assert.match(check(root, ["--role", "business-analyst", "--since", snap]).out, /FAIL \.minipower\/core — /)
  } finally {
    rmSync(root, { recursive: true, force: true })
    rmSync(core, { recursive: true, force: true })
  }
})

/** Repo git lồng (chưa theo dõi) ở `rel`, đã commit một file. */
function nested(root, rel, file = "A.cs") {
  const dir = join(root, ...rel.split("/"))
  mkdirSync(dir, { recursive: true })
  git(dir, ["init", "-q"])
  git(dir, ["config", "user.email", "test@example.com"])
  git(dir, ["config", "user.name", "Test"])
  put(dir, file, "x\n")
  git(dir, ["add", "-A"])
  git(dir, ["commit", "-q", "-m", "b"])
  return dir
}

test("repo lồng chưa theo dõi: file đổi bên trong được liệt kê; repo con mới → mọi file nó theo dõi tính là ghi; HEAD repo con đổi → exit 2", () => {
  const root = repo()
  try {
    rmSync(join(root, "backend"), { recursive: true, force: true })
    git(root, ["rm", "-rq", "--cached", "backend"])
    git(root, ["commit", "-q", "-m", "bỏ backend"])
    const be = nested(root, "backend")
    const snap = snapshotInGit(root)
    put(be, "A.cs", "y\n")
    const ba = check(root, ["--role", "business-analyst", "--since", snap])
    assert.equal(ba.code, 1, ba.out + ba.err)
    assert.match(ba.out, /FAIL backend\/A\.cs — ngoài vùng ghi của vai — vai sở hữu: backend-developer/)
    assert.equal(check(root, ["--role", "backend-developer", "--since", snap]).code, 0, "vai backend-developer sửa trong vùng")

    nested(root, "frontend", "App.tsx")
    const fe = check(root, ["--role", "backend-developer", "--since", snap])
    assert.equal(fe.code, 1, "repo con mới frontend/ do vai backend tạo")
    assert.match(fe.out, /FAIL frontend\/App\.tsx/)

    git(be, ["commit", "-qam", "agent tự commit trong repo con"])
    const moved = check(root, ["--role", "backend-developer", "--since", snap])
    assert.equal(moved.code, 2)
    assert.match(moved.err, /HEAD repo con backend đổi sau snapshot/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("submodule: sửa file bên trong được thấy dù submodule đã bẩn trước snapshot (QC sửa sad.md của SA → FAIL, BA sửa fr.md → OK)", () => {
  const src = mkdtempSync(join(tmpdir(), "mp-rwc-subsrc-"))
  const root = repo()
  try {
    git(src, ["init", "-q"])
    git(src, ["config", "user.email", "test@example.com"])
    git(src, ["config", "user.name", "Test"])
    put(src, "ord/f/fr.md", "a\n")
    put(src, "ord/f/sad.md", "s\n")
    git(src, ["add", "-A"])
    git(src, ["commit", "-q", "-m", "d"])
    rmSync(join(root, "docs"), { recursive: true, force: true })
    git(root, ["rm", "-rq", "--cached", "docs"])
    git(root, ["-c", "protocol.file.allow=always", "submodule", "add", "-q", src, "docs"])
    git(root, ["commit", "-q", "-m", "sub"])
    const snapA = snapshotInGit(root, "a")
    put(root, "docs/ord/f/fr.md", "b\n")
    const a = check(root, ["--role", "business-analyst", "--since", snapA])
    assert.equal(a.code, 0, a.out + a.err)
    assert.match(a.out, /OK, 1 file đổi sau snapshot/)
    const snapB = snapshotInGit(root, "b")
    put(root, "docs/ord/f/sad.md", "q\n")
    const b = check(root, ["--role", "quality-control", "--since", snapB])
    assert.equal(b.code, 1, b.out + b.err)
    assert.match(b.out, /FAIL docs\/ord\/f\/sad\.md — .*vai sở hữu: solution-architect/)
  } finally {
    rmSync(root, { recursive: true, force: true })
    rmSync(src, { recursive: true, force: true })
  }
})

test("gitlink (submodule) có file mà không phải repo git đọc được → exit 2, không báo OK; submodule chưa init (rỗng) → bỏ qua", () => {
  const root = repo()
  try {
    const head = git(root, ["rev-parse", "HEAD"]).trim()
    git(root, ["update-index", "--add", "--cacheinfo", `160000,${head},vendor`])
    git(root, ["commit", "-q", "-m", "gitlink"])
    mkdirSync(join(root, "vendor"))
    assert.equal(check(root, ["--snapshot"]).code, 0, "submodule chưa init, thư mục rỗng → không có gì để kiểm")
    put(root, "vendor/x.txt", "x\n")
    assert.equal(git(root, ["status", "--porcelain", "--untracked-files=all"]), "", "tiền đề: git cha không thấy file trong gitlink")
    const r = check(root, ["--snapshot"])
    assert.equal(r.code, 2, r.out + r.err)
    assert.match(r.err, /vendor: thư mục repo con .* git không đọc được/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("giao song song ∥: nhiều --role = hợp vùng ghi; file ngoài mọi vùng → FAIL kèm lý do từng vai", () => {
  const root = repo()
  try {
    const snap = snapshotInGit(root)
    put(root, "docs/ord/dat-hang/fr.md", "# FR v2\n")
    put(root, "docs/_shared/adr/ADR-001.md", "# ADR\n")
    const ok = check(root, ["--role", "business-analyst", "--role", "solution-architect", "--since", snap])
    assert.equal(ok.code, 0, ok.out + ok.err)
    assert.match(ok.out, /vai business-analyst \+ solution-architect — OK, 2 file/)
    assert.equal(check(root, ["--role", "business-analyst", "--since", snap]).code, 1, "một vai: ADR của SA ngoài vùng")
    put(root, "docs/ord/dat-hang/tc.md", "# TC\n")
    const bad = check(root, ["--role", "business-analyst", "--role", "solution-architect", "--since", snap])
    assert.equal(bad.code, 1)
    assert.match(bad.out, /FAIL docs\/ord\/dat-hang\/tc\.md — business-analyst: ngoài vùng ghi của vai; solution-architect: ngoài vùng ghi của vai — vai sở hữu: quality-control/)
    assert.equal(check(root, ["--role", "business-analyst", "--since", snap, "--since", snap]).code, 2, "--since hai lần → gọi sai")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("--since: QC ghi vào BRD (mục chưa có trong _index.md) → nói thẳng ngoài vùng, tài liệu do business-analyst viết", () => {
  const root = repo()
  try {
    put(root, "docs/_shared/brd/_index.md", "---\nkind: doc-index\nwriter_default: business-analyst\nsections:\n  - file: 01-a.md\n---\n")
    git(root, ["add", "-A"])
    git(root, ["commit", "-q", "-m", "brd"])
    const snap = snapshotInGit(root)
    put(root, "docs/_shared/brd/qc-note.md", "góp ý QC\n")
    const r = check(root, ["--role", "quality-control", "--since", snap])
    assert.equal(r.code, 1)
    assert.match(r.out, /FAIL docs\/_shared\/brd\/qc-note\.md — ngoài vùng ghi của vai quality-control — tài liệu `docs\/_shared\/brd` do `business-analyst` viết; ghi góp ý cho vai đó — vai sở hữu: business-analyst/)
    assert.doesNotMatch(r.out, /nhắc project-manager/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── #56 mục 6.2 — lớp kiểm chạy bằng MÁY, không bằng chỉ dẫn cho LLM ─────────
// Trước đây việc chạy `role-write-check` phụ thuộc agent chính đọc chỉ dẫn của `workflow-gate`.
// `role-write-step.js` gắn nó vào hook: `--pre` ở PreToolUse(Agent|Task), `--post` ở SubagentStop.

const STEP_BIN = fileURLToPath(new URL("../bin/role-write-step.js", import.meta.url))

function step(root, args, input) {
  const r = spawnSync(process.execPath, [STEP_BIN, ...args], {
    cwd: root,
    input: JSON.stringify(input),
    encoding: "utf8",
    env: { ...process.env, MP_PROJECT_ROOT: "" },
  })
  return { code: r.status, err: r.stderr }
}
const preIn = (name) => ({ hook_event_name: "PreToolUse", tool_name: "Agent", tool_input: { subagent_type: name, prompt: "x" } })
const postIn = (name) => ({ hook_event_name: "SubagentStop", agent_type: name, agent_id: "a1" })
/** Dự án đã cài minipower: `--pre`/`--post` chỉ làm việc khi có `.minipower/`. */
const installed = (root) => mkdirSync(join(root, ".minipower"), { recursive: true })

test("role-write-step --pre → --post: vai ghi TRONG vùng của mình → exit 0, snapshot bị dọn", () => {
  const root = repo()
  try {
    installed(root)
    assert.equal(step(root, ["--pre"], preIn("minipower-agent-business-analyst")).code, 0)
    put(root, "docs/ord/dat-hang/fr.md", "# FR v2\n")
    const r = step(root, ["--post"], postIn("minipower-agent-business-analyst"))
    assert.equal(r.code, 0, r.err)
    // Snapshot đã xoá → lần --post thứ hai không còn gì để so, phải CHẶN chứ không cho qua im lặng.
    assert.equal(step(root, ["--post"], postIn("minipower-agent-business-analyst")).code, 2)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("role-write-step --post: vai ghi NGOÀI vùng → exit 2, stderr gọi tên file và vai sở hữu", () => {
  const root = repo()
  try {
    installed(root)
    assert.equal(step(root, ["--pre"], preIn("minipower-agent-quality-control")).code, 0)
    put(root, "docs/ord/dat-hang/fr.md", "# QC sửa FR của BA\n")
    const r = step(root, ["--post"], postIn("minipower-agent-quality-control"))
    assert.equal(r.code, 2)
    assert.match(r.err, /ngoài vùng ghi của mình/)
    assert.match(r.err, /docs\/ord\/dat-hang\/fr\.md/)
    assert.match(r.err, /vai sở hữu: business-analyst/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("role-write-step: subagent không phải minipower-agent-* → exit 0, không chụp snapshot", () => {
  const root = repo()
  try {
    installed(root)
    for (const name of ["Explore", "general-purpose", "minipower-agent-khong-co-that", undefined]) {
      assert.equal(step(root, ["--pre"], preIn(name)).code, 0, `pre ${name}`)
      assert.equal(step(root, ["--post"], postIn(name)).code, 0, `post ${name}`)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("role-write-step: dự án chưa cài minipower → exit 0; gọi sai đối số → exit 2", () => {
  const root = repo()
  try {
    assert.equal(step(root, ["--pre"], preIn("minipower-agent-business-analyst")).code, 0, "chưa có .minipower/")
    installed(root)
    assert.equal(step(root, [], preIn("minipower-agent-business-analyst")).code, 2, "thiếu đối số")
    assert.equal(step(root, ["--la"], preIn("minipower-agent-business-analyst")).code, 2, "đối số lạ")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
