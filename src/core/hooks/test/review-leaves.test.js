/**
 * ADR-047 QĐ-6 · đợt 5 task 5.1 — lá review theo vai khớp `rules.json → roles[].review_owns / review_consumes`.
 * Lá của vai = mọi `src/skills/minipower-review-{vai}` hoặc `minipower-review-{vai}-{stack}`.
 *  (a) mỗi `review_consumes[].id` có đúng một `workflows/consume-<id>.md` trong các lá của vai;
 *  (b) mỗi slug `review_owns` đúng một dòng bắt đầu `` | `<slug>` | `` trong các `workflows/own-*.md` của vai;
 *  (c) lá review không còn từ cũ BLOCK / WARN / NOTE / PASS / finding (trừ CHANGELOG.md — lịch sử thay đổi).
 * Máy chỉ canh khuôn; tiêu chí đúng hay sai là việc người.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join, relative, sep } from "node:path"

import { ROLES, reviewLeaves } from "../lib/rules.js"
import { ROOT, SKILLS_DIR, listLeafSkills } from "../lib/skill-catalog.js"

const LEAVES = listLeafSkills()
  .map((s) => s.name)
  .filter((n) => n.startsWith("minipower-review-"))
const shown = (file) => relative(ROOT, file).split(sep).join("/")

/** Lá review có thật của vai — đọc cây `src/skills/`, không đọc `roles[].skills`. */
const leavesOf = (id) => LEAVES.filter((n) => n === `minipower-review-${id}` || n.startsWith(`minipower-review-${id}-`))
const ROLES_WITH_LEAVES = ROLES.filter((r) => leavesOf(r.id).length)

/** File trong `workflows/` của các lá, lọc theo `keep(tên file)`. */
function workflowFiles(leaves, keep) {
  return leaves.flatMap((leaf) => {
    const dir = join(SKILLS_DIR, leaf, "workflows")
    return existsSync(dir) ? readdirSync(dir).filter(keep).map((f) => join(dir, f)) : []
  })
}

/** Mọi file trong thư mục, đệ quy. */
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))
}

test("lá review: mỗi lá thuộc đúng một vai, và vai đó khai lá trong roles[].skills", () => {
  const problems = []
  for (const leaf of LEAVES) {
    const byName = ROLES.filter((r) => leavesOf(r.id).includes(leaf)).map((r) => r.id)
    const bySkills = ROLES.filter((r) => reviewLeaves(r).includes(leaf)).map((r) => r.id)
    if (byName.length !== 1) problems.push(`${leaf}: khớp ${byName.length} vai (${byName.join(", ") || "không vai nào"}) — tên phải là minipower-review-{vai}[-{stack}]`)
    else if (bySkills.join() !== byName.join()) problems.push(`${leaf}: vai ${byName[0]} không khai lá này trong roles[].skills — reviewPlan sẽ không thấy lá`)
  }
  assert.deepEqual(problems, [])
})

test("lá review (a): mỗi review_consumes[].id có đúng một workflows/consume-<id>.md trong các lá của vai", () => {
  const problems = []
  for (const r of ROLES_WITH_LEAVES) {
    for (const c of r.review_consumes) {
      const hits = workflowFiles(leavesOf(r.id), (f) => f === `consume-${c.id}.md`)
      if (hits.length !== 1) {
        problems.push(`${r.id}: consume-${c.id}.md có ${hits.length} file${hits.length ? ` (${hits.map(shown).join(", ")})` : ""} — cần đúng 1 trong ${leavesOf(r.id).join(" / ")}`)
      }
    }
  }
  assert.deepEqual(problems, [])
})

test("lá review (b): mỗi slug review_owns đúng một dòng | `<slug>` | trong các workflows/own-*.md của vai", () => {
  const problems = []
  for (const r of ROLES_WITH_LEAVES) {
    const lines = workflowFiles(leavesOf(r.id), (f) => /^own-.+\.md$/.test(f)).flatMap((file) =>
      readFileSync(file, "utf8")
        .split(/\r?\n/)
        .map((line, i) => ({ line, at: `${shown(file)}:${i + 1}` })),
    )
    for (const slug of r.review_owns) {
      const hits = lines.filter((l) => l.line.startsWith(`| \`${slug}\` |`))
      if (hits.length !== 1) problems.push(`${r.id}: \`${slug}\` có ${hits.length} dòng${hits.length ? ` (${hits.map((h) => h.at).join(", ")})` : ""} — cần đúng 1`)
    }
  }
  assert.deepEqual(problems, [])
})

test("lá review (c): không còn từ cũ BLOCK / WARN / NOTE / PASS / finding (SKILL, README, workflows, reference)", () => {
  const OLD = /\bBLOCK\b|\bWARN\b|\bNOTE\b|\bPASS\b|finding/
  const hits = []
  for (const leaf of LEAVES) {
    for (const file of walk(join(SKILLS_DIR, leaf))) {
      if (file.endsWith(`${sep}CHANGELOG.md`)) continue
      readFileSync(file, "utf8")
        .split(/\r?\n/)
        .forEach((line, i) => {
          if (OLD.test(line)) hits.push(`${shown(file)}:${i + 1}: ${line.trim()}`)
        })
    }
  }
  assert.deepEqual(hits, [])
})
