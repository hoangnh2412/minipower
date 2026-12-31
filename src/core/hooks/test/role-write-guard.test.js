/**
 * ADR-047 task 4.3 — lớp chặn trước vùng ghi (`role-write-guard`): glob tối thiểu, luật vùng ghi
 * (writes · role_common_writes · mục `_index.md` giao cho vai · `_index.md` chỉ PM), và shim
 * PreToolUse chạy thật như Claude Code gọi (exit 2 = chặn, gọi sai cũng chặn).
 */
import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { cpSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { CASE_FOLD, checkRoleWrite, decideWrite, denyMessage, findRole, globToRegExp, matchGlob, ownersOf, protectedHit, readDocIndex, rolePatterns } from "../lib/role-write-guard.js"
import { ROLE_COMMON_WRITES, ROLES } from "../lib/rules.js"

const BIN = fileURLToPath(new URL("../bin/role-write-guard.js", import.meta.url))
const role = (id) => findRole(id)

/**
 * `realpathSync` BẮT BUỘC, không phải cho đẹp: trên macOS `/var` là symlink tới `/private/var`, mà
 * `spawnSync({cwd})` làm `process.cwd()` của shim trả bản ĐÃ giải symlink. `mkdtempSync` thì trả bản
 * chưa giải ⇒ `file_path` và `projectRoot()` lệch gốc ⇒ `projectRelative()` (dùng `relative()` thuần,
 * `project-paths.js:29`) trả `../…` ⇒ null ⇒ mọi cổng IM LẶNG CHO QUA. Chạy thật trên CI macOS:
 * 5 ca đỏ, và đúng 5 ca đòi "có phản ứng" (chặn / cảnh báo); mọi ca đòi "im lặng" vẫn xanh.
 * Lỗ production cùng gốc đã ghi nhận riêng — xem comment #54; ở đây chỉ làm fixture nói đúng sự thật.
 */
function project(files = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "mp-rwg-")))
  for (const [rel, text] of Object.entries(files)) {
    const p = join(root, ...rel.split("/"))
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, text)
  }
  return root
}

const USER_GUIDE = `---
kind: doc-index
title: Hướng dẫn sử dụng
writer_default: business-analyst   # vai viết mục chưa gán
sections:
  - file: 01-gioi-thieu.md
    title: Giới thiệu
    writer: project-manager
  - file: 02-dang-nhap.md
    title: Đăng nhập
    writer: frontend-developer
  - file: 03-duyet-ho-so.md
    title: Duyệt hồ sơ
---
# đầu mục
`
const UG = "docs/_shared/guide/user-guide"

test("glob tối thiểu: * không qua /, ** qua /, ? một ký tự", () => {
  assert.ok(matchGlob("docs/*/*/fr.md", "docs/ord/dat-hang/fr.md"))
  assert.ok(!matchGlob("docs/*/*/fr.md", "docs/ord/a/b/fr.md"), "* không qua /")
  assert.ok(!matchGlob("docs/*/*/fr.md", "docs/ord/dat-hang/fr.mdx"))
  assert.ok(matchGlob("docs/_shared/brd/**", "docs/_shared/brd/01-x.md"))
  assert.ok(matchGlob("docs/_shared/brd/**", "docs/_shared/brd/a/b/c.md"), "** qua /")
  assert.ok(!matchGlob("docs/_shared/brd/**", "docs/_shared/brdx/01.md"))
  assert.ok(matchGlob("a/**/b.md", "a/b.md"), "a/**/b khớp cả a/b")
  assert.ok(matchGlob("a/**/b.md", "a/x/y/b.md"))
  assert.ok(matchGlob("workflows/*/??-plan.md", "workflows/WF-001-x/03-plan.md"))
  assert.ok(!matchGlob("workflows/*/??-plan.md", "workflows/WF-001-x/3-plan.md"), "? đúng một ký tự")
  assert.ok(!matchGlob("workflows/*/??-plan.md", "workflows/WF-001-x/0/-plan.md"), "? không khớp /")
  assert.ok(!matchGlob(".gitlab-ci.yml", "xgitlab-ci.yml"), "dấu . là chữ, không phải ký tự đại diện")
  assert.ok(matchGlob("docs/_shared/changes/CR-*.md", "docs/_shared/changes/CR-012.md"))
  assert.equal(globToRegExp("a+b(c)").test("a+b(c)"), true, "ký tự regex được thoát")
})

test("role_common_writes: {role} thay bằng id vai, cộng vào writes", () => {
  const ba = role("business-analyst")
  const p = rolePatterns(ba)
  assert.deepEqual(p.slice(0, ba.writes.length), ba.writes)
  assert.ok(p.includes("memory/agents/business-analyst/**"))
  assert.ok(p.includes("workflows/*/??-review-business-analyst.md"))
  assert.ok(ROLE_COMMON_WRITES.every((c) => !c.includes("{role}") || !p.includes(c)), "không còn {role} chưa thay")
})

test("vùng ghi: ngoài vùng chặn · trong vùng cho · memory riêng vai · file review của chính vai", () => {
  const root = project()
  try {
    const ba = role("business-analyst")
    const ok = (rel, r = ba) => decideWrite(rel, r, root).allow
    assert.equal(ok("docs/ord/dat-hang/fr.md"), true, "trong writes")
    assert.equal(ok("backend/src/Order.cs"), false, "ngoài vùng")
    assert.equal(ok("docs/ord/dat-hang/tc.md"), false, "tc.md của quality-control")
    assert.equal(ok("memory/agents/business-analyst/lessons.md"), true, "memory của chính vai")
    assert.equal(ok("memory/agents/project-manager/lessons.md"), false, "memory của vai khác")
    assert.equal(ok("memory/open-questions.md"), true)
    assert.equal(ok("memory/doc-debt.md"), true)
    assert.equal(ok("memory/decision-log.md"), false, "decision-log thuộc project-manager")
    assert.equal(ok("workflows/WF-001-x/05-review-business-analyst.md"), true, "file bước review của chính vai")
    assert.equal(ok("workflows/WF-001-x/05-review-solution-architect.md"), false, "file review của vai khác")
    assert.equal(ok("workflows/WF-001-x/workflow.yaml"), false, "workflow.yaml chỉ agent chính ghi")
    assert.equal(decideWrite(null, ba, root).allow, false, "ngoài dự án")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("gốc dự án và file_path là hai cách viết của cùng một chỗ (macOS /var → /private/var) → so trên đường dẫn thật", () => {
  // CI macOS 2026-11-30: shim nhận gốc = cwd (đường dẫn thật) còn file_path theo đường dẫn chữ → ghi trong vùng bị chặn oan
  const real = project()
  const alias = join(mkdtempSync(join(tmpdir(), "mp-rwg-alias-")), "du-an")
  try {
    symlinkSync(real, alias, process.platform === "win32" ? "junction" : "dir")
    const ba = role("business-analyst")
    const viaAlias = checkRoleWrite(join(alias, "docs", "ord", "f", "fr.md"), ba, real)
    assert.equal(viaAlias.allow, true, `file qua đường dẫn bí danh, gốc thật: ${viaAlias.why}`)
    assert.equal(viaAlias.rel, "docs/ord/f/fr.md")
    const rootAlias = checkRoleWrite(join(real, "docs", "ord", "f", "fr.md"), ba, alias)
    assert.equal(rootAlias.allow, true, `file đường dẫn thật, gốc bí danh: ${rootAlias.why}`)
    assert.equal(checkRoleWrite(join(alias, "backend", "src", "Order.cs"), ba, real).allow, false, "qua bí danh vẫn theo vùng ghi")
    assert.equal(checkRoleWrite(join(alias, "..", "khac.md"), ba, real).allow, false, "ra ngoài qua bí danh vẫn chặn")
  } finally {
    rmSync(dirname(alias), { recursive: true, force: true })
    rmSync(real, { recursive: true, force: true })
  }
})

test("ngoài dự án: đường dẫn tuyệt đối khác gốc, `..` thoát ra → chặn", () => {
  const root = project()
  try {
    const ba = role("business-analyst")
    const out = checkRoleWrite(join(tmpdir(), "khac", "docs", "ord", "f", "fr.md"), ba, root)
    assert.equal(out.allow, false)
    assert.match(out.why, /ngoài dự án/)
    assert.equal(checkRoleWrite("../docs/ord/f/fr.md", ba, root).allow, false)
    assert.equal(checkRoleWrite(join(root, "docs", "ord", "f", "fr.md"), ba, root).allow, true, "tuyệt đối trong gốc → cho")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("_index.md: file mục được giao → cho; giao vai khác → chặn (kể cả khi writes khớp); chưa có mục → chặn", () => {
  const root = project({ [`${UG}/_index.md`]: USER_GUIDE })
  try {
    const ok = (rel, id) => decideWrite(rel, role(id), root).allow
    assert.equal(ok(`${UG}/02-dang-nhap.md`, "frontend-developer"), true, "writer = frontend-developer")
    assert.equal(ok(`${UG}/01-gioi-thieu.md`, "project-manager"), true, "writer = project-manager")
    assert.equal(ok(`${UG}/03-duyet-ho-so.md`, "business-analyst"), true, "mục không có writer → writer_default")
    assert.equal(ok(`${UG}/02-dang-nhap.md`, "business-analyst"), false, "BA có writes …/user-guide/** nhưng mục giao frontend")
    assert.equal(ok(`${UG}/03-duyet-ho-so.md`, "frontend-developer"), false)
    const missing = decideWrite(`${UG}/04-moi.md`, role("business-analyst"), root)
    assert.equal(missing.allow, false, "file mục chưa có trong _index.md")
    assert.match(missing.why, /chưa có trong .*_index\.md — nhắc project-manager thêm mục/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("_index.md chỉ project-manager ghi — vai khác (kể cả vai có writes …/**) → chặn", () => {
  const root = project({ [`${UG}/_index.md`]: USER_GUIDE })
  try {
    for (const r of ROLES) {
      const d = decideWrite(`${UG}/_index.md`, r, root)
      assert.equal(d.allow, r.id === "project-manager", `${r.id}: ${d.why}`)
    }
    assert.equal(decideWrite("docs/_shared/brd/_index.md", role("business-analyst"), root).allow, false)
    assert.equal(decideWrite("docs/_shared/brd/_index.md", role("project-manager"), root).allow, true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("_index.md hỏng YAML / sai khuôn → chặn mọi file của tài liệu đó, báo rõ — không rơi về writes", async (t) => {
  const cases = {
    "YAML hỏng (nháy không đóng)": '---\nkind: doc-index\nsections:\n  - file: "01.md\n---\n',
    "YAML hỏng (khoá trùng)": "---\nkind: doc-index\nkind: doc-index\n---\n",
    "thiếu frontmatter": "# không có frontmatter\n",
    "sai kind": "---\nkind: workflow\n---\n",
    "mục thiếu file": "---\nkind: doc-index\nsections:\n  - title: không có file\n---\n",
  }
  for (const [name, text] of Object.entries(cases)) {
    await t.test(name, () => {
      const root = project({ "docs/_shared/brd/_index.md": text })
      try {
        const d = decideWrite("docs/_shared/brd/01.md", role("business-analyst"), root)
        assert.equal(d.allow, false, "BA có writes docs/_shared/brd/** nhưng đầu mục hỏng → chặn")
        assert.match(d.why, /_index\.md hỏng/)
      } finally {
        rmSync(root, { recursive: true, force: true })
      }
    })
  }
})

test("tài liệu dùng chung không có _index.md (adr/, incidents/) → theo writes", () => {
  const root = project({ "docs/_shared/adr/README.md": "# ADR\n" })
  try {
    assert.equal(decideWrite("docs/_shared/adr/ADR-001-x.md", role("solution-architect"), root).allow, true)
    assert.equal(decideWrite("docs/_shared/adr/ADR-001-x.md", role("business-analyst"), root).allow, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})


/**
 * Chạy shim như Claude Code: stdin JSON PreToolUse, cwd = gốc dự án. `agent` = `agent_type` của
 * người gọi — Claude Code chỉ gửi khi subagent gọi tool; undefined = agent chính (không có trường).
 */
function guard(root, input, args = []) {
  const r = spawnSync(process.execPath, [BIN, ...args], {
    cwd: root,
    input: typeof input === "string" ? input : JSON.stringify(input),
    encoding: "utf8",
    env: { ...process.env, MP_PROJECT_ROOT: "" },
  })
  return { code: r.status, err: r.stderr }
}
const write = (root, rel, agent, tool = "Write") => ({
  session_id: "s",
  hook_event_name: "PreToolUse",
  tool_name: tool,
  tool_input: { file_path: join(root, ...rel.split("/")), content: "x" },
  ...(agent === undefined ? {} : { agent_type: agent, agent_id: "a1" }),
})
const AG = (id) => `minipower-agent-${id}`

test("shim theo agent_type: vai đúng vùng → 0 · ngoài vùng → 2 kèm file, vai, vùng ghi, cách làm đúng", () => {
  const root = project({ [`${UG}/_index.md`]: USER_GUIDE })
  try {
    assert.equal(guard(root, write(root, "docs/ord/dat-hang/fr.md", AG("business-analyst"))).code, 0)
    const r = guard(root, write(root, "backend/src/Order.cs", AG("business-analyst")))
    assert.equal(r.code, 2)
    assert.match(r.err, /backend\/src\/Order\.cs/)
    assert.match(r.err, /vai business-analyst/)
    assert.match(r.err, /Vùng ghi của business-analyst: `assets\/survey\/\*\*`/)
    assert.match(r.err, /ghi góp ý cho vai sở hữu \(backend-developer\)/)
    const idx = guard(root, write(root, `${UG}/_index.md`, AG("solution-architect"), "Edit"))
    assert.equal(idx.code, 2, "_index.md bởi vai khác PM")
    assert.match(idx.err, /chỉ project-manager ghi/)
    const nb = { tool_name: "NotebookEdit", tool_input: { notebook_path: join(root, "data", "x.ipynb") }, agent_type: AG("data-engineer") }
    assert.equal(guard(root, nb).code, 0, "NotebookEdit đọc notebook_path")
    const both = {
      tool_name: "NotebookEdit",
      tool_input: { file_path: join(root, "backend", "a.ipynb"), notebook_path: join(root, "memory", "x.ipynb") },
      agent_type: AG("backend-developer"),
    }
    assert.equal(guard(root, both).code, 2, "có cả file_path lẫn notebook_path → kiểm cả hai")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("shim: ngoài vùng khoá — không agent_type (agent chính) → 0 · subagent khác (general-purpose) → 0 · minipower-agent-{lạ} → 2", () => {
  const root = project()
  try {
    assert.equal(guard(root, write(root, "workflows/WF-001-x/workflow.yaml", undefined)).code, 0, "agent chính ghi workflow.yaml")
    assert.equal(guard(root, write(root, "backend/src/Order.cs", "general-purpose")).code, 0, "subagent ngoài minipower")
    const odd = guard(root, write(root, "docs/ord/f/fr.md", AG("xyz")))
    assert.equal(odd.code, 2)
    assert.match(odd.err, /agent minipower-agent-xyz: vai "xyz" không có trong rules\.json/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── #49 — vùng khoá `protected_paths`, kiểm trước nhánh thoát sớm ─────────────

test("protectedHit: chỉ `.minipower/core/**`, không nới ra cả `.minipower/**` (clients.json · snap-*.json · minipower.sqlite · VERSION là file dự án ghi hợp lệ)", () => {
  const root = project()
  try {
    assert.equal(protectedHit(".minipower/core/hooks/lib/rules.json", root), ".minipower/core/**")
    assert.equal(protectedHit(join(root, ".minipower", "core", "x.js"), root), ".minipower/core/**")
    for (const p of [".minipower/clients.json", ".minipower/snap-WF-001-01.json", ".minipower/minipower.sqlite", ".minipower/VERSION", ".minipower/core-khac/x.js", "docs/ord/f/fr.md"]) {
      assert.equal(protectedHit(p, root), null, p)
    }
    assert.equal(protectedHit(join(tmpdir(), "khac", "x.js"), root), null, "ngoài dự án — lần ghi vào repo khác, lớp này không thấy")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("#56 — `AGENTS.md` · `CLAUDE.md` KHÔNG phải vùng khoá: agent chính ghi được, agent vai vẫn bị chặn-mặc-định", () => {
  const root = project()
  try {
    // Chủ repo chốt 2026-12-31: file gốc dự án thì agent chính đọc / ghi được. Khác `.minipower/core/**`
    // (khoá với mọi caller) — ở đây chỉ agent vai bị chặn, vì quy ước làm việc không thuộc vai nào.
    for (const rel of ["AGENTS.md", "CLAUDE.md"]) {
      assert.equal(protectedHit(rel, root), null, `${rel} — không nằm trong protected_paths`)
      assert.deepEqual(ownersOf(rel, root), [], `${rel} — không giao vai nào`)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("#56 — năm file gốc dự án nằm trong main_agent_writes → agent chính ghi, 0 cảnh báo", () => {
  const root = mpProject()
  try {
    for (const rel of ["AGENTS.md", "CLAUDE.md", "README.md", "FAQ.md", "INIT.md"]) {
      const r = guard(root, write(root, rel, undefined))
      assert.equal(r.code, 0, `${rel} → 0`)
      assert.doesNotMatch(r.err, /main_agent_writes/, `${rel}: trong vùng thì không cảnh báo`)
    }
    // Không nới sang file cùng tên ở thư mục con, cũng không sang tên khác ở gốc.
    for (const rel of ["docs/AGENTS.md", "backend/CLAUDE.md", "FAQ-khac.md"]) {
      const r = guard(root, write(root, rel, undefined))
      assert.match(r.err, /main_agent_writes/, `${rel}: ngoài vùng thì phải cảnh báo`)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("#56 — ba tài liệu điều hướng gốc dự án thuộc project-manager; `docs/README.md` không đổi chủ", () => {
  const root = project()
  try {
    // Hai tầng độc lập: `main_agent_writes` cho agent chính, `roles[].writes` cho agent vai.
    // Ba file này có cả hai — agent chính ghi được, và PM là vai chịu trách nhiệm nội dung.
    for (const rel of ["README.md", "FAQ.md", "INIT.md"]) {
      assert.deepEqual(ownersOf(rel, root), ["project-manager"], rel)
    }
    assert.deepEqual(ownersOf("docs/README.md", root), ["project-manager"], "vốn đã của PM")
    assert.deepEqual(ownersOf("FAQ-khac.md", root), [], "không nới sang tên khác ở gốc")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("shim: `.minipower/core/**` → exit 2 với MỌI caller (agent chính · subagent lạ · agent vai · vai lạ); `.minipower/` còn lại → 0", () => {
  const root = project()
  try {
    for (const agent of [undefined, "general-purpose", AG("business-analyst"), AG("xyz")]) {
      const r = guard(root, write(root, ".minipower/core/hooks/lib/rules.json", agent, "Edit"))
      assert.equal(r.code, 2, `${agent ?? "agent chính"}: ${r.err}`)
      assert.match(r.err, /khớp vùng khoá `\.minipower\/core\/\*\*`/, `${agent ?? "agent chính"}`)
      assert.match(r.err, /mở issue ở repo minipower/, `${agent ?? "agent chính"}`)
    }
    for (const rel of [".minipower/clients.json", ".minipower/snap-WF-001-01.json", ".minipower/VERSION"]) {
      assert.equal(guard(root, write(root, rel, undefined)).code, 0, `agent chính vẫn ghi được ${rel}`)
    }
    const nb = {
      tool_name: "NotebookEdit",
      tool_input: { notebook_path: join(root, ".minipower", "core", "x.ipynb") },
    }
    assert.equal(guard(root, nb).code, 2, "notebook_path cũng qua vùng khoá")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("shim ở thư mục rỗng (không có gì của minipower, cài kiểu plugin): Write của agent chính / subagent khác → 0", () => {
  const empty = mkdtempSync(join(tmpdir(), "mp-rwg-empty-"))
  try {
    assert.equal(guard(empty, write(empty, "src/app.ts", undefined)).code, 0)
    assert.equal(guard(empty, write(empty, "src/app.ts", "general-purpose")).code, 0)
    assert.equal(guard(empty, { tool_name: "Write" }).code, 0, "agent chính: không cần tool_input — không bị giới hạn")
  } finally {
    rmSync(empty, { recursive: true, force: true })
  }
})

test("shim gọi sai → exit 2, không cho qua im lặng: có đối số (--role cũ) · stdin hỏng · agent_type sai kiểu · agent vai không có đường dẫn", () => {
  const root = project()
  try {
    const input = write(root, "docs/ord/f/fr.md", AG("business-analyst"))
    for (const [inp, args, re] of [
      [input, ["--role", "business-analyst"], /không nhận đối số/],
      [write(root, "docs/ord/f/fr.md", undefined), ["--role", "business-analyst"], /không nhận đối số/],
      ["{ hỏng", [], /stdin không phải JSON/],
      ["[]", [], /không phải object JSON/],
      [{ ...input, agent_type: 3 }, [], /agent_type không phải chuỗi khác rỗng/],
      [{ ...input, agent_type: "" }, [], /agent_type không phải chuỗi khác rỗng/],
      [{ tool_name: "Write", tool_input: {}, agent_type: AG("business-analyst") }, [], /không thấy tool_input\.file_path/],
    ]) {
      const r = guard(root, inp, args)
      assert.equal(r.code, 2, `${JSON.stringify(inp).slice(0, 60)}: ${r.err}`)
      assert.match(r.err, re)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Đợt 4 sửa theo review (4.R) ───────────────────────────────────────────────

test("`..` / `\\` / `//` ở giữa đường dẫn được chuẩn hoá trước khi so glob — vượt vùng hoặc ra ngoài dự án → chặn", () => {
  const root = project()
  try {
    const be = role("backend-developer")
    for (const p of ["backend/../memory/decision-log.md", "backend\\..\\memory\\decision-log.md", "./backend/./../memory/decision-log.md", "backend//../memory/x.md"]) {
      const r = checkRoleWrite(p, be, root)
      assert.equal(r.allow, false, `${p}: ${r.why}`)
      assert.equal(r.rel, p.endsWith("x.md") ? "memory/x.md" : "memory/decision-log.md", p)
    }
    assert.equal(checkRoleWrite("backend/../../outside.txt", be, root).allow, false)
    assert.equal(checkRoleWrite("backend/../../outside.txt", be, root).rel, null, "ra ngoài dự án")
    const fe = checkRoleWrite("frontend/../.claude/agents/minipower-agent-frontend-developer.md", role("frontend-developer"), root)
    assert.equal(fe.allow, false, "vai không sửa được file trỏ của chính mình qua ..")
    assert.equal(checkRoleWrite("backend/src/../src/Order.cs", be, root).allow, true, "`..` vẫn trong vùng → cho")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("thông điệp: mục chưa có trong _index.md — vai không phải writer_default → ngoài vùng ghi, tài liệu do writer_default viết; writer_default → nhắc PM thêm mục; PM → thêm mục", () => {
  const root = project({ "docs/_shared/brd/_index.md": "---\nkind: doc-index\nwriter_default: business-analyst\nsections:\n  - file: 01.md\n---\n" })
  try {
    const qc = checkRoleWrite("docs/_shared/brd/qc-note.md", role("quality-control"), root)
    assert.equal(qc.allow, false)
    assert.match(qc.why, /^ngoài vùng ghi của vai quality-control — tài liệu `docs\/_shared\/brd` do `business-analyst` viết; ghi góp ý cho vai đó$/)
    assert.deepEqual(qc.owners, ["business-analyst"])
    assert.match(denyMessage("x", role("quality-control"), qc), /ghi góp ý cho vai sở hữu \(business-analyst\)/)
    assert.doesNotMatch(qc.why, /nhắc project-manager/, "không bảo QC nhắc PM thêm mục vào BRD")
    const ba = checkRoleWrite("docs/_shared/brd/14-moi.md", role("business-analyst"), root)
    assert.match(ba.why, /`14-moi\.md` chưa có trong docs\/_shared\/brd\/_index\.md — nhắc project-manager thêm mục/)
    const pm = checkRoleWrite("docs/_shared/brd/14-moi.md", role("project-manager"), root)
    assert.match(pm.why, /chưa có trong docs\/_shared\/brd\/_index\.md — thêm mục vào đầu mục trước khi ghi/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("đoạn `_…` ngay dưới docs/ chỉ khớp mẫu viết literal: docs/*/*/X.md không lan sang docs/_shared/<doc>/X.md", () => {
  const root = project()
  try {
    const ok = (rel, id) => decideWrite(rel, role(id), root).allow
    assert.equal(ok("docs/_shared/adr/fr.md", "business-analyst"), false, "fr.md trong adr (của SA)")
    assert.equal(ok("docs/_shared/runbook/uc.md", "business-analyst"), false)
    assert.equal(ok("docs/_shared/presales/sad.md", "solution-architect"), false)
    assert.equal(ok("docs/_shared/deploy/tc.md", "quality-control"), false)
    assert.equal(ok("docs/_governance/x/fr.md", "business-analyst"), false)
    assert.equal(ok("docs/_template/x/fr.md", "business-analyst"), false)
    assert.equal(ok("docs/ord/dat-hang/fr.md", "business-analyst"), true, "module thường vẫn khớp")
    assert.equal(ok("docs/_shared/adr/ADR-001-x.md", "solution-architect"), true, "mẫu literal docs/_shared/adr/** vẫn khớp")
    assert.equal(matchGlob("docs/*/*/fr.md", "docs/_shared/adr/fr.md"), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("hoa thường trên FS không phân biệt (win32 / darwin): _INDEX.md, _SHARED → cùng luật như chữ thường", { skip: !CASE_FOLD && "FS phân biệt hoa thường" }, () => {
  const root = project({
    "docs/_shared/brd/_index.md": "---\nkind: doc-index\nwriter_default: business-analyst\nsections:\n  - file: 01.md\n---\n",
    "docs/_shared/adr/README.md": "# ADR\n",
  })
  try {
    const sa = role("solution-architect")
    assert.equal(checkRoleWrite(join(root, "docs", "_shared", "adr", "_INDEX.md"), sa, root).allow, false, "_INDEX.md = đầu mục → chỉ PM")
    assert.equal(checkRoleWrite(join(root, "docs", "_SHARED", "brd", "sad.md"), sa, root).allow, false, "_SHARED/brd → theo _index.md của brd")
    assert.equal(checkRoleWrite(join(root, "docs", "_shared", "BRD", "01.MD"), role("business-analyst"), root).allow, true, "mục 01.md khác hoa vẫn là mục của BA")
    assert.equal(decideWrite("DOCS/_SHARED/presales/sad.md", sa, root, new Map(), true).allow, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("hoa thường khi so phân biệt (ci=false, như linux): sai hoa thường thì chặn", () => {
  const root = project()
  try {
    assert.equal(decideWrite("docs/ord/dat-hang/FR.md", role("business-analyst"), root, new Map(), false).allow, false)
    assert.equal(decideWrite("docs/ord/dat-hang/fr.md", role("business-analyst"), root, new Map(), false).allow, true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("symlink / junction trong vùng ghi trỏ chỗ khác → quyết theo đường dẫn thật; đích ngoài dự án → chặn", () => {
  const root = project({ "memory/decision-log.md": "# DEC\n" })
  const outside = mkdtempSync(join(tmpdir(), "mp-rwg-out-"))
  try {
    mkdirSync(join(root, "backend"), { recursive: true })
    symlinkSync(join(root, "memory"), join(root, "backend", "mem"), "junction")
    symlinkSync(outside, join(root, "backend", "out"), "junction")
    const be = role("backend-developer")
    const viaMem = checkRoleWrite(join(root, "backend", "mem", "decision-log.md"), be, root)
    assert.equal(viaMem.allow, false, viaMem.why)
    assert.equal(viaMem.real, "memory/decision-log.md")
    assert.match(viaMem.why, /đường dẫn thật `memory\/decision-log\.md`/)
    assert.equal(checkRoleWrite(join(root, "backend", "mem", "moi", "x.md"), be, root).allow, false, "file chưa có dưới junction — theo thư mục cha có thật")
    const viaOut = checkRoleWrite(join(root, "backend", "out", "x.cs"), be, root)
    assert.equal(viaOut.allow, false)
    assert.match(viaOut.why, /ngoài dự án/)
    assert.equal(checkRoleWrite(join(root, "backend", "src", "Order.cs"), be, root).allow, true, "đường dẫn thường vẫn cho")
  } finally {
    rmSync(root, { recursive: true, force: true })
    rmSync(outside, { recursive: true, force: true })
  }
})

// ── #46-A / #30 — owner cho mọi đường dẫn convention `docs/` khai ────────────

const SKELETON = fileURLToPath(new URL("../../docs-skeleton", import.meta.url))

/**
 * Mọi đường dẫn `docs/` mà convention khai: cây `docs-skeleton/` nguyên trạng, cộng tầng module
 * (`docs/{module}/`) và tầng feature (`docs/{module}/{feature}/`) sinh từ chính `_template/` —
 * đúng cách `docs-skeleton/README.md` § Cách dùng bảo người làm (copy `_template/…` sang).
 * Thêm file vào skeleton mà quên owner ⇒ test dưới FAIL, không phải phát hiện bằng mắt.
 */
function conventionPaths() {
  const out = []
  const walk = (rel) => {
    for (const e of readdirSync(join(SKELETON, ...(rel ? rel.split("/") : [])), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name
      if (e.isDirectory()) walk(r)
      else out.push(`docs/${r}`)
    }
  }
  walk("")
  const tpl = (sub) => readdirSync(join(SKELETON, "_template", sub)).filter((n) => n.endsWith(".md"))
  for (const n of new Set([...tpl("module"), "README.md"])) out.push(`docs/ord/${n}`)
  for (const n of tpl("feature")) out.push(`docs/ord/dat-hang/${n}`)
  return [...new Set(out)]
}

test("bất biến: mọi đường dẫn convention `docs/` khai có ĐÚNG MỘT vai ghi được — 0 file không owner, 0 file nhiều owner", () => {
  const root = mkdtempSync(join(tmpdir(), "mp-rwg-skel-"))
  try {
    cpSync(SKELETON, join(root, "docs"), { recursive: true })
    const paths = conventionPaths()
    assert.ok(paths.length >= 40, `tiền đề: corpus đủ lớn (${paths.length})`)
    const none = []
    const multi = []
    for (const p of paths) {
      const owners = ownersOf(p, root)
      if (!owners.length) none.push(p)
      else if (owners.length > 1) multi.push(`${p} → ${owners.join(", ")}`)
    }
    assert.deepEqual(none, [], "không vai nào ghi được — decideWrite mặc định từ chối, nên đây là CHẶN, không phải mở")
    assert.deepEqual(multi, [], "nhiều vai cùng ghi được — hai owner cho một file")
    // `_template/project/section.md` (#46-B làm sau) đã có owner sẵn để lúc tạo không bị chặn
    assert.deepEqual(ownersOf("docs/_template/project/section.md", root), ["business-analyst"])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("hồi quy #30: file module-level `docs/{module}/sad.md` nay ghi được — hook không còn thưởng cho subfolder giả", () => {
  const root = project()
  try {
    const owner = (rel) => ownersOf(rel, root)
    assert.deepEqual(owner("docs/iam/sad.md"), ["solution-architect"], "trước patch: 0 vai → SA phải tạo subfolder giả mới ghi được")
    assert.deepEqual(owner("docs/iam/db.md"), ["solution-architect"])
    assert.deepEqual(owner("docs/iam/api.md"), ["solution-architect"])
    assert.deepEqual(owner("docs/iam/nfr.md"), ["business-analyst"], "nfr module-level là của BA (#46 F3)")
    assert.deepEqual(owner("docs/iam/README.md"), ["project-manager"])
    assert.deepEqual(owner("docs/iam/permission-catalog.md"), ["solution-architect"], "bảng tra module-level ngoài 5 tên chuẩn")
    assert.deepEqual(owner("docs/README.md"), ["project-manager"])
    assert.deepEqual(owner("docs/_governance/docs-convention.md"), ["project-manager"])
    assert.deepEqual(owner("docs/_governance/doc-versioning.md"), ["project-manager"])
    assert.deepEqual(owner("docs/_governance/lessons.md"), ["project-manager"])
    // #56 — quy ước đặc thù về vai giữ nghiệp vụ: từ điển thuật ngữ là tài sản của BA, không của PM.
    assert.deepEqual(owner("docs/_governance/business-glossary.md"), ["business-analyst"])
    // Khai tường minh thay `_governance/**`: file governance MỚI chưa ai nhận ⇒ C5 báo "không vai nào",
    // buộc người thêm file phải chọn chủ. Đổi lại: mỗi file mới tốn một dòng trong `writes`.
    assert.deepEqual(owner("docs/_governance/quy-uoc-moi.md"), [], "file governance chưa khai chủ")
    assert.deepEqual(owner("docs/_shared/changes/README.md"), ["project-manager"])
    // GIỚI HẠN ĐÃ BIẾT: `docs/iam/xxx/sad.md` vẫn được phép vì KHÔNG phân biệt được bằng đường dẫn
    // với tầng feature hợp lệ `docs/{module}/{feature}/sad.md`. Phân biệt feature thật / giả cần sổ
    // feature ở `{module}/README.md` (#46-B) hoặc luật khung của #45 — không làm bằng glob.
    assert.deepEqual(owner("docs/iam/xxx/sad.md"), ["solution-architect"], "tầng feature — xem comment trên")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("mục khai `X/README.md` là đầu mục của folder X/ — file lồng sâu trong folder đó theo cùng writer", () => {
  const DG = "docs/_shared/guide/dev-guide"
  const root = project({
    [`${DG}/_index.md`]: "---\nkind: doc-index\nwriter_default: solution-architect\nsections:\n  - file: getting-started.md\n  - file: authentication/README.md\n  - file: multitenancy/request-scope.md\n    writer: backend-developer\n---\n",
  })
  try {
    const ok = (rel, id) => decideWrite(rel, role(id), root).allow
    assert.equal(ok(`${DG}/authentication/README.md`, "solution-architect"), true, "chính mục")
    assert.equal(ok(`${DG}/authentication/appsettings.md`, "solution-architect"), true, "file lồng sâu — writer của đầu mục folder")
    assert.equal(ok(`${DG}/authentication/appsettings.md`, "business-analyst"), false)
    assert.deepEqual(ownersOf(`${DG}/authentication/current-user.md`, root), ["solution-architect"])
    // folder không có đầu mục `README.md` → vẫn là "mục chưa khai", không ai ghi
    assert.deepEqual(ownersOf(`${DG}/multitenancy/helper.md`, root), [])
    const chua = decideWrite(`${DG}/multitenancy/helper.md`, role("solution-architect"), root)
    assert.equal(chua.allow, false, chua.why)
    assert.match(chua.why, /chưa có trong .*_index\.md/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("_index.md có BOM UTF-8 → đọc được như không có BOM", () => {
  const root = project({ "docs/_shared/brd/_index.md": "\uFEFF---\nkind: doc-index\nwriter_default: business-analyst\nsections:\n  - file: 01.md\n---\n" })
  try {
    assert.deepEqual(readDocIndex(root, "docs/_shared/brd"), { writer_default: "business-analyst", sections: [{ file: "01.md", writer: null }] })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ─── #54 hình (a) nhịp 1 — vùng ghi của agent chính: CẢNH BÁO, chưa chặn ──────
//
// Nhịp 1 cố ý exit 0 (#54 mục 5.3): đo được 195/688 file (28%) agent chính ghi không thuộc `writes`
// của vai nào, bật thẳng exit 2 là chặn oan ngay lần ghi đầu. Nên các ca dưới đây canh STDERR, không
// canh exit code — đúng chỗ dễ hỏng nhất khi sang nhịp 2 (chỉ đổi exit, thông điệp phải giữ).
//
// `mpProject()` thêm `memory/memory.md` + `docs/` để thoả `isMinipowerProject` — `project()` trần
// KHÔNG thoả, và đó chính là ca canh điều kiện phạm vi (#54 rủi ro 5.1).
const mpProject = (files = {}) => project({ "memory/memory.md": "# memory\n", "docs/README.md": "# docs\n", ...files })

test("#54 nhịp 1 — agent chính ghi TRONG main_agent_writes → 0, KHÔNG cảnh báo", () => {
  const root = mpProject()
  try {
    for (const rel of ["workflows/WF-202601011200-x/workflow.yaml", "tools/verify.mjs", "memory/profile.json", "memory/decision-log.md", ".minipower/clients.json"]) {
      const r = guard(root, write(root, rel, undefined))
      assert.equal(r.code, 0, `${rel} → 0`)
      assert.doesNotMatch(r.err, /main_agent_writes/, `${rel}: trong vùng thì không cảnh báo`)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("#54 nhịp 1 — ngoài vùng mà CÓ vai sở hữu → cảnh báo gọi tên vai, vẫn exit 0", () => {
  const root = mpProject()
  try {
    const r = guard(root, write(root, "docs/ord/dat-hang/fr.md", undefined))
    assert.equal(r.code, 0, "nhịp 1 không chặn")
    assert.match(r.err, /\[WARN\]/)
    assert.match(r.err, /ngoài `main_agent_writes`/)
    assert.match(r.err, /thuộc vùng ghi của vai: `business-analyst`/)
    assert.match(r.err, /phải giao cho vai đó/, "nói việc cần làm: giao bước cho vai")
    assert.match(r.err, /chỉ cảnh báo, không chặn/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("#54 nhịp 1 — ngoài vùng và KHÔNG vai nào sở hữu → cảnh báo chỉ đúng hai chỗ khai được", () => {
  const root = mpProject()
  try {
    const r = guard(root, write(root, "Platform.sln", undefined))
    assert.equal(r.code, 0)
    assert.match(r.err, /Chưa vùng nào khai/)
    assert.match(r.err, /rules\.json → main_agent_writes/, "vùng chung mọi dự án")
    assert.match(r.err, /main_agent_writes_extra/, "đồ nghề riêng dự án")
    assert.doesNotMatch(r.err, /thuộc vùng ghi của vai/, "không vai nào thì đừng nói có vai")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("#54 rủi ro 5.1 — dự án KHÔNG dùng minipower (cài kiểu plugin): agent chính ghi gì cũng không cảnh báo", () => {
  const root = project()
  try {
    for (const rel of ["docs/ord/dat-hang/fr.md", "Platform.sln", "src/whatever.ts"]) {
      const r = guard(root, write(root, rel, undefined))
      assert.equal(r.code, 0, `${rel} → 0`)
      assert.doesNotMatch(r.err, /main_agent_writes/, `${rel}: hook không phán ở dự án ngoài minipower`)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("#54 QĐ 6.4 — main_agent_writes_extra của dự án nối thêm được vùng riêng", () => {
  const root = mpProject({ "memory/profile.json": JSON.stringify({ main_agent_writes_extra: ["*.sln", "scripts/**"] }) })
  try {
    for (const rel of ["Platform.sln", "scripts/build.ps1"]) {
      const r = guard(root, write(root, rel, undefined))
      assert.equal(r.code, 0)
      assert.doesNotMatch(r.err, /main_agent_writes/, `${rel}: dự án đã khai thì không cảnh báo`)
    }
    const still = guard(root, write(root, "docs/ord/dat-hang/fr.md", undefined))
    assert.match(still.err, /thuộc vùng ghi của vai/, "nối thêm vùng riêng không làm mất luật vai")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("#54 nhịp 1 — vùng khoá cứng vẫn thắng cảnh báo: agent chính ghi .claude/settings.json → CHẶN (QĐ 6.3)", () => {
  const root = mpProject()
  try {
    for (const rel of [".claude/settings.json", ".claude/settings.local.json"]) {
      const r = guard(root, write(root, rel, undefined))
      assert.equal(r.code, 2, `${rel}: tự gỡ hook của chính mình → chặn, không phải cảnh báo`)
      assert.match(r.err, /CHẶN ghi/)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
