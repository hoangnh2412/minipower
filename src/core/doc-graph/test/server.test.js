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

test("MCP tools/list returns 16 tools", () => {
  const root = tmp()
  try {
    const responses = mcpCall(root, [
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
    ])
    const toolsResult = responses.find(r => r.id === 2)
    assert.ok(toolsResult)
    assert.equal(toolsResult.result.tools.length, 16)
    const names = toolsResult.result.tools.map(t => t.name)
    assert.ok(names.includes("doc_graph_chain"))
    assert.ok(names.includes("doc_graph_impact"))
    assert.ok(names.includes("doc_graph_stats"))
    assert.ok(names.includes("doc_graph_workflow_status"))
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
