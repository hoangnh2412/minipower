/**
 * Golden test — tài liệu gốc repo khớp quyết định (ADR-020 §8 #10, #12).
 *
 * AGENTS.md và contracts/ là thứ agent đọc ĐẦU TIÊN. Một câu sai ở đó lan
 * ra mọi phiên làm việc sau — đắt hơn nhiều so với một câu sai trong skill lẻ.
 * Trước giờ chúng chỉ được canh bằng trí nhớ người sửa.
 */

import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync, existsSync, readdirSync } from "node:fs"
import { join } from "node:path"

import { ROOT, HOOKS, CORE, SRC, SKILLS_DIR } from "../lib/skill-catalog.js"

const read = (...p) => readFileSync(join(ROOT, ...p), "utf8")

// ─── #12 — AGENTS.md ────────────────────────────────────────────────────────

test("#12 — AGENTS.md nói rõ 3 gate là MỀM (QĐ-11)", () => {
  const t = read("AGENTS.md")
  assert.match(t, /gate đều MỀM|gate.*mềm/i, "phải nói 3 gate là mềm")
  assert.match(t, /QĐ-11/, "phải trỏ quyết định nguồn")
  assert.match(t, /không hook nào chặn/i)
})

test("#12 — AGENTS.md có phép thử 'cái gì FAIL được bằng máy'", () => {
  const t = read("AGENTS.md")
  assert.match(t, /FAIL được bằng máy/i, "phải có phép thử trước khi viết 'bắt buộc'")
  assert.match(t, /cứng bằng máy, mềm bằng lời/i)
})

test("#12 — AGENTS.md khai mô hình mỗi module một nhịp (QĐ-14)", () => {
  const t = read("AGENTS.md")
  assert.match(t, /QĐ-14/)
  assert.match(t, /pipeline theo module/i)
  // ADR-047 QĐ-4: agent chỉ tự chạy / giao việc trong workflow người đã duyệt; agent vai không gọi agent khác
  assert.match(t, /trong một workflow người đã duyệt/i, "phải giữ ranh giới §0 — agent chỉ chạy trong workflow đã duyệt")
  assert.match(t, /agent vai không gọi agent khác/i, "phải giữ ranh giới §0 — agent vai không gọi agent khác")
})

test("#12 — AGENTS.md nêu lệnh docgraph:check", () => {
  const t = read("AGENTS.md")
  assert.match(t, /docgraph:check/)
  const pkg = JSON.parse(readFileSync(join(HOOKS, "package.json"), "utf8"))
  assert.ok(pkg.scripts["docgraph:check"], "AGENTS.md nêu lệnh mà package.json không có")
})

// ─── #12 — contracts/handoff.md ──────────────────────────────────────────────────

test("#12 — contracts/handoff.md: handoff là per-module, không per-project", () => {
  const t = read("contracts", "handoff.md")
  assert.match(t, /per-module/i, "phải nói rõ handoff theo module")
  assert.match(t, /QĐ-14/)
  assert.match(t, /[Kk]hông có vạch đích chung/, "phải phủ định barrier")
  for (const h of ["H0", "H1", "H2", "H3", "H4", "H5", "H6"]) {
    assert.match(t, new RegExp(`\\*\\*${h}\\*\\*`), `thiếu boundary ${h}`)
  }
})

// ─── #12 — README use-case ──────────────────────────────────────────────────

test("#12 — README repo nói rõ con người là người ra lệnh", () => {
  const t = read("README.md")
  assert.match(t, /con người là người ra lệnh|người ra lệnh/i)
})

// ─── #10 — change-control ───────────────────────────────────────────────────

test("#10 — change-control định nghĩa format doc-debt khớp file skeleton", () => {
  const skill = readFileSync(join(SKILLS_DIR, "minipower-analyze-cr", "SKILL.md"), "utf8")
  const debt = readFileSync(
    join(CORE, "project-skeleton", "memory", "doc-debt.md"),
    "utf8",
  )
  // Cùng bộ cột — skill mô tả format, skeleton là file thật; lệch nhau là bẫy.
  for (const col of ["Thiếu gì", "Module / phạm vi", "Cần trước khi", "Trạng thái"]) {
    assert.match(skill, new RegExp(col), `change-control thiếu cột "${col}"`)
    assert.match(debt, new RegExp(col), `doc-debt.md thiếu cột "${col}"`)
  }
  assert.match(skill, /prereq-gate/, "phải nói rõ KHI NÀO ghi nợ")
})

test("#10 — change-control tự nhận là mềm", () => {
  const t = readFileSync(join(SKILLS_DIR, "minipower-analyze-cr", "SKILL.md"), "utf8")
  assert.match(t, /\*\*mềm\*\*/, "phải tự nhận gate là mềm")
})

// ─── #11 — wiring CI ────────────────────────────────────────────────────────

test("#11 — mọi file ADR-020 hứa đều tồn tại thật", () => {
  const must = [
    [CORE, "project-skeleton", ".gitlab-ci.yml"],
    [CORE, "project-skeleton", "memory", "doc-debt.md"],
    [CORE, "project-skeleton", "assets", "archive", "README.md"],
    [SKILLS_DIR, "minipower-architecture-as-built", "SKILL.md"],
    [CORE, "project-skeleton", "memory", "decision-log.md"],
    [CORE, "project-skeleton", "memory", "open-questions.md"],
    [CORE, "project-skeleton", "memory", "memory.md.example"],
    [CORE, "docs-skeleton", "_shared", "incidents", "README.md"],
  ]
  for (const p of must) {
    const [root, ...rest] = p
    assert.ok(existsSync(join(root, ...rest)), `thiếu ${rest.join("/")}`)
  }
})

// ─── #13 — ADR-022: router name + contracts/ + index AGENTS ─────────────────

test("#13 — đúng một name minipower-router; không còn src/sdlc", () => {
  assert.equal(existsSync(join(SRC, "sdlc")), false, "src/sdlc phải đã xoá (ADR-037 E5)")
  const hits = []
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === ".git") continue
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.name === "SKILL.md") {
        const t = readFileSync(p, "utf8")
        if (/^name:\s*minipower-router\s*$/m.test(t)) hits.push(p)
      }
    }
  }
  walk(ROOT)
  assert.deepEqual(hits.map((p) => p.slice(ROOT.length + 1)), [
    join("src", "skills", "minipower-router", "SKILL.md"),
  ])
})

test("T8 — không SKILL.md nào đăng ký name minipower-sdlc", () => {
  const walk = (dir, acc = []) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === ".git") continue
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p, acc)
      else if (e.name === "SKILL.md") acc.push(p)
    }
    return acc
  }
  const hits = []
  for (const p of walk(ROOT)) {
    const t = readFileSync(p, "utf8")
    if (/^name:\s*minipower-sdlc\s*$/m.test(t)) hits.push(p)
  }
  assert.equal(hits.length, 0, hits.join("\n"))
})

test("#13 — contracts/ đủ 5 file chủ đề + README; mỗi file chủ đề tự khai Trạng thái (QĐ-10)", () => {
  const topics = ["trace-spine", "handoff", "shared-conventions", "cross-repo-bridge", "pack-manifest"]
  assert.ok(existsSync(join(ROOT, "contracts", "README.md")), "thiếu contracts/README.md")
  for (const f of topics) {
    const p = join(ROOT, "contracts", `${f}.md`)
    assert.ok(existsSync(p), `thiếu contracts/${f}.md`)
    assert.match(readFileSync(p, "utf8"), /\*\*Trạng thái:\*\*/, `contracts/${f}.md thiếu dòng Trạng thái — QĐ-10: mỗi file tự khai`)
  }
})

test("#13 — AGENTS.md index đủ 5 link contracts (QĐ-10: thay 3 chỗ đã gỡ)", () => {
  const t = read("AGENTS.md")
  for (const f of ["trace-spine", "handoff", "shared-conventions", "cross-repo-bridge", "pack-manifest"]) {
    assert.ok(t.includes(`contracts/${f}.md`), `AGENTS.md thiếu link contracts/${f}.md`)
  }
})
