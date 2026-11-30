#!/usr/bin/env node
/**
 * Doc-Graph MCP Server — stdio transport.
 *
 * Expose doc-graph tools cho AI agent qua MCP protocol.
 * Node ESM, không dependency ngoài node:*.
 *
 * Cấu hình MCP (global — một server phục vụ mọi dự án, mỗi tool call truyền
 * `projectPath` trỏ vào dự án đích; server walk up tìm memory/doc-graph.db hoặc docs/):
 * {
 *   "mcpServers": {
 *     "doc-graph": {
 *       "command": "node",
 *       "args": ["path/to/minipower/src/core/doc-graph/mcp/server.js"]
 *     }
 *   }
 * }
 *
 * Không truyền `projectPath` → fallback env DOC_GRAPH_ROOT / MP_PROJECT_ROOT (chế độ
 * per-project cũ, vẫn hoạt động để tương thích ngược).
 */

import { createInterface } from "node:readline"
import { indexRebuild, impactApply } from "../lib/indexer.js"
import { check } from "../lib/checker.js"
import { checkLinks } from "../lib/links.js"
import { resolveRoot } from "../lib/resolve.js"
import {
  chain, impact, neighbors, path, coverage, orphans, stats, search,
  workflowStatus, workflowsByModule, artifactWorkflows, governanceList,
  impactContext, docIndex,
} from "../lib/traverser.js"

const PROJECT_PATH_PROP = {
  projectPath: {
    type: "string",
    description: "Absolute path to the project (or any directory inside it). "
      + "The server walks up to find the project root (memory/doc-graph.db or docs/). "
      + "Omit to use DOC_GRAPH_ROOT env.",
  },
}

// ── Tool definitions ─────────────────────────────────────────────────────────

const TOOLS = [
  {
    name: "doc_graph_index",
    description: "Re-index the whole project (full rebuild) from docs/, workflows/, assets/links/ and assets/meeting-note/ — same as `doc:index`. No parameters besides projectPath: there is no incremental or single-file mode (indexing one file at a time loses cross-file edges). Call after editing any indexed file.",
    inputSchema: { type: "object", properties: { ...PROJECT_PATH_PROP } },
  },
  {
    name: "doc_graph_chain",
    description: "Trace the full chain from an artifact forward (BFS). Shows downstream artifacts and edges.",
    inputSchema: {
      type: "object",
      properties: {
        ...PROJECT_PATH_PROP,
        id: { type: "string", description: "Artifact ID (e.g. TEN-FR-001)" },
        depth: { type: "number", description: "Max BFS depth. Default: 5." },
      },
      required: ["id"],
    },
  },
  {
    name: "doc_graph_impact",
    description: "Reverse BFS: what artifacts trace back to this one? Use when assessing change impact.",
    inputSchema: {
      type: "object",
      properties: {
        ...PROJECT_PATH_PROP,
        id: { type: "string", description: "Artifact ID" },
        depth: { type: "number", description: "Max depth. Default: 5." },
      },
      required: ["id"],
    },
  },
  {
    name: "doc_graph_neighbors",
    description: "Get direct incoming and outgoing edges of an artifact.",
    inputSchema: {
      type: "object",
      properties: {
        ...PROJECT_PATH_PROP,
        id: { type: "string", description: "Artifact ID" },
        rel: { type: "string", description: "Filter by relation type (satisfies, tests, refines, etc.)" },
      },
      required: ["id"],
    },
  },
  {
    name: "doc_graph_path",
    description: "Find shortest path between two artifacts. Returns path and cumulative confidence.",
    inputSchema: {
      type: "object",
      properties: {
        ...PROJECT_PATH_PROP,
        from: { type: "string", description: "Source artifact ID" },
        to: { type: "string", description: "Target artifact ID" },
        max_hops: { type: "number", description: "Max hops. Default: 10." },
      },
      required: ["from", "to"],
    },
  },
  {
    name: "doc_graph_coverage",
    description: "Coverage stats per module: total, draft, approved, linked, orphan by artifact type.",
    inputSchema: {
      type: "object",
      properties: {
        ...PROJECT_PATH_PROP,
        module: { type: "string", description: "Module code (e.g. TEN). Omit for all modules." },
      },
    },
  },
  {
    name: "doc_graph_orphans",
    description: "List artifacts with no edges (neither incoming nor outgoing).",
    inputSchema: { type: "object", properties: { ...PROJECT_PATH_PROP } },
  },
  {
    name: "doc_graph_stats",
    description: "Graph summary: node/edge counts, modules, provenance breakdown, workflow count.",
    inputSchema: { type: "object", properties: { ...PROJECT_PATH_PROP } },
  },
  {
    name: "doc_graph_search",
    description: "Search artifacts by ID or title substring.",
    inputSchema: {
      type: "object",
      properties: {
        ...PROJECT_PATH_PROP,
        query: { type: "string", description: "Search term" },
        type: { type: "string", description: "Filter by artifact type (fr, ac, uc, etc.)" },
        module: { type: "string", description: "Filter by module" },
      },
      required: ["query"],
    },
  },
  {
    name: "doc_graph_check",
    description: "Re-index the whole project (full rebuild), then run the CI-level checks — same as `doc:check`. Returns findings (FAIL: duplicate ID, file that could not be indexed; WARN: FR without AC, AC without test) and index stats.",
    inputSchema: { type: "object", properties: { ...PROJECT_PATH_PROP } },
  },
  {
    name: "doc_graph_workflow_status",
    description: "Get workflow status including steps and impacted artifacts.",
    inputSchema: {
      type: "object",
      properties: {
        ...PROJECT_PATH_PROP,
        id: { type: "string", description: "Workflow ID (e.g. WF-001). Omit to list all." },
      },
    },
  },
  {
    name: "doc_graph_workflow_list",
    description: "List workflows filtered by module and/or status.",
    inputSchema: {
      type: "object",
      properties: {
        ...PROJECT_PATH_PROP,
        module: { type: "string", description: "Filter by module" },
        status: { type: "string", description: "Filter by status (draft, in-progress, done, cancelled)" },
      },
    },
  },
  {
    name: "doc_graph_artifact_workflows",
    description: "Which workflows touched a given artifact?",
    inputSchema: {
      type: "object",
      properties: { ...PROJECT_PATH_PROP, id: { type: "string", description: "Artifact ID" } },
      required: ["id"],
    },
  },
  {
    name: "doc_graph_governance",
    description: "List governance documents indexed from docs/_governance/.",
    inputSchema: { type: "object", properties: { ...PROJECT_PATH_PROP } },
  },
  {
    name: "doc_graph_links",
    description: "Review the client link register (assets/links/) against 8 machine criteria: stale last_checked, orphan, used_by/derived_from pointing to missing IDs, approved artifact without snapshot, duplicate url, revoked/no-access link still in use, missing required fields. Warnings only, grouped by added_by. Reads project files directly; never opens any URL.",
    inputSchema: { type: "object", properties: { ...PROJECT_PATH_PROP } },
  },
  {
    name: "doc_graph_doc_index",
    description: "Section index of a shared document (docs/_shared/<doc>/_index.md): sections, writer, due, status. Omit doc to list all documents.",
    inputSchema: {
      type: "object",
      properties: {
        ...PROJECT_PATH_PROP,
        doc: { type: "string", description: "Document folder, e.g. guide/user-guide or docs/_shared/guide/user-guide. Omit to list all." },
      },
    },
  },
  {
    name: "doc_graph_impact_context",
    description: "Collect context for impact analysis. Returns structured data for LLM to analyze. Use BEFORE asking LLM about impact.",
    inputSchema: {
      type: "object",
      properties: {
        ...PROJECT_PATH_PROP,
        type: { type: "string", enum: ["new", "change"], description: "new = new feature/module, change = modifying existing" },
        description: { type: "string", description: "What is being changed or added" },
        artifacts: { type: "array", items: { type: "string" }, description: "IDs being changed (for 'change' type)" },
        new_artifacts: { type: "array", items: { type: "string" }, description: "New artifact IDs (for 'new' type)" },
      },
      required: ["type", "description"],
    },
  },
  {
    name: "doc_graph_impact_apply",
    description: "After human approves impact analysis, update frontmatter traces in affected files and re-index.",
    inputSchema: {
      type: "object",
      properties: {
        ...PROJECT_PATH_PROP,
        updates: {
          type: "array",
          items: {
            type: "object",
            properties: {
              artifactId: { type: "string", description: "Artifact ID to update" },
              addTraces: { type: "object", description: "Traces to add, e.g. {cascades: ['ORG-FR-003'], impacted_by: ['TEN-FR-001']}" },
            },
            required: ["artifactId", "addTraces"],
          },
        },
      },
      required: ["updates"],
    },
  },
]

// ── Tool dispatch ────────────────────────────────────────────────────────────

function handleToolCall(name, args) {
  const root = resolveRoot(args.projectPath)
  switch (name) {
    case "doc_graph_index": {
      const extra = Object.keys(args).filter(k => k !== "projectPath")
      if (extra.length) throw new Error(`doc_graph_index không nhận tham số (${extra.join(", ")}) — luôn index lại toàn bộ`)
      return indexRebuild(root)
    }
    case "doc_graph_chain":
      return chain(root, args.id, args.depth ?? 5)
    case "doc_graph_impact":
      return impact(root, args.id, args.depth ?? 5)
    case "doc_graph_neighbors":
      return neighbors(root, args.id, args.rel)
    case "doc_graph_path":
      return path(root, args.from, args.to, args.max_hops ?? 10)
    case "doc_graph_coverage":
      return coverage(root, args.module)
    case "doc_graph_orphans":
      return orphans(root)
    case "doc_graph_stats":
      return stats(root)
    case "doc_graph_search":
      return search(root, args.query, args.type, args.module)
    case "doc_graph_check":
      return check(root)
    case "doc_graph_workflow_status":
      return workflowStatus(root, args.id)
    case "doc_graph_workflow_list":
      return workflowsByModule(root, args.module || "", args.status)
    case "doc_graph_artifact_workflows":
      return artifactWorkflows(root, args.id)
    case "doc_graph_governance":
      return governanceList(root)
    case "doc_graph_links":
      return checkLinks(root)
    case "doc_graph_doc_index":
      return docIndex(root, args.doc)
    case "doc_graph_impact_context":
      return impactContext(root, { type: args.type, description: args.description, artifacts: args.artifacts, newArtifacts: args.new_artifacts })
    case "doc_graph_impact_apply":
      return impactApply(root, args.updates)
    default:
      throw new Error(`Unknown tool: ${name}`)
  }
}

// ── MCP stdio protocol ──────────────────────────────────────────────────────

const rl = createInterface({ input: process.stdin })

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n")
}

rl.on("line", (line) => {
  let msg
  try {
    msg = JSON.parse(line)
  } catch {
    return // ignore non-JSON lines
  }

  const { jsonrpc, id, method, params } = msg

  if (method === "initialize") {
    send({
      jsonrpc: "2.0", id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "doc-graph", version: "0.2.0" },
      },
    })
    return
  }

  if (method === "notifications/initialized") {
    return // no response needed
  }

  if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools: TOOLS } })
    return
  }

  if (method === "tools/call") {
    const { name, arguments: toolArgs } = params
    try {
      const result = handleToolCall(name, toolArgs || {})
      send({
        jsonrpc: "2.0", id,
        result: {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        },
      })
    } catch (e) {
      send({
        jsonrpc: "2.0", id,
        result: {
          content: [{ type: "text", text: `Error: ${e.message}` }],
          isError: true,
        },
      })
    }
    return
  }

  // Unknown method
  send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } })
})

rl.on("close", () => process.exit(0))
