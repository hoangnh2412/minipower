import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"

import { resolveRoot } from "../lib/resolve.js"

function tmp() { return mkdtempSync(join(tmpdir(), "dg-resolve-")) }

test("resolveRoot: walk up từ thư mục con tìm memory/doc-graph.db", () => {
  const root = tmp()
  try {
    mkdirSync(join(root, "memory"), { recursive: true })
    writeFileSync(join(root, "memory", "doc-graph.db"), "")
    const sub = join(root, "docs", "tenant", "feature")
    mkdirSync(sub, { recursive: true })
    assert.equal(resolveRoot(sub), root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("resolveRoot: walk up tìm docs/ khi chưa có DB", () => {
  const root = tmp()
  try {
    const sub = join(root, "docs", "tenant", "feature")
    mkdirSync(sub, { recursive: true })
    assert.equal(resolveRoot(sub), root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("resolveRoot: memory/doc-graph.db ưu tiên hơn docs/ khi cùng tồn tại", () => {
  const root = tmp()
  try {
    mkdirSync(join(root, "memory"), { recursive: true })
    writeFileSync(join(root, "memory", "doc-graph.db"), "")
    mkdirSync(join(root, "docs"), { recursive: true })
    assert.equal(resolveRoot(root), root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("resolveRoot: nested project — trả project gần nhất", () => {
  const outer = tmp()
  try {
    mkdirSync(join(outer, "docs"), { recursive: true })
    const inner = join(outer, "projects", "sub")
    mkdirSync(join(inner, "memory"), { recursive: true })
    writeFileSync(join(inner, "memory", "doc-graph.db"), "")
    const deep = join(inner, "docs", "x")
    mkdirSync(deep, { recursive: true })
    assert.equal(resolveRoot(deep), inner)
  } finally {
    rmSync(outer, { recursive: true, force: true })
  }
})

test("resolveRoot: path là file — resolve từ thư mục cha", () => {
  const root = tmp()
  try {
    mkdirSync(join(root, "docs"), { recursive: true })
    const file = join(root, "docs", "fr.md")
    writeFileSync(file, "# FR")
    assert.equal(resolveRoot(file), root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("resolveRoot: không tìm thấy marker → throw", () => {
  const root = tmp()
  try {
    // Không mkdir memory/ hay docs/ — chỉ thư mục rỗng cô lập tạm.
    assert.throws(() => resolveRoot(root), /Không tìm thấy dự án doc-graph/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("resolveRoot: không có projectPath, có env DOC_GRAPH_ROOT", () => {
  const prev = process.env.DOC_GRAPH_ROOT
  process.env.DOC_GRAPH_ROOT = "/some/project"
  try {
    assert.equal(resolveRoot(), "/some/project")
  } finally {
    if (prev === undefined) delete process.env.DOC_GRAPH_ROOT
    else process.env.DOC_GRAPH_ROOT = prev
  }
})

test("resolveRoot: không có projectPath, không có env → throw", () => {
  const prevDG = process.env.DOC_GRAPH_ROOT
  const prevMP = process.env.MP_PROJECT_ROOT
  delete process.env.DOC_GRAPH_ROOT
  delete process.env.MP_PROJECT_ROOT
  try {
    assert.throws(() => resolveRoot(), /Không có projectPath/)
  } finally {
    if (prevDG !== undefined) process.env.DOC_GRAPH_ROOT = prevDG
    if (prevMP !== undefined) process.env.MP_PROJECT_ROOT = prevMP
  }
})
