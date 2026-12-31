/**
 * ADR-047 QĐ-6 · đợt 5 task 5.2 — `reviewPlan(path, level, root)`: ai review một artifact.
 * Vai chủ theo luật vùng ghi (cùng `role-write-guard`), vai tiêu thụ theo `review_consumes[].artifact`;
 * `light` → vai chủ · `full` → vai chủ + vai tiêu thụ. Kèm dạng `review_consumes` kiểm lúc nạp rules.js
 * và lệnh `bin/review-plan.js`.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { ROLES, ReviewPlanError, reviewConsumesProblems, reviewPlan } from "../lib/rules.js"

const BIN = join(dirname(fileURLToPath(import.meta.url)), "..", "bin", "review-plan.js")

/** Dự án tạm: `files` = { đường dẫn tương đối: nội dung }. */
function project(files = {}) {
  const root = mkdtempSync(join(tmpdir(), "mp-review-plan-"))
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(root, ...rel.split("/"))
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, text)
  }
  return root
}

const BA = { role: "business-analyst", kind: "owner", leaves: ["minipower-review-business-analyst"] }

test("fr.md + light → đúng một mục: business-analyst vai chủ, lá review của vai", () => {
  const root = project()
  try {
    assert.deepEqual(reviewPlan("docs/ord/dat-hang/fr.md", "light", root), [BA])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("fr.md + full → vai chủ business-analyst + project-manager (fr, chưa có lá) + solution-architect (fr-nfr) — không thừa không thiếu", () => {
  const root = project()
  try {
    assert.deepEqual(reviewPlan("docs/ord/dat-hang/fr.md", "full", root), [
      BA,
      { role: "project-manager", kind: "consumer", consumeId: "fr", leaves: [] },
      { role: "solution-architect", kind: "consumer", consumeId: "fr-nfr", leaves: ["minipower-review-solution-architect"] },
    ])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("docs/_shared/sad/01-sad.md + full → solution-architect vai chủ + backend-developer sad + data-engineer sad + devsecops sad-nfr", () => {
  const root = project()
  try {
    assert.deepEqual(reviewPlan("docs/_shared/sad/01-sad.md", "full", root), [
      { role: "solution-architect", kind: "owner", leaves: ["minipower-review-solution-architect"] },
      { role: "backend-developer", kind: "consumer", consumeId: "sad", leaves: ["minipower-review-backend-developer-dotnet"] },
      { role: "data-engineer", kind: "consumer", consumeId: "sad", leaves: [] },
      { role: "devsecops", kind: "consumer", consumeId: "sad-nfr", leaves: ["minipower-review-devsecops"] },
    ])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("level lạ / thiếu → ReviewPlanError, không ngầm chọn mức", () => {
  const root = project()
  try {
    for (const level of ["medium", "Full", "", undefined]) {
      assert.throws(() => reviewPlan("docs/ord/dat-hang/fr.md", level, root), (e) => e instanceof ReviewPlanError && /lạ — chỉ nhận light \| full/.test(e.message), String(level))
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("thiếu root, file ngoài dự án, không vai chủ → ReviewPlanError", () => {
  const root = project()
  try {
    assert.throws(() => reviewPlan("docs/ord/dat-hang/fr.md", "light"), (e) => e instanceof ReviewPlanError && /thiếu gốc dự án/.test(e.message))
    assert.throws(() => reviewPlan("../ngoai/fr.md", "light", root), (e) => e instanceof ReviewPlanError && /không phải file trong dự án/.test(e.message))
    assert.throws(() => reviewPlan("docs/_governance/quy-uoc-moi.md", "full", root), (e) => e instanceof ReviewPlanError && /không vai nào được ghi `docs\/_governance\/quy-uoc-moi\.md`/.test(e.message))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("một luật với role-write-guard: mục tài liệu dùng chung có `writer` trong `_index.md` → vai chủ là writer đó", () => {
  const root = project({
    "docs/_shared/nfr/_index.md": "---\nkind: doc-index\nwriter_default: solution-architect\nsections:\n  - file: 01-hieu-nang.md\n  - file: 02-nghiep-vu.md\n    writer: business-analyst\n---\n",
  })
  try {
    assert.deepEqual(reviewPlan("docs/_shared/nfr/01-hieu-nang.md", "light", root), [
      { role: "solution-architect", kind: "owner", leaves: ["minipower-review-solution-architect"] },
    ])
    assert.deepEqual(reviewPlan("docs/_shared/nfr/02-nghiep-vu.md", "full", root), [
      BA,
      { role: "business-analyst", kind: "consumer", consumeId: "nfr-shared", leaves: ["minipower-review-business-analyst"] },
      { role: "devsecops", kind: "consumer", consumeId: "sad-nfr", leaves: ["minipower-review-devsecops"] },
    ])
    assert.throws(() => reviewPlan("docs/_shared/nfr/03-chua-co.md", "light", root), /không vai nào được ghi/, "mục chưa có trong _index.md → không ai ghi → không vai chủ")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("review_consumes — dạng có cấu trúc: rules.json thật đúng dạng; thiếu id / artifact rỗng / id trùng trong vai → lỗi", () => {
  assert.deepEqual(reviewConsumesProblems(ROLES), [])
  const fake = [
    { id: "vai-a", review_consumes: [{ artifact: ["docs/**"], check: "x" }] },
    { id: "vai-b", review_consumes: [{ id: "fr", artifact: [], check: "x" }] },
    { id: "vai-c", review_consumes: [{ id: "fr", artifact: ["a/**"], check: "x" }, { id: "fr", artifact: ["b/**"], check: "y" }] },
    { id: "vai-d", review_consumes: ["fr.md (ước lượng được)"] },
    { id: "vai-e", review_consumes: [{ id: "Sai Ten", artifact: ["a/**", ""], check: " " }] },
  ]
  assert.deepEqual(reviewConsumesProblems(fake), [
    "vai-a: review_consumes[0] thiếu `id` dạng slug (a-z, 0-9, -)",
    "vai-b: review_consumes[0]: `artifact` phải là danh sách glob khác rỗng",
    'vai-c: review_consumes[1]: `id` "fr" trùng trong vai',
    "vai-d: review_consumes[0] phải là object {id, artifact, check}",
    "vai-e: review_consumes[0] thiếu `id` dạng slug (a-z, 0-9, -)",
    "vai-e: review_consumes[0]: `artifact` phải là danh sách glob khác rỗng",
    "vai-e: review_consumes[0] thiếu `check`",
  ])
  assert.deepEqual(reviewConsumesProblems([{ id: "x", review_consumes: [{ id: "fr", artifact: ["a"], check: "c" }] }, { id: "y", review_consumes: [{ id: "fr", artifact: ["a"], check: "c" }] }]), [], "id trùng giữa hai vai là hợp lệ")
})

test("bin/review-plan.js: in JSON đúng reviewPlan · gọi sai → exit 2, nêu lỗi", () => {
  const root = project()
  const run = (...args) => spawnSync(process.execPath, [BIN, ...args], { cwd: root, env: { ...process.env, MP_PROJECT_ROOT: root }, encoding: "utf8" })
  try {
    const ok = run("docs/ord/dat-hang/fr.md", "--level", "full")
    assert.equal(ok.status, 0, ok.stderr)
    assert.deepEqual(JSON.parse(ok.stdout), reviewPlan("docs/ord/dat-hang/fr.md", "full", root))
    const bad = {
      "thiếu --level": [["docs/ord/dat-hang/fr.md"], /thiếu --level/],
      "mức lạ": [["docs/ord/dat-hang/fr.md", "--level", "medium"], /level "medium" lạ/],
      "--level không giá trị": [["docs/ord/dat-hang/fr.md", "--level"], /--level cần đúng một giá trị/],
      "hai đường dẫn": [["a.md", "b.md", "--level", "light"], /đối số không nhận: b\.md/],
      "thiếu đường dẫn": [["--level", "light"], /thiếu đường dẫn artifact/],
      // `README.md` gốc nay thuộc project-manager (#56) — ví dụ "không vai chủ" đổi sang file
      // governance chưa khai chủ, đúng hành vi mới khi `_governance/**` tách thành khai tường minh.
      "không vai chủ": [["docs/_governance/quy-uoc-moi.md", "--level", "light"], /không vai nào được ghi/],
    }
    for (const [name, [args, re]] of Object.entries(bad)) {
      const r = run(...args)
      assert.equal(r.status, 2, `${name}: ${r.stderr}`)
      assert.equal(r.stdout, "", name)
      assert.match(r.stderr, re, name)
      assert.match(r.stderr, /Dùng: review-plan\.js/, name)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
