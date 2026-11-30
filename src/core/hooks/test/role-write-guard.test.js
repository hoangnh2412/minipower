/**
 * ADR-047 task 4.3 — lớp chặn trước vùng ghi (`role-write-guard`): glob tối thiểu, luật vùng ghi
 * (writes · role_common_writes · mục `_index.md` giao cho vai · `_index.md` chỉ PM), và shim
 * PreToolUse chạy thật như Claude Code gọi (exit 2 = chặn, gọi sai cũng chặn).
 */
import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { CASE_FOLD, checkRoleWrite, decideWrite, denyMessage, findRole, globToRegExp, matchGlob, readDocIndex, rolePatterns } from "../lib/role-write-guard.js"
import { ROLE_COMMON_WRITES, ROLES } from "../lib/rules.js"

const BIN = fileURLToPath(new URL("../bin/role-write-guard.js", import.meta.url))
const role = (id) => findRole(id)

function project(files = {}) {
  const root = mkdtempSync(join(tmpdir(), "mp-rwg-"))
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

test("shim: không agent_type (agent chính) → 0 · subagent khác (general-purpose) → 0 · minipower-agent-{lạ} → 2", () => {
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

test("_index.md có BOM UTF-8 → đọc được như không có BOM", () => {
  const root = project({ "docs/_shared/brd/_index.md": "\uFEFF---\nkind: doc-index\nwriter_default: business-analyst\nsections:\n  - file: 01.md\n---\n" })
  try {
    assert.deepEqual(readDocIndex(root, "docs/_shared/brd"), { writer_default: "business-analyst", sections: [{ file: "01.md", writer: null }] })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
