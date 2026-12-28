import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"
import { dirname } from "node:path"

const HERE = dirname(fileURLToPath(import.meta.url))
const SERVER = join(HERE, "..", "mcp", "server.js")

function tmp() { return mkdtempSync(join(tmpdir(), "dg-mcp-")) }

function write(root, rel, text) {
  const p = join(root, ...rel.split("/"))
  mkdirSync(join(p, ".."), { recursive: true })
  writeFileSync(p, text, "utf8")
}

/**
 * Send JSON-RPC messages to MCP server via stdin, return stdout lines parsed.
 */
function mcpCall(root, messages) {
  const input = messages.map(m => JSON.stringify(m)).join("\n") + "\n"
  const out = execFileSync("node", [SERVER], {
    input,
    env: { ...process.env, DOCGRAPH_ROOT: root },
    timeout: 10000,
  })
  return out.toString().trim().split("\n").filter(Boolean).map(l => JSON.parse(l))
}

// ── initialize ───────────────────────────────────────────────────────────────

test("MCP initialize", () => {
  const root = tmp()
  try {
    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
    ])
    assert.equal(responses[0].id, 1)
    assert.equal(responses[0].result.serverInfo.name, "docgraph")
    assert.ok(responses[0].result.capabilities.tools)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── tools/list ───────────────────────────────────────────────────────────────

test("MCP tools/list returns 18 tools", () => {
  const root = tmp()
  try {
    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
    ])
    const toolsResult = responses.find(r => r.id === 2)
    assert.ok(toolsResult)
    assert.equal(toolsResult.result.tools.length, 18)
    const names = toolsResult.result.tools.map(t => t.name)
    assert.ok(names.includes("docgraph_chain"))
    assert.ok(names.includes("docgraph_impact"))
    assert.ok(names.includes("docgraph_stats"))
    assert.ok(names.includes("docgraph_workflow_status"))
    assert.ok(names.includes("docgraph_links"))
    assert.ok(names.includes("docgraph_doc_index"))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── tools/call — index + stats ───────────────────────────────────────────────

test("MCP tools/call — index rebuild then stats", () => {
  const root = tmp()
  try {
    write(root, "docs/t/fr.md", [
      "---", "id: T-FR-001", "kind: FR", "module: T", "---", "# FR",
    ].join("\n"))

    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "docgraph_index", arguments: {} } },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "docgraph_stats", arguments: {} } },
    ])

    const indexResult = responses.find(r => r.id === 2)
    assert.ok(indexResult)
    assert.ok(!indexResult.result.isError)
    const indexData = JSON.parse(indexResult.result.content[0].text)
    assert.equal(indexData.indexed, 1)

    const statsResult = responses.find(r => r.id === 3)
    const statsData = JSON.parse(statsResult.result.content[0].text)
    assert.equal(statsData.nodes, 1)
    assert.ok(statsData.modules.includes("T"))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── tools/call — docgraph_index luôn index lại toàn bộ ──────────────────────

test("MCP docgraph_index — sửa ac.md sau lần index trước: cạnh TC → AC (tc.md không đổi) vẫn còn", () => {
  const root = tmp()
  const ac = (extra) => ["---", "id: D-AC-001", "kind: AC", "module: D", "traces:", "  satisfies:", "    - D-FR-001", "---", "# D-AC-001", ...extra].join("\n")
  try {
    write(root, "docs/d/f/fr.md", ["---", "id: D-FR-001", "kind: FR", "module: D", "---", "# D-FR-001"].join("\n"))
    write(root, "docs/d/f/ac.md", ac([]))
    write(root, "docs/d/f/tc.md", ["---", "id: D-TC-001", "kind: TC", "module: D", "traces:", "  tests:", "    - D-AC-001", "---", "# D-TC-001"].join("\n"))
    const index = { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "docgraph_index", arguments: {} } }
    const incoming = { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "docgraph_neighbors", arguments: { id: "D-AC-001", rel: "tests" } } }
    const testsInto = (responses) =>
      JSON.parse(responses.find(r => r.id === 3).result.content[0].text).incoming.map(e => e.from_id)

    assert.deepEqual(testsInto(mcpCall(root, [{ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }, index, incoming])), ["D-TC-001"])
    write(root, "docs/d/f/ac.md", ac(["Sửa tiêu chí."]))
    assert.deepEqual(testsInto(mcpCall(root, [{ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }, index, incoming])), ["D-TC-001"])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("MCP docgraph_index — tham số cũ (file, mode) bị từ chối rõ; schema không còn tham số", () => {
  const root = tmp()
  try {
    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "docgraph_index", arguments: { file: "docs/d/f/ac.md" } } },
      { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "docgraph_index", arguments: { mode: "incremental" } } },
    ])
    const tool = responses.find(r => r.id === 2).result.tools.find(t => t.name === "docgraph_index")
    assert.deepEqual(Object.keys(tool.inputSchema.properties), ["projectPath"])
    for (const id of [3, 4]) {
      const r = responses.find(x => x.id === id).result
      assert.equal(r.isError, true)
      assert.match(r.content[0].text, /docgraph_index không nhận tham số .* luôn index lại toàn bộ/)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── tools/call — check (tự index như docgraph:check) ──────────────────────────────

test("MCP tools/call — docgraph_check tự index trước khi kiểm (không cần docgraph_index)", () => {
  const root = tmp()
  try {
    write(root, "docs/t/fr.md", ["---", "id: TT-FR-001", "kind: FR", "module: TT", "---", "# TT-FR-001"].join("\n"))
    write(root, "docs/u/fr.md", ["# U", "## TT-FR-001 — khai lại"].join("\n"))

    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "docgraph_check", arguments: {} } },
    ])
    const data = JSON.parse(responses.find(r => r.id === 2).result.content[0].text)
    assert.equal(data.stats.indexed, 2)
    assert.equal(data.stats.artifacts, 1)
    assert.deepEqual(data.findings.map(f => f.code), ["duplicate-id"])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── tools/call — chain ───────────────────────────────────────────────────────

test("MCP tools/call — chain", () => {
  const root = tmp()
  try {
    write(root, "docs/t/fr.md", [
      "---", "id: T-FR-001", "kind: FR", "module: T",
      "traces:", "  satisfies:", "    - T-AC-001", "---", "# FR",
    ].join("\n"))
    write(root, "docs/t/ac.md", [
      "---", "id: T-AC-001", "kind: AC", "module: T", "---", "# AC",
    ].join("\n"))

    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "docgraph_index", arguments: {} } },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "docgraph_chain", arguments: { id: "T-FR-001" } } },
    ])

    const chainResult = responses.find(r => r.id === 3)
    const data = JSON.parse(chainResult.result.content[0].text)
    assert.ok(data.nodes.length >= 2)
    const ids = data.nodes.map(n => n.id)
    assert.ok(ids.includes("T-FR-001"))
    assert.ok(ids.includes("T-AC-001"))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── tools/call — unknown tool ────────────────────────────────────────────────

// ── tools/call — multi-project (projectPath) ────────────────────────────────

test("MCP tools/call — projectPath resolve đúng root, không cần DOCGRAPH_ROOT env", () => {
  const root = tmp()
  try {
    write(root, "docs/t/fr.md", ["---", "id: T-FR-001", "kind: FR", "module: T", "---", "# FR"].join("\n"))

    const input = [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "docgraph_index", arguments: { projectPath: root } } },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "docgraph_stats", arguments: { projectPath: join(root, "docs", "t") } } },
    ]
    const out = execFileSync("node", [SERVER], {
      input: input.map(m => JSON.stringify(m)).join("\n") + "\n",
      env: { ...process.env, DOCGRAPH_ROOT: undefined },
      timeout: 10000,
    })
    const responses = out.toString().trim().split("\n").filter(Boolean).map(l => JSON.parse(l))

    const indexData = JSON.parse(responses.find(r => r.id === 2).result.content[0].text)
    assert.equal(indexData.indexed, 1)
    const statsData = JSON.parse(responses.find(r => r.id === 3).result.content[0].text)
    assert.equal(statsData.nodes, 1)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("MCP tools/call — hai dự án khác nhau trong cùng phiên, DB tách biệt", () => {
  const rootA = tmp()
  const rootB = tmp()
  try {
    write(rootA, "docs/a/fr.md", ["---", "id: A-FR-001", "kind: FR", "module: A", "---", "# FR"].join("\n"))
    write(rootB, "docs/b/fr.md", ["---", "id: B-FR-001", "kind: FR", "module: B", "---", "# FR"].join("\n"))

    const responses = mcpCall(rootA, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "docgraph_index", arguments: { projectPath: rootA } } },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "docgraph_index", arguments: { projectPath: rootB } } },
      { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "docgraph_search", arguments: { projectPath: rootA, query: "FR" } } },
      { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "docgraph_search", arguments: { projectPath: rootB, query: "FR" } } },
    ])

    const searchA = JSON.parse(responses.find(r => r.id === 4).result.content[0].text)
    const searchB = JSON.parse(responses.find(r => r.id === 5).result.content[0].text)
    assert.deepEqual(searchA.map(a => a.id), ["A-FR-001"])
    assert.deepEqual(searchB.map(a => a.id), ["B-FR-001"])
  } finally {
    rmSync(rootA, { recursive: true, force: true })
    rmSync(rootB, { recursive: true, force: true })
  }
})

test("MCP tools/call — docgraph_index với projectPath + tham số lạ vẫn bị từ chối", () => {
  const root = tmp()
  try {
    write(root, "docs/.keep.md", "# keep")
    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "docgraph_index", arguments: { projectPath: root, mode: "incremental" } } },
    ])
    const r = responses.find(x => x.id === 2).result
    assert.equal(r.isError, true)
    assert.match(r.content[0].text, /docgraph_index không nhận tham số/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("MCP tools/call — projectPath không resolve được → lỗi rõ", () => {
  const root = tmp()
  try {
    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "docgraph_stats", arguments: { projectPath: join(tmpdir(), "khong-ton-tai-docgraph-xyz") } } },
    ])
    const r = responses.find(x => x.id === 2).result
    assert.equal(r.isError, true)
    assert.match(r.content[0].text, /Không tìm thấy dự án docgraph/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("MCP tools/call — unknown tool returns error", () => {
  const root = tmp()
  try {
    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "nope", arguments: {} } },
    ])
    const r = responses.find(r => r.id === 2)
    assert.ok(r.result.isError)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── tools/call — link khách + đầu mục tài liệu ───────────────────────────────

test("MCP tools/call — docgraph_impact(LNK-…) trả artifact derived_from", () => {
  const root = tmp()
  try {
    write(root, "assets/links/LNK-012-quy-trinh.md", [
      "---", "id: LNK-012", "kind: link", "url: https://docs.google.com/document/d/abc",
      "used_by: [HSO-BR-001]", "status: active", "---", "",
    ].join("\n"))
    write(root, "docs/hso/br.md", [
      "---", "id: HSO-BR-001", "kind: BR", "module: HSO",
      "traces:", "  derived_from: [LNK-012]", "---", "# BR",
    ].join("\n"))

    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "docgraph_index", arguments: {} } },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "docgraph_impact", arguments: { id: "LNK-012" } } },
    ])
    const r = responses.find(x => x.id === 3)
    assert.ok(!r.result.isError)
    const data = JSON.parse(r.result.content[0].text)
    assert.deepEqual(data.nodes.map(n => n.id).sort(), ["HSO-BR-001", "LNK-012"])
    assert.equal(data.edges[0].rel, "derived_from")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ── Khuôn `{_index, items}` qua MCP (WRK-005 QĐ-C4) ─────────────────────────

test("MCP — workflow_status/workflow_list/orphans/governance trả kèm `_index`; workflow hỏng lộ ra ở `skipped`", () => {
  const root = tmp()
  try {
    write(root, "docs/t/fr.md", ["---", "id: T-FR-001", "kind: FR", "module: T", "---", "# FR"].join("\n"))
    write(root, "docs/_governance/dev-rules.md",
      ["---", "id: GOV-DEV-001", "kind: governance", "title: Dev Rules", "---", "# Rules"].join("\n"))
    write(root, "workflows/WF-001-ok/workflow.yaml",
      ["id: WF-001", "type: feature", "title: OK", "status: draft", "module: T"].join("\n"))
    // `closure` vừa có giá trị vừa có dòng con ⇒ file trượt index (ca thật WF-011).
    write(root, "workflows/WF-902-broken/workflow.yaml",
      ["id: WF-902", "type: feature", "title: \"hỏng\"", "module: T", "closure: xong", "  - note: lẫn kiểu"].join("\n"))

    const call = (id, name, args = {}) => ({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } })
    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      call(2, "docgraph_index"),
      call(3, "docgraph_workflow_status"),
      call(4, "docgraph_workflow_list", { module: "T" }),
      call(5, "docgraph_orphans"),
      call(6, "docgraph_governance"),
      call(7, "docgraph_workflow_status", { id: "WF-001" }),
    ])
    const data = (id) => JSON.parse(responses.find(r => r.id === id).result.content[0].text)

    for (const id of [3, 4, 5, 6, 7]) {
      const d = data(id)
      assert.ok(Array.isArray(d.items), `tool #${id}: \`items\` phải là mảng`)
      for (const k of ["indexed_at", "age_days", "skipped", "warning"]) {
        assert.ok(k in d._index, `tool #${id}: \`_index\` thiếu \`${k}\``)
      }
    }
    // Hai tool workflow phải nói được "có file trượt" — không im lặng trả danh sách thiếu.
    for (const id of [3, 4]) {
      assert.equal(data(id)._index.skipped.length, 1, `tool #${id}: phải nêu file trượt`)
      assert.match(data(id)._index.skipped[0].file, /WF-902-broken/)
      assert.notEqual(data(id)._index.warning, null, `tool #${id}: phải có cảnh báo`)
      assert.deepEqual(data(id).items.map(w => w.id), ["WF-001"], `tool #${id}: WF-902 vô hình trong items`)
    }
    assert.deepEqual(data(6).items.map(a => a.id), ["GOV-DEV-001"])
    assert.equal(data(7).items.length, 1, "tra theo id ⇒ đúng 1 phần tử")
    assert.equal(data(7).items[0].id, "WF-001")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("MCP tools/call — docgraph_links + docgraph_doc_index", () => {
  const root = tmp()
  try {
    write(root, "assets/links/LNK-001-a.md", [
      "---", "id: LNK-001", "kind: link", "url: https://docs.google.com/document/d/abc",
      "owner_external: Khách", "used_by: []", "status: active", "added_by: business-analyst",
      "last_checked: 2999-01-01", "---", "",
    ].join("\n"))
    write(root, "docs/_shared/vision/_index.md", [
      "---", "kind: doc-index", "title: Tầm nhìn", "sections:",
      "  - file: 01-boi-canh.md", "    title: Bối cảnh", "    status: todo", "---", "",
    ].join("\n"))

    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "docgraph_index", arguments: {} } },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "docgraph_links", arguments: {} } },
      { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "docgraph_doc_index", arguments: { doc: "vision" } } },
    ])
    const links = JSON.parse(responses.find(x => x.id === 3).result.content[0].text)
    assert.deepEqual(links.findings.map(f => f.code), ["link-orphan"])
    assert.equal(links.groups[0].added_by, "business-analyst")

    const di = JSON.parse(responses.find(x => x.id === 4).result.content[0].text)
    assert.equal(di.title, "Tầm nhìn")
    assert.deepEqual(di.sections.map(s => [s.file, s.status]), [["01-boi-canh.md", "todo"]])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
