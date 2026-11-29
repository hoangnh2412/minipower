/**
 * Doc-Graph — Parser.
 *
 * Parse 1 file → artifacts + links.
 * Hai chế độ:
 *   - Markdown: frontmatter YAML (explicit) + regex fallback (cofile)
 *   - Workflow: workflow.yaml → workflow + steps + impacts
 *
 * Logic thuần, không LLM.
 */

import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"

// ── ID regex ─────────────────────────────────────────────────────────────────

/**
 * Match artifact IDs: ORD-FR-001, TEN-AC-029, SYS-NFR-001, ADR-001, DOC-03...
 * Bỏ qua placeholder {MOD}-FR-001.
 */
const ID_RE = /(?<!\{)\b([A-Z][A-Z0-9]{1,5})-(UC|FR|BR|AC|NFR|TC|CMP|DEPLOY|TEST)-(\d{2,4})\b/g

/** Standalone IDs: ADR-NNN, DOC-NN, WF-NNN */
const STANDALONE_RE = /\b(ADR)-(\d{3})\b|\b(DOC)-(\d{2})\b/g

const KIND_MAP = {
  UC: "uc", FR: "fr", BR: "br", AC: "ac", NFR: "nfr",
  TC: "tc", CMP: "cmp", DEPLOY: "deploy", TEST: "test",
  ADR: "adr", DOC: "doc",
}

// ── Frontmatter parser ───────────────────────────────────────────────────────

const FM_FENCE = /^---\s*$/

/**
 * Tách YAML frontmatter từ nội dung markdown.
 * @param {string} text
 * @returns {{ frontmatter: Record<string,any>|null, bodyStart: number }}
 */
export function extractFrontmatter(text) {
  const lines = text.split(/\r?\n/)
  if (!FM_FENCE.test(lines[0])) return { frontmatter: null, bodyStart: 0 }

  let end = -1
  for (let i = 1; i < lines.length; i++) {
    if (FM_FENCE.test(lines[i])) { end = i; break }
  }
  if (end < 0) return { frontmatter: null, bodyStart: 0 }

  const yamlBlock = lines.slice(1, end).join("\n")
  const fm = parseSimpleYaml(yamlBlock)
  return { frontmatter: fm, bodyStart: end + 1 }
}

/**
 * Parse YAML đơn giản cho frontmatter + workflow.yaml.
 * Không dùng thư viện — chỉ hỗ trợ format minipower.
 *
 * Hỗ trợ:
 *   key: value
 *   key: [a, b, c]
 *   key:
 *     subkey: value
 *     subkey:
 *       - item
 *   key:                    ← array-of-objects (workflow steps)
 *     - name: discovery
 *       status: approved
 *     - name: plan
 *       status: pending
 *
 * @param {string} yaml
 * @returns {Record<string,any>}
 */
export function parseSimpleYaml(yaml) {
  const result = {}
  const lines = yaml.split(/\r?\n/)

  let topKey = null       // current top-level key
  let subKey = null       // current sub-key (nested object)
  let inArrayOfObjects = false
  let currentArrayObj = null

  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith("#")) continue

    const indent = line.search(/\S/)
    const trimmed = line.trim()

    // ── Array item ──
    if (trimmed.startsWith("- ")) {
      const afterDash = trimmed.slice(2).trim()
      const kvMatch = afterDash.match(/^([A-Za-z_][\w-]*):\s*(.*)$/)

      if (kvMatch && topKey) {
        // `- name: value` → array of objects
        inArrayOfObjects = true
        // Save previous object
        if (currentArrayObj) {
          if (!Array.isArray(result[topKey])) result[topKey] = []
          result[topKey].push(currentArrayObj)
        }
        currentArrayObj = {}
        currentArrayObj[kvMatch[1]] = parseInlineValue(kvMatch[2].trim())
        subKey = null
      } else if (subKey && topKey) {
        // `- value` under subkey
        if (inArrayOfObjects && currentArrayObj) {
          if (!Array.isArray(currentArrayObj[subKey])) currentArrayObj[subKey] = []
          currentArrayObj[subKey].push(afterDash)
        } else {
          if (!result[topKey]) result[topKey] = {}
          if (!Array.isArray(result[topKey][subKey])) result[topKey][subKey] = []
          result[topKey][subKey].push(afterDash)
        }
      } else if (topKey) {
        // `- value` directly under topKey (simple array)
        if (!Array.isArray(result[topKey])) result[topKey] = []
        result[topKey].push(afterDash)
      }
      continue
    }

    // ── Key: value ──
    const m = line.match(/^(\s*)([A-Za-z_][\w-]*):\s*(.*)$/)
    if (!m) continue

    const [, sp, key, rawVal] = m
    const val = rawVal.trim()

    if (sp.length === 0) {
      // Flush previous array-of-objects
      if (inArrayOfObjects && currentArrayObj && topKey) {
        if (!Array.isArray(result[topKey])) result[topKey] = []
        result[topKey].push(currentArrayObj)
      }
      // Top-level key
      topKey = key
      subKey = null
      inArrayOfObjects = false
      currentArrayObj = null
      if (val) {
        result[key] = parseInlineValue(val)
      }
    } else if (inArrayOfObjects && currentArrayObj) {
      // Property of current array object: `  status: approved`
      currentArrayObj[key] = parseInlineValue(val || null)
      if (!val) subKey = key
    } else if (topKey && sp.length > 0) {
      // Nested key under topKey
      if (typeof result[topKey] !== "object" || Array.isArray(result[topKey])) {
        result[topKey] = {}
      }
      subKey = key
      if (val) {
        result[topKey][key] = parseInlineValue(val)
        subKey = null
      }
    }
  }

  // Flush last array-of-objects
  if (inArrayOfObjects && currentArrayObj && topKey) {
    if (!Array.isArray(result[topKey])) result[topKey] = []
    result[topKey].push(currentArrayObj)
  }

  return result
}

function parseInlineValue(val) {
  // Inline array: [a, b, c]
  if (val.startsWith("[") && val.endsWith("]")) {
    return val.slice(1, -1).split(",").map(s => s.trim()).filter(Boolean)
  }
  // Number
  if (/^-?\d+(\.\d+)?$/.test(val)) return Number(val)
  // Boolean
  if (val === "true") return true
  if (val === "false") return false
  if (val === "null") return null
  // String — strip quotes
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    return val.slice(1, -1)
  }
  return val
}

// ── Markdown file parser ─────────────────────────────────────────────────────

/**
 * @param {string} filePath - absolute path
 * @param {string} relPath  - relative to project root (for storage)
 * @returns {{ artifacts: object[], links: object[], references: string[], hash: string, filePath: string }}
 */
export function parseMarkdown(filePath, relPath) {
  const text = readFileSync(filePath, "utf8")
  const hash = sha256(text)
  const { frontmatter, bodyStart } = extractFrontmatter(text)
  const lines = text.split(/\r?\n/)

  /** @type {object[]} */
  const artifacts = []
  /** @type {object[]} */
  const links = []
  /** @type {string[]} */
  const references = []

  if (frontmatter && frontmatter.id) {
    // ── Structured frontmatter mode ──
    const a = {
      id: frontmatter.id,
      type: (frontmatter.kind || frontmatter.type || guessTypeFromId(frontmatter.id)).toLowerCase(),
      module: frontmatter.module ?? guessModuleFromId(frontmatter.id),
      feature: frontmatter.feature ?? null,
      title: frontmatter.title ?? "",
      status: frontmatter.status ?? "draft",
      version: frontmatter.version ?? null,
      file_path: relPath,
      start_line: 1,
      hash,
    }
    artifacts.push(a)

    // Parse traces → links
    if (frontmatter.traces && typeof frontmatter.traces === "object") {
      for (const [rel, targets] of Object.entries(frontmatter.traces)) {
        const list = Array.isArray(targets) ? targets : [targets]
        for (const targetId of list) {
          links.push({
            from_id: frontmatter.id,
            to_id: String(targetId),
            rel,
            provenance: "explicit",
            confidence: 1.0,
            file_path: relPath,
            line: null,
          })
        }
      }
    }
  }

  // ── Regex scan on body (fallback or supplement) ──
  const declaredIds = new Set(artifacts.map(a => a.id))
  const idsInFile = new Set()

  for (let i = 0; i < lines.length; i++) {
    for (const re of [ID_RE, STANDALONE_RE]) {
      re.lastIndex = 0
      let m
      while ((m = re.exec(lines[i]))) {
        const id = m[0]
        idsInFile.add(id)

        if (!declaredIds.has(id) && isDeclaration(lines[i], id)) {
          artifacts.push({
            id,
            type: guessTypeFromId(id),
            module: guessModuleFromId(id),
            feature: null,
            title: "",
            status: "draft",
            version: null,
            file_path: relPath,
            start_line: i + 1,
            hash: null,
          })
          declaredIds.add(id)
        } else if (!declaredIds.has(id)) {
          references.push(id)
        }
      }
    }
  }

  // ── Cofile links: IDs co-occurring in same file ──
  if (!frontmatter?.id) {
    const frs = [...idsInFile].filter(id => id.includes("-FR-"))
    const acs = [...idsInFile].filter(id => id.includes("-AC-"))
    const tcs = [...idsInFile].filter(id => id.includes("-TC-"))
    for (const fr of frs) {
      for (const ac of acs) {
        links.push({
          from_id: fr, to_id: ac, rel: "satisfies",
          provenance: "cofile", confidence: 0.8, file_path: relPath, line: null,
        })
      }
    }
    for (const ac of acs) {
      for (const tc of tcs) {
        links.push({
          from_id: ac, to_id: tc, rel: "tests",
          provenance: "cofile", confidence: 0.8, file_path: relPath, line: null,
        })
      }
    }
  }

  return { artifacts, links, references, hash, filePath: relPath }
}

// ── Workflow parser ──────────────────────────────────────────────────────────

/**
 * @param {string} filePath - absolute path to workflow.yaml
 * @param {string} relPath  - relative to project root
 * @returns {{ workflow: object, steps: object[], impacts: object[], hash: string, filePath: string }}
 */
export function parseWorkflow(filePath, relPath) {
  const text = readFileSync(filePath, "utf8")
  const hash = sha256(text)
  const data = parseSimpleYaml(text)

  const workflow = {
    id: data.id ?? null,
    title: data.title ?? "",
    type: data.type ?? "custom",
    status: data.status ?? "draft",
    module: data.module ?? null,
    feature: data.feature ?? null,
    owner: data.owner ?? null,
    created_at: data.created_at ?? null,
    updated_at: data.updated_at ?? null,
    file_path: relPath,
  }

  const steps = []
  if (Array.isArray(data.steps)) {
    data.steps.forEach((s, i) => {
      steps.push({
        workflow_id: workflow.id,
        name: s.name ?? `step-${i + 1}`,
        seq: i + 1,
        status: s.status ?? "pending",
        approved_by: s.approved_by ?? null,
        approved_at: s.approved_at ?? null,
        skip_reason: s.skip_reason ?? null,
      })
    })
  }

  const impacts = []
  if (Array.isArray(data.impacts)) {
    for (const artifactId of data.impacts) {
      impacts.push({
        workflow_id: workflow.id,
        artifact_id: String(artifactId),
        action: "update",
      })
    }
  }

  return { workflow, steps, impacts, hash, filePath: relPath }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex")
}

/**
 * ID khai ở heading hoặc ô đầu bảng = declaration.
 * Nhắc giữa câu = reference.
 */
function isDeclaration(line, id) {
  const t = line.trim()
  if (/^#{1,6}\s/.test(t) && t.includes(id)) return true
  if (t.startsWith("|")) {
    const first = t.slice(1).split("|")[0].trim().replace(/\*\*/g, "")
    return first === id
  }
  return false
}

function guessTypeFromId(id) {
  const m = id.match(/^(?:[A-Z][A-Z0-9]{1,5}-)?(UC|FR|BR|AC|NFR|TC|CMP|DEPLOY|TEST|ADR|DOC)-/)
  return m ? KIND_MAP[m[1]] || "doc" : "doc"
}

function guessModuleFromId(id) {
  const m = id.match(/^([A-Z][A-Z0-9]{1,5})-(UC|FR|BR|AC|NFR|TC|CMP|DEPLOY|TEST)-/)
  return m ? m[1] : null
}

export { sha256, isDeclaration, guessTypeFromId, guessModuleFromId, ID_RE }
