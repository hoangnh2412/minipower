/**
 * Đường dẫn trong dự án đích — nền chung của auto-routing / prereq-gate (ADR-047 đợt 3).
 * Lỗi đã gặp: so mẫu `doc_paths` trên chuỗi thô làm URL `figma.com/design/…` và code
 * `frontend/src/design/…` khớp oan → auto-routing chặn oan (exit 2).
 */

import test from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { MAX_PARENT_LEVELS, findProjectRoot, projectRelative, promptPaths, toAbsolute } from "../lib/project-paths.js"

const ROOT = join(tmpdir(), "mp-proj")

test("projectRelative — đưa về tương đối gốc dự án, dấu /", () => {
  assert.equal(projectRelative("docs/ord/f/fr.md", ROOT), "docs/ord/f/fr.md")
  assert.equal(projectRelative("docs\\ord\\f\\fr.md", ROOT), "docs/ord/f/fr.md")
  assert.equal(projectRelative("./docs/_shared/brd/", ROOT), "docs/_shared/brd")
  assert.equal(projectRelative(join(ROOT, "docs", "ord", "fr.md"), ROOT), "docs/ord/fr.md")
})

test("projectRelative — không phải file của dự án → null", () => {
  assert.equal(projectRelative("https://www.figma.com/design/AbC/Checkout", ROOT), null, "URL")
  assert.equal(projectRelative("file:///D:/x/docs/a.md", ROOT), null, "URL file://")
  assert.equal(projectRelative(join(tmpdir(), "khac", "docs", "a.md"), ROOT), null, "tuyệt đối ngoài gốc")
  assert.equal(projectRelative("../khac/docs/a.md", ROOT), null, "thoát ra ngoài bằng ..")
  assert.equal(projectRelative(ROOT, ROOT), null, "chính gốc dự án")
  assert.equal(projectRelative("", ROOT), null)
  assert.equal(projectRelative(undefined, ROOT), null)
})

/** Thư mục tạm + `.minipower/` tuỳ chọn; `depth` thư mục lồng nhau dưới gốc. */
function tree({ marker = true, depth = 0 } = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "mp-root-")))
  if (marker) mkdirSync(join(root, ".minipower"), { recursive: true })
  const dirs = Array.from({ length: depth }, (_, i) => `a${i + 1}`)
  const dir = join(root, ...dirs)
  if (depth) mkdirSync(dir, { recursive: true })
  const file = join(dir, "f.md")
  writeFileSync(file, "x\n")
  return { root, file }
}

test("#71 findProjectRoot — gốc suy từ chính đường dẫn, không từ chỗ đứng của tiến trình", () => {
  const { root, file } = tree({ depth: 3 })
  try {
    // chỗ đứng không liên quan: truyền cwd BẬY vẫn ra đúng gốc, vì gốc cắt từ chính đường dẫn file
    for (const cwd of [root, join(root, "a1"), tmpdir(), join(tmpdir(), "khong-ton-tai")]) {
      assert.deepEqual(findProjectRoot(file, cwd), { root, issues: [".minipower/core thiếu", ".minipower/VERSION thiếu", "AGENTS.md thiếu"], capped: false }, `cwd=${cwd}`)
    }
    // đường dẫn viết tắt: cwd CHỈ còn việc nở nó ra
    assert.equal(findProjectRoot("a1/a2/a3/f.md", root).root, root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("#71 findProjectRoot — không dấu mốc nào trên đường đi → ngoài dự án, KHÔNG phải chạm trần", () => {
  const { root, file } = tree({ marker: false, depth: 2 })
  try {
    assert.deepEqual(findProjectRoot(file, root), { root: null, issues: [], capped: false })
    assert.deepEqual(findProjectRoot("https://figma.com/design/x", root), { root: null, issues: [], capped: false }, "URL không phải file")
    assert.deepEqual(findProjectRoot("", root), { root: null, issues: [], capped: false })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test(`#71 findProjectRoot — trần ${MAX_PARENT_LEVELS} cấp cha: đúng trần thì thấy, quá một cấp thì CAPPED (không im)`, () => {
  const inside = tree({ depth: MAX_PARENT_LEVELS })
  const beyond = tree({ depth: MAX_PARENT_LEVELS + 1 })
  try {
    assert.equal(findProjectRoot(inside.file, inside.root).root, inside.root, `${MAX_PARENT_LEVELS} cấp cha — còn trong trần`)
    const over = findProjectRoot(beyond.file, beyond.root)
    assert.equal(over.root, null, "quá trần: không nhận gốc")
    assert.equal(over.capped, true, "phải cờ capped để shim KÊU — im ở đây là quay lại chính lỗi #71")
  } finally {
    rmSync(inside.root, { recursive: true, force: true })
    rmSync(beyond.root, { recursive: true, force: true })
  }
})

test("#71 findProjectRoot — dự án lồng nhau: lấy gốc GẦN NHẤT", () => {
  const { root } = tree({ depth: 0 })
  try {
    const inner = join(root, "sub")
    mkdirSync(join(inner, ".minipower"), { recursive: true })
    mkdirSync(join(inner, "docs"), { recursive: true })
    assert.equal(findProjectRoot(join(inner, "docs", "fr.md"), root).root, inner, "gốc gần nhất thắng")
    assert.equal(findProjectRoot(join(root, "docs", "fr.md"), root).root, root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("#71 toAbsolute — nở đường dẫn viết tắt theo cwd, giữ nguyên đường dẫn đầy đủ", () => {
  assert.equal(toAbsolute("docs/fr.md", ROOT), join(ROOT, "docs", "fr.md"))
  assert.equal(toAbsolute(join(ROOT, "docs", "fr.md"), tmpdir()), join(ROOT, "docs", "fr.md"))
  assert.equal(toAbsolute("https://figma.com/design/x", ROOT), null)
  assert.equal(toAbsolute("  ", ROOT), null)
})

test("promptPaths — chữ trông như đường dẫn, bỏ @ / nháy / dấu câu, bỏ URL", () => {
  assert.deepEqual(promptPaths("sửa @docs/ord/f/fr.md, rồi (docs\\inv\\a.md)."), ["docs/ord/f/fr.md", "docs\\inv\\a.md"])
  assert.deepEqual(promptPaths("theo https://www.figma.com/design/AbC/Checkout?node-id=1-2 nhé"), [])
  assert.deepEqual(promptPaths("không có đường dẫn"), [])
})
