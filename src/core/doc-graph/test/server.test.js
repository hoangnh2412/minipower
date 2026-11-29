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
    env: { ...process.env, DOC_GRAPH_ROOT: root },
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
    assert.equal(responses[0].result.serverInfo.name, "doc-graph")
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
    assert.ok(names.includes("doc_graph_chain"))
    assert.ok(names.includes("doc_graph_impact"))
    assert.ok(names.includes("doc_graph_stats"))
    assert.ok(names.includes("doc_graph_workflow_status"))
    assert.ok(names.includes("doc_graph_links"))
    assert.ok(names.includes("doc_graph_doc_index"))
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
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "doc_graph_index", arguments: { mode: "rebuild" } } },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "doc_graph_stats", arguments: {} } },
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
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "doc_graph_index", arguments: { mode: "rebuild" } } },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "doc_graph_chain", arguments: { id: "T-FR-001" } } },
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

test("MCP tools/call — doc_graph_impact(LNK-…) trả artifact derived_from", () => {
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
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "doc_graph_index", arguments: { mode: "rebuild" } } },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "doc_graph_impact", arguments: { id: "LNK-012" } } },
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

test("MCP tools/call — doc_graph_links + doc_graph_doc_index", () => {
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
      { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "doc_graph_index", arguments: { mode: "rebuild" } } },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "doc_graph_links", arguments: {} } },
      { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "doc_graph_doc_index", arguments: { doc: "vision" } } },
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
