import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"

import { indexRebuild } from "../lib/indexer.js"
import { open, close } from "../lib/store.js"
import {
  chain, impact, neighbors, path, coverage, orphans, stats, search,
  workflowStatus, workflowsByModule, artifactWorkflows, governanceList,
  impactContext, docIndex,
} from "../lib/traverser.js"

function tmp() { return mkdtempSync(join(tmpdir(), "dg-trav-")) }

function write(root, rel, text) {
  const p = join(root, ...rel.split("/"))
  mkdirSync(join(p, ".."), { recursive: true })
  writeFileSync(p, text, "utf8")
}

function fm(id, kind, module, feature, traces) {
  const lines = ["---", `id: ${id}`, `kind: ${kind}`, `module: ${module}`]
  if (feature) lines.push(`feature: ${feature}`)
  if (traces) {
    lines.push("traces:")
    for (const [rel, targets] of Object.entries(traces)) {
      lines.push(`  ${rel}:`)
      for (const t of targets) lines.push(`    - ${t}`)
    }
  }
  lines.push("---", `# ${id}`)
  return lines.join("\n")
}

/** Build a fixture graph: UC → FR → AC → TC, plus orphan NFR */
function buildFixture(root) {
  write(root, "docs/t/crud/uc.md", fm("T-UC-001", "UC", "T", "crud"))
  write(root, "docs/t/crud/fr.md", fm("T-FR-001", "FR", "T", "crud", { refines: ["T-UC-001"], satisfies: ["T-AC-001", "T-AC-002"] }))
  write(root, "docs/t/crud/ac.md", [
    "---", "id: T-AC-001", "kind: AC", "module: T", "feature: crud",
    "traces:", "  tests:", "    - T-TC-001", "---", "# AC-001",
    "---SPLIT---",  // hack: 2 artifacts in 1 file won't work with single-id frontmatter
  ].join("\n"))
  // AC-002 in separate file
  write(root, "docs/t/crud/ac2.md", fm("T-AC-002", "AC", "T", "crud", { tests: ["T-TC-001"] }))
  write(root, "docs/t/crud/tc.md", fm("T-TC-001", "TC", "T", "crud"))
  write(root, "docs/t/crud/nfr.md", fm("T-NFR-001", "NFR", "T", "crud")) // orphan
  write(root, "docs/_governance/dev-rules.md", [
    "---", "id: GOV-DEV-001", "kind: governance", "title: Dev Rules", "---", "# Rules",
  ].join("\n"))
  write(root, "workflows/WF-001/workflow.yaml", [
    "id: WF-001", "title: CRUD tenant", "type: feature", "status: in-progress",
    "module: T", "feature: crud",
    "steps:", "  - name: discovery", "    status: approved",
    "  - name: plan", "    status: pending",
    "impacts:", "  - T-FR-001", "  - T-AC-001",
  ].join("\n"))
  indexRebuild(root)
}

// ── chain ────────────────────────────────────────────────────────────────────

test("chain — forward BFS from FR", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = chain(root, "T-FR-001", 3)
    assert.ok(r.nodes.length >= 3) // FR → AC-001 → TC-001 at minimum
    assert.ok(r.edges.length >= 2)
    const ids = r.nodes.map(n => n.id)
    assert.ok(ids.includes("T-FR-001"))
    assert.ok(ids.includes("T-AC-001"))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── impact ───────────────────────────────────────────────────────────────────

test("impact — reverse BFS from AC", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = impact(root, "T-AC-001", 3)
    const ids = r.nodes.map(n => n.id)
    assert.ok(ids.includes("T-FR-001"), "FR should be in impact of AC")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── neighbors ────────────────────────────────────────────────────────────────

test("neighbors — direct edges", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = neighbors(root, "T-FR-001")
    assert.ok(r.outgoing.length >= 1, "FR has outgoing satisfies edges")
    assert.ok(r.incoming.length >= 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("neighbors — filter by rel", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = neighbors(root, "T-FR-001", "satisfies")
    assert.ok(r.outgoing.every(e => e.rel === "satisfies"))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── path ─────────────────────────────────────────────────────────────────────

test("path — shortest path exists", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = path(root, "T-UC-001", "T-TC-001", 10)
    assert.ok(r.found, "path should be found")
    assert.ok(r.path.length >= 3) // UC → FR → AC → TC
    assert.equal(r.path[0], "T-UC-001")
    assert.equal(r.path[r.path.length - 1], "T-TC-001")
    assert.ok(r.confidence > 0 && r.confidence <= 1.0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("path — no path", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = path(root, "T-UC-001", "T-NFR-001", 10) // NFR is orphan
    assert.equal(r.found, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── coverage ─────────────────────────────────────────────────────────────────

test("coverage — all types counted", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = coverage(root, "T")
    assert.ok(r.fr, "should have FR stats")
    assert.ok(r.fr.total >= 1)
    assert.ok(r.ac, "should have AC stats")
    assert.ok(r.nfr, "should have NFR stats")
    assert.equal(r.nfr.orphan, 1, "NFR-001 is orphan")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("coverage — no module filter = all", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = coverage(root)
    assert.ok(r.governance, "should include governance")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── orphans ──────────────────────────────────────────────────────────────────

test("orphans — NFR with no edges", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = orphans(root)
    const ids = r.items.map(a => a.id)
    assert.ok(ids.includes("T-NFR-001"), "NFR-001 should be orphan")
    assert.ok(!ids.includes("T-FR-001"), "FR-001 should NOT be orphan")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── stats ────────────────────────────────────────────────────────────────────

test("stats — summary", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = stats(root)
    assert.ok(r.nodes >= 5)
    assert.ok(r.edges >= 2)
    assert.ok(r.modules.includes("T"))
    assert.ok(r.byType.fr >= 1)
    assert.ok(r.workflows >= 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── search ───────────────────────────────────────────────────────────────────

test("search — by ID substring", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = search(root, "FR-001")
    assert.ok(r.length >= 1)
    assert.equal(r[0].id, "T-FR-001")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("search — filter by type", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = search(root, "T-", "ac")
    assert.ok(r.every(a => a.type === "ac"))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── workflowStatus ──────────────────────────────────────────────────────────

test("workflowStatus — by ID", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = workflowStatus(root, "WF-001")
    assert.equal(r.items.length, 1, "tra theo id ⇒ đúng 1 phần tử")
    const w = r.items[0]
    assert.equal(w.id, "WF-001")
    assert.equal(w.type, "feature")
    assert.ok(w.steps.length >= 2)
    assert.ok(w.impacts.length >= 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("workflowStatus — not found", () => {
  const root = tmp()
  try {
    buildFixture(root)
    // Không còn `null`: khuôn `{_index, items}` giữ nguyên kiểu để consumer không phải phân nhánh.
    const r = workflowStatus(root, "WF-999")
    assert.deepEqual(r.items, [])
    assert.ok(r._index, "không tìm thấy vẫn phải nói index tới đâu — có thể file trượt chứ không phải không tồn tại")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── workflowsByModule ────────────────────────────────────────────────────────

test("workflowsByModule", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = workflowsByModule(root, "T")
    assert.ok(r.items.length >= 1)
    assert.equal(r.items[0].module, "T")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── artifactWorkflows ────────────────────────────────────────────────────────

test("artifactWorkflows — artifact touched by workflow", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = artifactWorkflows(root, "T-FR-001")
    assert.ok(r.length >= 1)
    assert.equal(r[0].id, "WF-001")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── governanceList ───────────────────────────────────────────────────────────

test("governanceList", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = governanceList(root)
    assert.ok(r.items.length >= 1)
    assert.equal(r.items[0].type, "governance")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── impactContext ───────────────────────────────────────────────────────────

test("impactContext — change type collects artifacts and neighbors", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = impactContext(root, {
      type: "change",
      description: "modify FR-001",
      artifacts: ["T-FR-001"],
    })
    assert.equal(r.type, "change")
    assert.equal(r.description, "modify FR-001")
    assert.ok(r.changingArtifacts.length >= 1, "should collect the changing artifact")
    assert.equal(r.changingArtifacts[0].id, "T-FR-001")
    assert.ok(r.directImpact.length >= 1, "should have direct impact edges")
    assert.ok(r.relatedContent.length >= 1, "should read file content")
    assert.equal(r.relatedContent[0].id, "T-FR-001")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("impactContext — new type collects modules summary", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = impactContext(root, {
      type: "new",
      description: "add new module X",
    })
    assert.equal(r.type, "new")
    assert.ok(Object.keys(r.modulesSummary).length >= 1, "should have at least one module")
    assert.ok(r.modulesSummary["T"], "should have module T summary")
    assert.ok(r.modulesSummary["T"].fr >= 1, "module T should have FR artifacts")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("impactContext — change with nonexistent artifact returns empty", () => {
  const root = tmp()
  try {
    buildFixture(root)
    const r = impactContext(root, {
      type: "change",
      description: "modify unknown",
      artifacts: ["DOES-NOT-EXIST"],
    })
    assert.equal(r.changingArtifacts.length, 0)
    assert.equal(r.directImpact.length, 0)
    assert.equal(r.relatedContent.length, 0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Link khách: impact(LNK-…) → artifact derived_from ───────────────────────

test("impact(LNK-012) — trả artifact khai derived_from link đó", () => {
  const root = tmp()
  try {
    write(root, "assets/links/LNK-012-quy-trinh.md", [
      "---", "id: LNK-012", "kind: link", "url: https://docs.google.com/document/d/abc",
      "used_by: [HSO-BR-001, HSO-FR-003]", "status: active", "---", "",
    ].join("\n"))
    write(root, "docs/hso/duyet/br.md", fm("HSO-BR-001", "BR", "HSO", "duyet", { derived_from: ["LNK-012"] }))
    write(root, "docs/hso/duyet/fr.md", fm("HSO-FR-003", "FR", "HSO", "duyet", { derived_from: ["LNK-012"] }))
    write(root, "docs/hso/duyet/ac.md", fm("HSO-AC-001", "AC", "HSO", "duyet"))   // không dùng link
    indexRebuild(root)

    const r = impact(root, "LNK-012")
    const ids = r.nodes.map(n => n.id).sort()
    assert.deepEqual(ids, ["HSO-BR-001", "HSO-FR-003", "LNK-012"])
    assert.ok(r.edges.every(e => e.rel === "derived_from" && e.to_id === "LNK-012"))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Doc index ────────────────────────────────────────────────────────────────

test("docIndex — một tài liệu (2 cách gọi tên) + liệt kê mọi tài liệu", () => {
  const root = tmp()
  try {
    write(root, "docs/_shared/guide/user-guide/_index.md", [
      "---", "kind: doc-index", "title: Hướng dẫn sử dụng", "writer_default: business-analyst",
      "sections:",
      "  - file: 01-gioi-thieu.md", "    title: Giới thiệu", "    writer: project-manager", "    status: done",
      "  - file: 02-dang-nhap.md", "    title: Đăng nhập", "    status: todo",
      "---", "",
    ].join("\n"))
    write(root, "docs/_shared/vision/_index.md", [
      "---", "kind: doc-index", "title: Tầm nhìn", "sections:", "  - file: 01-boi-canh.md", "---", "",
    ].join("\n"))
    indexRebuild(root)

    const a = docIndex(root, "guide/user-guide")
    const b = docIndex(root, "docs/_shared/guide/user-guide/")
    assert.equal(a.title, "Hướng dẫn sử dụng")
    assert.deepEqual(a.sections.map(s => s.file), ["01-gioi-thieu.md", "02-dang-nhap.md"])
    assert.deepEqual(b, a)
    assert.equal(docIndex(root, "khong-co"), null)

    const all = docIndex(root)
    assert.deepEqual(all.map(d => [d.doc, d.section_count]), [
      ["docs/_shared/guide/user-guide", 2],
      ["docs/_shared/vision", 1],
    ])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Độ tươi của index (WRK-004 QĐ-10) ────────────────────────────────────────

/** Lùi mốc index của mọi file về quá khứ, vd. "-4 days". */
function ageIndex(root, expr) {
  const db = open(root)
  try { db.exec(`UPDATE file SET indexed_at = datetime('now', '${expr}')`) } finally { close(db) }
}

test("stats — chưa index lần nào thì nói rõ, không im lặng trả 0", () => {
  const root = tmp()
  try {
    indexRebuild(root) // dự án rỗng: không docs/, không workflows/
    const s = stats(root)

    assert.equal(s.nodes, 0)
    assert.equal(s.indexed_at, null)
    assert.equal(s.age_days, null)
    assert.deepEqual(s.skipped, [], "thư mục không tồn tại là ENOENT — không phải file trượt")
    assert.match(s.warning, /chưa index lần nào/)
    assert.match(s.warning, /docgraph:index/, "phải bảo người chạy lệnh gì")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("stats — index vừa chạy xong thì không cảnh báo", () => {
  const root = tmp()
  try {
    buildFixture(root)
    indexRebuild(root)
    const s = stats(root)

    assert.ok(s.indexed_at, "phải có mốc index")
    assert.ok(s.age_days < 1, `index vừa chạy, age_days = ${s.age_days}`)
    assert.equal(s.warning, null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("stats — dữ liệu quá 3 ngày thì cảnh báo kèm số ngày", () => {
  const root = tmp()
  try {
    buildFixture(root)
    indexRebuild(root)
    ageIndex(root, "-4 days")
    const s = stats(root)

    assert.equal(Math.round(s.age_days), 4)
    assert.ok(s.warning, "quá 3 ngày phải có cảnh báo")
    assert.match(s.warning, /4 ngày/)
    assert.match(s.warning, /docgraph:index/)
    assert.ok(s.nodes > 0, "vẫn trả số liệu, cảnh báo không thay thế dữ liệu")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("stats — đúng 2 ngày thì chưa cảnh báo (ngưỡng là 3)", () => {
  const root = tmp()
  try {
    buildFixture(root)
    indexRebuild(root)
    ageIndex(root, "-2 days")
    const s = stats(root)

    assert.equal(Math.round(s.age_days), 2)
    assert.equal(s.warning, null)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("coverage — mốc index nằm ở `_index`, không lẫn vào bảng theo kiểu artifact", () => {
  const root = tmp()
  try {
    buildFixture(root)
    indexRebuild(root)
    ageIndex(root, "-5 days")
    const c = coverage(root)

    assert.ok(c._index, "coverage phải kèm `_index`")
    assert.match(c._index.warning, /5 ngày/)
    assert.equal(Math.round(c._index.age_days), 5)

    // Bucket theo kiểu vẫn đúng hình dạng cũ — consumer duyệt kiểu không vấp phải metadata.
    for (const [key, bucket] of Object.entries(c)) {
      if (key === "_index") continue
      assert.equal(typeof bucket.total, "number", `bucket ${key} phải còn nguyên hình dạng`)
    }
    assert.ok(c.fr?.total > 0, "fixture phải có FR, nếu không phép kiểm này rỗng nghĩa")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("stats — file trượt index bị nêu tên; sửa xong index lại thì tự rụng (WRK-004 QĐ-11)", () => {
  const root = tmp()
  const WF = "workflows/WF-901-broken/workflow.yaml"
  try {
    buildFixture(root)
    // `closure` vừa có giá trị vừa có dòng con — parseSimpleYaml strict từ chối (ca thật WF-011)
    write(root, WF, ["id: WF-901", "type: feature", "title: \"hỏng\"", "closure: xong", "  - note: lẫn kiểu"].join("\n"))
    indexRebuild(root)

    let s = stats(root)
    assert.equal(s.skipped.length, 1, "phải nêu đúng một file trượt")
    assert.match(s.skipped[0].file, /WF-901-broken/)
    assert.ok(s.skipped[0].error, "phải kèm lý do, không chỉ tên file")
    assert.match(s.warning, /1 file không index được/)
    assert.match(s.warning, /docgraph:index/, "phải bảo người chạy lại lệnh gì")
    assert.equal(coverage(root)._index.skipped.length, 1, "coverage cũng phải thấy")
    const wfBroken = s.workflows // fixture vốn đã có workflow sẵn — đếm tương đối, không tuyệt đối

    // Sửa file rồi index lại — đúng yêu cầu "file hỏng thì phải cho index lại".
    write(root, WF, ["id: WF-901", "type: feature", "title: \"đã sửa\"", "status: draft"].join("\n"))
    indexRebuild(root)

    s = stats(root)
    assert.deepEqual(s.skipped, [], "danh sách thuộc lần rebuild gần nhất, không tích luỹ")
    assert.equal(s.warning, null, "sửa xong index lại thì hết cảnh báo")
    assert.equal(s.workflows, wfBroken + 1, "workflow đã sửa vào được DB")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Khuôn `{_index, items}` (WRK-005 QĐ-C4) ──────────────────────────────────

/** 4 trường bắt buộc của `_index` — thiếu trường nào thì consumer mất đúng chỗ đó. */
function assertIndexShape(ix, where) {
  for (const k of ["indexed_at", "age_days", "skipped", "warning"]) {
    assert.ok(k in ix, `${where}: \`_index\` thiếu \`${k}\``)
  }
  assert.ok(Array.isArray(ix.skipped), `${where}: \`skipped\` phải là mảng`)
}

test("workflow queries — 1 workflow.yaml hỏng ⇒ không còn trông như bình thường", () => {
  const root = tmp()
  try {
    buildFixture(root)
    // Ca thật WF-011: `closure` vừa có giá trị vừa có dòng con ⇒ parseSimpleYaml strict từ chối.
    write(root, "workflows/WF-902-broken/workflow.yaml",
      ["id: WF-902", "type: feature", "title: \"hỏng\"", "module: T", "closure: xong", "  - note: lẫn kiểu"].join("\n"))
    indexRebuild(root)

    for (const [where, r] of [
      ["workflowStatus()", workflowStatus(root)],
      ["workflowsByModule()", workflowsByModule(root, "T")],
    ]) {
      assertIndexShape(r._index, where)
      assert.ok(Array.isArray(r.items), `${where}: \`items\` phải là mảng`)
      assert.ok(r.items.length >= 1, `${where}: workflow đọc được vẫn phải trả về`)
      assert.equal(r._index.skipped.length, 1, `${where}: phải nêu đúng 1 file trượt`)
      assert.match(r._index.skipped[0].file, /WF-902-broken/, `${where}: phải nêu tên file`)
      assert.notEqual(r._index.warning, null, `${where}: có file trượt thì phải cảnh báo`)
      assert.match(r._index.warning, /1 file không index được/, where)
      // WF-902 vắng mặt trong `items` — đúng ca "workflow vô hình", chỉ `_index` nói ra.
      assert.ok(!r.items.some(w => w.id === "WF-902"), `${where}: workflow hỏng không có trong items`)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("orphans / governanceList — khuôn `{_index, items}`, dữ liệu nằm trong `items`", () => {
  const root = tmp()
  try {
    buildFixture(root)
    indexRebuild(root)
    ageIndex(root, "-6 days")

    const o = orphans(root)
    assertIndexShape(o._index, "orphans()")
    assert.match(o._index.warning, /6 ngày/, "orphans() phải nói số liệu đã cũ")
    assert.ok(o.items.some(a => a.id === "T-NFR-001"), "NFR mồ côi nằm trong items")

    const g = governanceList(root)
    assertIndexShape(g._index, "governanceList()")
    assert.match(g._index.warning, /6 ngày/, "governanceList() phải nói số liệu đã cũ")
    assert.deepEqual(g.items.map(a => a.id), ["GOV-DEV-001"])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
