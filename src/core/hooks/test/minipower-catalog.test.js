/**
 * Catalog toàn Minipower theo cây phẳng `src/skills/` (ADR-047): luật chung của mọi lá ·
 * README gốc · agent theo vai · INTENT_RULES. Chạy cùng `npm test` (gốc repo hoặc src/core/hooks).
 *
 * Luật lá nằm trong `leafProblems()` — một hàm thuần trên danh sách lá, nên chứng minh được
 * nó FAIL thật bằng thư mục tạm có lá giả (test cuối file), không chỉ "xanh trên repo thật".
 * Luật riêng từng loại việc (bảng hub, con trỏ cắt ngang, template…) ở leaf-types.test.js.
 */

import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import {
  ROOT,
  SRC,
  AGENTS_DIR,
  listLeafSkills,
  listAgents,
  frontmatter,
  fmName,
  fmHasDescription,
  fmVersion,
} from "../lib/skill-catalog.js"
import { INTENT_RULES } from "../../lib/intent-dispatch.js"

const leaves = listLeafSkills()

/** Tên lá: tiền tố `minipower-`, kebab (ADR-022 QĐ-4). */
const LEAF_NAME = /^minipower-[a-z0-9]+(-[a-z0-9]+)*$/

/**
 * Mọi vi phạm luật lá, mỗi vi phạm một chuỗi `<tên>: <lỗi>`.
 * @param {{name:string, skillMd:string, readme:string}[]} list từ listLeafSkills(dir)
 */
function leafProblems(list) {
  const out = []
  for (const s of list) {
    const bad = (msg) => out.push(`${s.name}: ${msg}`)
    if (!LEAF_NAME.test(s.name)) bad("sai tiền tố minipower- hoặc không kebab")
    if (s.name.length > 64) bad(`${s.name.length} ký tự — vượt 64`)
    if (!existsSync(s.readme)) bad("thiếu README.md")
    if (!existsSync(s.skillMd)) {
      bad("thiếu SKILL.md")
      continue
    }
    const fm = frontmatter(s.skillMd)
    if (fmName(fm) !== s.name) bad(`name "${fmName(fm)}" lệch thư mục`)
    if (!fmHasDescription(fm)) bad("thiếu description (lá-rời sống nhờ description)")
    // ADR-044 §8.1
    if (!/^\d+\.\d+\.\d+$/.test(fmVersion(fm) || "")) bad("metadata.version thiếu hoặc không phải semver")
    if (!existsSync(join(dirname(s.skillMd), "CHANGELOG.md"))) bad("thiếu CHANGELOG.md")
    // provider/pattern con: name = <lá cha>-<biến thể>, ≤64, có description
    for (const sub of ["providers", "patterns"]) {
      const subDir = join(dirname(s.skillMd), sub)
      if (!existsSync(subDir)) continue
      for (const p of readdirSync(subDir, { withFileTypes: true }).filter((e) => e.isDirectory())) {
        const file = join(subDir, p.name, "SKILL.md")
        if (!existsSync(file)) continue
        const pfm = frontmatter(file)
        const want = `${s.name}-${p.name}`
        if (fmName(pfm) !== want) bad(`${sub}/${p.name}: name "${fmName(pfm)}" phải là "${want}"`)
        if (want.length > 64) bad(`${sub}/${p.name}: "${want}" vượt 64 ký tự`)
        if (!fmHasDescription(pfm)) bad(`${sub}/${p.name}: thiếu description`)
      }
    }
  }
  return out
}

test("catalog: mọi thư mục dưới src/skills/ là lá đúng luật (tên · SKILL.md · README.md · description · version · CHANGELOG)", () => {
  assert.ok(leaves.length > 0, `phải có ít nhất 1 lá, thấy ${leaves.length}`)
  assert.deepEqual(leafProblems(leaves), [])
})

test("catalog: luật lá FAIL thật — lá giả sai tiền tố / thiếu metadata.version bị bắt", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-catalog-"))
  const leaf = (name, fm, files = ["README.md", "CHANGELOG.md"]) => {
    mkdirSync(join(dir, name), { recursive: true })
    writeFileSync(join(dir, name, "SKILL.md"), `---\n${fm}\n---\n\n# ${name}\n`)
    for (const f of files) writeFileSync(join(dir, name, f), `# ${f}\n`)
  }
  try {
    leaf("minipower-fixture-ok", "name: minipower-fixture-ok\ndescription: d\nmetadata:\n  version: 1.0.0")
    leaf("skill-fixture-noprefix", "name: skill-fixture-noprefix\ndescription: d\nmetadata:\n  version: 1.0.0")
    leaf("minipower-fixture-nover", "name: minipower-fixture-nover\ndescription: d")
    const problems = leafProblems(listLeafSkills(dir))
    assert.ok(
      problems.some((p) => p.startsWith("skill-fixture-noprefix:") && /tiền tố/.test(p)),
      `phải bắt lá sai tiền tố — thấy ${JSON.stringify(problems)}`,
    )
    assert.ok(
      problems.some((p) => p.startsWith("minipower-fixture-nover:") && /metadata\.version/.test(p)),
      `phải bắt lá thiếu metadata.version — thấy ${JSON.stringify(problems)}`,
    )
    assert.ok(!problems.some((p) => p.startsWith("minipower-fixture-ok:")), "lá đúng luật không bị báo oan")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("catalog: README gốc liệt kê mọi lá (href skills/{tên}/)", () => {
  const readme = readFileSync(join(ROOT, "README.md"), "utf8")
  const missing = leaves.filter((s) => !readme.includes(`skills/${s.name}/`))
  assert.deepEqual(missing.map((s) => s.name), [], "README gốc thiếu lá")
})

test("catalog: không còn src/sdlc (ADR-037 E5)", () => {
  assert.equal(existsSync(join(SRC, "sdlc")), false)
})

test("catalog: src/agents — mọi agent có AGENT.md và có trong README agents", () => {
  const index = readFileSync(join(AGENTS_DIR, "README.md"), "utf8")
  for (const a of listAgents()) {
    assert.ok(existsSync(a.path), `${a.name} thiếu AGENT.md`)
    assert.ok(index.includes(a.name), `agents/README.md thiếu ${a.name}`)
  }
})

test("catalog: mọi skill trong INTENT_RULES là lá thật", () => {
  const names = new Set(leaves.map((s) => s.name))
  for (const r of INTENT_RULES) {
    assert.ok(names.has(r.skill), `INTENT_RULES trỏ skill không tồn tại: ${r.skill}`)
  }
})
