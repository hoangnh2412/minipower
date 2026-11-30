import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readFileSync, existsSync } from "node:fs"
import { join, dirname } from "node:path"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"

import { buildRegistry, collectDocIndexes, REGISTRY_FILE } from "../lib/registry.js"

const HERE = dirname(fileURLToPath(import.meta.url))
const BIN = join(HERE, "..", "bin", "registry.js")

function tmp() { return mkdtempSync(join(tmpdir(), "dg-registry-")) }

function write(root, rel, text) {
  const p = join(root, ...rel.split("/"))
  mkdirSync(join(p, ".."), { recursive: true })
  writeFileSync(p, text, "utf8")
}

function withRoot(fn) {
  const root = tmp()
  try { return fn(root) } finally { rmSync(root, { recursive: true, force: true }) }
}

function runBin(root, ...flags) {
  return spawnSync("node", [BIN, root, ...flags], { encoding: "utf8" })
}

/** Khuôn TPL-doc-index (giữ comment cuối dòng như template). */
const USER_GUIDE_INDEX = [
  "---",
  "kind: doc-index",
  "title: Hướng dẫn sử dụng",
  "writer_default: business-analyst   # vai viết mục chưa gán",
  "sections:",
  "  - file: 01-gioi-thieu.md",
  "    title: Giới thiệu",
  "    writer: project-manager",
  "    due: 2026-12-10",
  "    status: done                   # todo | writing | done",
  "  - file: 02-dang-nhap.md",
  "    title: Đăng nhập",
  "    status: todo",
  "  - file: 03-duyet-ho-so.md",
  "    title: Duyệt hồ sơ",
  "    writer: business-analyst",
  "    due: 2026-12-10",
  "    status: writing",
  "---",
  "",
].join("\n")

const VISION_INDEX = [
  "---",
  "kind: doc-index",
  "title: Tầm nhìn",
  "writer_default: business-analyst",
  "sections:",
  "  - file: 01-boi-canh.md",
  "    title: Bối cảnh",
  "    status: done",
  "---",
  "",
].join("\n")

function project(root) {
  write(root, "docs/_shared/vision/_index.md", VISION_INDEX)
  write(root, "docs/_shared/vision/01-boi-canh.md", "# Bối cảnh\n")
  write(root, "docs/_shared/guide/user-guide/_index.md", USER_GUIDE_INDEX)
  write(root, "docs/_shared/adr/ADR-001-chon-db.md", "# ADR-001 — Chọn DB\n")   // không có _index → không vào bảng
  write(root, "docs/_shared/notes/_index.md", "# Không phải doc-index\n")         // thiếu kind → bỏ qua
}

// ── Đọc đầu mục ──────────────────────────────────────────────────────────────

test("collectDocIndexes — chỉ _index.md kind doc-index, xếp theo thư mục, mục giữ thứ tự", () => {
  withRoot(root => {
    project(root)
    const ix = collectDocIndexes(root)
    assert.deepEqual(ix.map(d => d.index.doc), ["docs/_shared/guide/user-guide", "docs/_shared/vision"])
    const ug = ix[0]
    assert.equal(ug.index.title, "Hướng dẫn sử dụng")
    assert.equal(ug.index.writer_default, "business-analyst")
    assert.deepEqual(ug.sections.map(s => s.file), ["01-gioi-thieu.md", "02-dang-nhap.md", "03-duyet-ho-so.md"])
    assert.equal(ug.sections[0].status, "done")
    assert.equal(ug.sections[1].writer, null)
  })
})

test("renderRegistry — mục chưa gán người viết hiện vai mặc định, có đánh dấu", () => {
  withRoot(root => {
    project(root)
    const { content, docs, sections } = buildRegistry(root)
    assert.equal(docs, 2)
    assert.equal(sections, 4)
    assert.match(content, /\| Hướng dẫn sử dụng \| `guide\/user-guide\/` \| business-analyst \| 3 \| 1 \|/)
    assert.match(content, /\| 2 \| Đăng nhập \| `02-dang-nhap\.md` \| business-analyst \*\(mặc định\)\* \| — \| todo \|/)
    assert.match(content, /\| 1 \| Giới thiệu \| `01-gioi-thieu\.md` \| project-manager \| 2026-12-10 \| done \|/)
    assert.doesNotMatch(content, /ADR-001|notes/)
    assert.ok(content.indexOf("## Hướng dẫn sử dụng") < content.indexOf("## Tầm nhìn"))
  })
})

// ── Sinh hai lần giống hệt ───────────────────────────────────────────────────

test("docgraph:registry — sinh hai lần cho cùng kết quả", () => {
  withRoot(root => {
    project(root)
    const target = join(root, ...REGISTRY_FILE.split("/"))
    const r1 = runBin(root)
    assert.equal(r1.status, 0, r1.stderr)
    const first = readFileSync(target, "utf8")
    const r2 = runBin(root)
    assert.equal(r2.status, 0, r2.stderr)
    assert.equal(readFileSync(target, "utf8"), first)
    assert.equal(buildRegistry(root).content, first)
  })
})

// ── --check ──────────────────────────────────────────────────────────────────

test("docgraph:registry --check — OK khi khớp; FAIL khi _index.md đổi, khi sửa tay, khi chưa có file", () => {
  withRoot(root => {
    project(root)
    const target = join(root, ...REGISTRY_FILE.split("/"))

    const missing = runBin(root, "--check")
    assert.equal(missing.status, 1)
    assert.match(missing.stderr, /chưa có/)

    assert.equal(runBin(root).status, 0)
    const ok = runBin(root, "--check")
    assert.equal(ok.status, 0, ok.stderr)
    assert.match(ok.stdout, /OK/)

    // _index.md đổi trạng thái mục → bảng tổng lệch
    write(root, "docs/_shared/vision/_index.md", VISION_INDEX.replace("status: done", "status: writing"))
    const drift = runBin(root, "--check")
    assert.equal(drift.status, 1)
    assert.match(drift.stderr, /LỆCH/)

    // sinh lại → khớp; sửa tay → lệch
    assert.equal(runBin(root).status, 0)
    writeFileSync(target, readFileSync(target, "utf8") + "\nghi tay\n", "utf8")
    assert.equal(runBin(root, "--check").status, 1)
  })
})

test("docgraph:registry --check — CRLF (git autocrlf) không tính là lệch", () => {
  withRoot(root => {
    project(root)
    const target = join(root, ...REGISTRY_FILE.split("/"))
    writeFileSync(target, buildRegistry(root).content.replace(/\n/g, "\r\n"), "utf8")
    assert.equal(runBin(root, "--check").status, 0)
  })
})

test("docgraph:registry — không có docs/_shared/: không ghi gì, exit 0", () => {
  withRoot(root => {
    const r = runBin(root)
    assert.equal(r.status, 0)
    assert.match(r.stdout, /không có gì để sinh/)
    assert.equal(existsSync(join(root, "docs")), false)
    assert.equal(runBin(root, "--check").status, 0)
  })
})

test("docgraph:registry — mục thiếu 'file' → lỗi rõ, exit 1", () => {
  withRoot(root => {
    write(root, "docs/_shared/x/_index.md", [
      "---", "kind: doc-index", "title: X", "sections:", "  - title: Không có file", "---", "",
    ].join("\n"))
    const r = runBin(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /sections\[0\] thiếu 'file'/)
  })
})

test("docgraph:registry — docs/_shared/ có nhưng chưa có _index.md: bảng rỗng có ghi chú", () => {
  withRoot(root => {
    write(root, "docs/_shared/adr/ADR-001.md", "# ADR-001\n")
    const { content, docs } = buildRegistry(root)
    assert.equal(docs, 0)
    assert.match(content, /Chưa có tài liệu nào có `_index\.md`/)
  })
})
