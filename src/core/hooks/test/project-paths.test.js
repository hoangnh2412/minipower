/**
 * Đường dẫn trong dự án đích — nền chung của auto-routing / prereq-gate (ADR-047 đợt 3).
 * Lỗi đã gặp: so mẫu `doc_paths` trên chuỗi thô làm URL `figma.com/design/…` và code
 * `frontend/src/design/…` khớp oan → auto-routing chặn oan (exit 2).
 */

import test from "node:test"
import assert from "node:assert/strict"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { projectRelative, promptPaths } from "../lib/project-paths.js"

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

test("promptPaths — chữ trông như đường dẫn, bỏ @ / nháy / dấu câu, bỏ URL", () => {
  assert.deepEqual(promptPaths("sửa @docs/ord/f/fr.md, rồi (docs\\inv\\a.md)."), ["docs/ord/f/fr.md", "docs\\inv\\a.md"])
  assert.deepEqual(promptPaths("theo https://www.figma.com/design/AbC/Checkout?node-id=1-2 nhé"), [])
  assert.deepEqual(promptPaths("không có đường dẫn"), [])
})
