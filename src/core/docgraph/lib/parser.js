/**
 * Docgraph — Parser.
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
 * Bỏ qua placeholder {MOD}-FR-001. Test case một tên: `{MOD}-TC-NNN` (khuôn DOC-16).
 * `BRQ` thêm ở #61: yêu cầu nghiệp vụ PHẠM VI MỘT MODULE (`{MOD}-BRQ-NNN`, khai ở
 * `{module}/brq.md`) — khác `BRQ-NNN` trần của `STANDALONE_RE` (phạm vi xuyên module).
 * Không ràng buộc thứ tự với `BR` trong nhóm: hết tên loại regex luôn đòi `-(\d{2,4})`, nên
 * `ORD-BRQ-001` thử nhánh `BR` gặp chữ `Q` thay vì `-` là backtrack sang `BRQ` (đã chạy thử xác nhận).
 *
 * Biên viết bằng lookaround thay `\b`: `_` là ký tự word nên `\b` chặn luôn ID in nghiêng
 * `_ORD-BR-033_` — `isDeclaration` không bao giờ nhìn thấy nó (#42).
 */
const ID_RE = /(?<![A-Za-z0-9{])([A-Z][A-Z0-9]{1,5})-(UC|FR|BR|BRQ|AC|NFR|TC|CMP|DEPLOY)-(\d{2,4})(?![0-9A-Za-z])/g

/**
 * Standalone IDs — không mang mã module, quét cả thân bài: ADR-NNN, DOC-NN,
 * BRQ-NNN (yêu cầu nghiệp vụ XUYÊN MODULE, BRD mục 7 / 07a), BPM-NNN (luồng nghiệp vụ, BRD mục 5a / 6a).
 * BPM cố ý **không** vào `ID_RE`: luôn cấp dự án, không có phạm vi module. `BRQ` có CẢ HAI dạng
 * từ #61 — trần ở đây cho phạm vi xuyên module, có mã module (`ID_RE`) cho phạm vi một module; mã
 * module GIẢ kiểu `PRJ-BRQ-001` vẫn bị cấm (#44) vì đó không phải mã module thật.
 */
const STANDALONE_RE = /(?<![A-Za-z0-9{])(?:(ADR)-(\d{3})|(DOC)-(\d{2})|(BRQ|BPM)-(\d{2,4}))(?![0-9A-Za-z])/g

/**
 * ID không mang mã module, chỉ khai ở frontmatter file của chính nó (không quét thân bài):
 *   LNK-NNN            — link khách, `assets/links/LNK-NNN-slug.md`
 *   MTG-YYYY-MM-DD-NN  — biên bản họp, `assets/meeting-note/`
 */
const LNK_ID_RE = /^LNK-\d{3,4}$/
const MTG_ID_RE = /^MTG-\d{4}-\d{2}-\d{2}-\d{2}$/

const KIND_MAP = {
  UC: "uc", FR: "fr", BR: "br", AC: "ac", NFR: "nfr",
  TC: "tc", CMP: "cmp", DEPLOY: "deploy",
  ADR: "adr", DOC: "doc", BRQ: "brq", BPM: "bpm",
}

/** File đầu mục của một tài liệu dùng chung (`docs/_shared/<tài liệu>/_index.md`, `kind: doc-index`). */
export const DOC_INDEX_FILE = "_index.md"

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
 *   key:                    ← mảng object lồng trong một mục (workflow steps[].approvals[])
 *     - id: 05-review
 *       approvals:
 *         - approved_by: ou_AAA
 *           approved_at: 2026-11-29T10:30:00+07:00
 *
 * @param {string} yaml
 * @param {{ strict?: boolean }} [opts] strict — dòng không đọc được, thụt lề lệch, khoá trùng,
 *   ngoặc / nháy không đóng, chuỗi nhiều dòng (`|` `>`), `{ }` → ném lỗi kèm số dòng thay vì bỏ qua.
 *   Dùng cho `workflow.yaml` (máy ghi, `workflow:check` phải FAIL rõ). Frontmatter giữ chế độ thường.
 * @returns {Record<string,any>}
 */
export function parseSimpleYaml(yaml, opts = {}) {
  const strict = opts.strict === true
  const result = {}
  const lines = yaml.replace(/^\uFEFF/, "").split(/\r?\n/) // BOM UTF-8 (Notepad) không phải nội dung YAML

  let topKey = null       // current top-level key
  let subKey = null       // current sub-key (nested object)
  let inArrayOfObjects = false
  let currentArrayObj = null
  let itemIndent = -1     // thụt lề dấu `-` của mục mảng object cấp 1
  let nested = null       // { key, indent, obj } — mục của mảng object lồng trong currentArrayObj[key]
  let topHasValue = false // khoá cấp 1 đã có giá trị cùng dòng (strict: không nhận dòng con)
  let subIndent = -1      // thụt lề khoá con của map cấp 1 (strict: chỉ hai cấp)
  let sawContent = false

  const fail = (n, msg) => { throw new Error(`YAML không đọc được ở dòng ${n}: ${msg}`) }
  const value = (val, n) => {
    if (strict) checkStrictScalar(val, n, fail)
    else checkOpenQuote(val, n, fail)
    return parseInlineValue(val, strict)
  }
  /** Mục danh sách không khoá (`- giá trị`): chế độ thường giữ nguyên kiểu chuỗi, chỉ bỏ nháy. */
  const scalar = (val, n) => {
    if (strict) return value(val, n)
    checkOpenQuote(val, n, fail)
    return unquote(val)
  }
  const setOnce = (obj, key, val, n) => {
    if (strict && Object.prototype.hasOwnProperty.call(obj, key)) fail(n, `khoá \`${key}\` khai hai lần`)
    obj[key] = val
  }

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li]
    const n = li + 1
    if (!line.trim() || line.trim().startsWith("#")) continue

    const indent = line.search(/\S/)
    const trimmed = line.trim()

    if (strict) {
      if (line.slice(0, indent).includes("\t")) fail(n, "thụt lề bằng tab — dùng dấu cách")
      if (trimmed === "---" && !sawContent) { sawContent = true; continue }
      if (trimmed === "-") fail(n, "mục danh sách rỗng (`-` đứng một mình) chưa hỗ trợ")
      if (topHasValue && (indent > 0 || trimmed.startsWith("- "))) {
        fail(n, `khoá \`${topKey}\` đã có giá trị trên cùng dòng, không nhận dòng con`)
      }
    }
    sawContent = true

    // ── Array item ──
    if (trimmed.startsWith("- ")) {
      // Comment cuối dòng cắt SAU khi tách khoá/giá trị — cắt trước làm mất nửa câu của
      // `- text: "nhắc issue #45 giữa câu"` (#47).
      const afterDash = trimmed.slice(2).trim()
      const plain = stripYamlComment(afterDash)
      const kvMatch = afterDash.match(strict ? KV_ITEM_STRICT : KV_ITEM)
      if (strict && !topKey) fail(n, "mục danh sách không thuộc khoá nào")

      if (kvMatch && topKey) {
        const itemVal = value(stripYamlComment((kvMatch[2] ?? "").trim()), n)
        if (inArrayOfObjects && currentArrayObj && indent > itemIndent && subKey) {
          // `- k: v` sâu hơn mục cấp 1, dưới khoá rỗng của mục → mục của mảng object lồng
          // (steps[].approvals[]). Đang trong mảng lồng thì subKey chính là khoá của nó.
          if (strict && nested && indent !== nested.indent) fail(n, "thụt lề mục danh sách lồng lệch nhau")
          const key = subKey
          if (!Array.isArray(currentArrayObj[key])) {
            if (strict && currentArrayObj[key] != null) fail(n, `khoá \`${key}\` vừa có giá trị vừa có danh sách`)
            currentArrayObj[key] = []
          } else if (strict && currentArrayObj[key].some((x) => x === null || typeof x !== "object")) {
            fail(n, `danh sách \`${key}\` trộn object với giá trị đơn`)
          }
          const obj = { [kvMatch[1]]: itemVal }
          currentArrayObj[key].push(obj)
          nested = { key, indent, obj }
          subKey = key
          continue
        }
        if (strict) {
          if (inArrayOfObjects && indent !== itemIndent) fail(n, "thụt lề mục danh sách lệch nhau")
          if (!inArrayOfObjects && result[topKey] !== undefined) {
            fail(n, `khoá \`${topKey}\` vừa có giá trị vừa có danh sách object`)
          }
        }
        // `- name: value` → array of objects
        inArrayOfObjects = true
        if (itemIndent < 0) itemIndent = indent
        nested = null
        // Save previous object
        if (currentArrayObj) {
          if (!Array.isArray(result[topKey])) result[topKey] = []
          result[topKey].push(currentArrayObj)
        }
        currentArrayObj = {}
        currentArrayObj[kvMatch[1]] = itemVal
        subKey = null
      } else if (subKey && topKey) {
        // `- value` under subkey
        if (strict && nested && nested.key === subKey) fail(n, `danh sách \`${subKey}\` trộn object với giá trị đơn`)
        const item = scalar(plain, n)
        if (inArrayOfObjects && currentArrayObj) {
          if (!Array.isArray(currentArrayObj[subKey])) {
            if (strict && currentArrayObj[subKey] != null) fail(n, `khoá \`${subKey}\` vừa có giá trị vừa có danh sách`)
            currentArrayObj[subKey] = []
          }
          currentArrayObj[subKey].push(item)
        } else {
          if (!result[topKey]) result[topKey] = {}
          if (!Array.isArray(result[topKey][subKey])) result[topKey][subKey] = []
          result[topKey][subKey].push(item)
        }
      } else if (topKey) {
        // `- value` directly under topKey (simple array)
        if (strict && (inArrayOfObjects || (result[topKey] !== undefined && !Array.isArray(result[topKey])))) {
          fail(n, `danh sách \`${topKey}\` trộn object với giá trị đơn`)
        }
        if (!Array.isArray(result[topKey])) result[topKey] = []
        result[topKey].push(scalar(plain, n))
      }
      continue
    }

    // ── Key: value ──
    const m = line.match(strict ? KV_LINE_STRICT : KV_LINE)
    if (!m) {
      if (strict) fail(n, "không phải `khoá: giá trị` hay `- mục`")
      continue
    }

    const [, sp, key, rawVal] = m
    const val = stripYamlComment((rawVal ?? "").trim())

    if (sp.length === 0) {
      // Flush previous array-of-objects
      if (inArrayOfObjects && currentArrayObj && topKey) {
        if (!Array.isArray(result[topKey])) result[topKey] = []
        result[topKey].push(currentArrayObj)
      }
      if (strict && Object.prototype.hasOwnProperty.call(result, key)) fail(n, `khoá \`${key}\` khai hai lần`)
      // Top-level key
      topKey = key
      subKey = null
      inArrayOfObjects = false
      currentArrayObj = null
      itemIndent = -1
      nested = null
      subIndent = -1
      topHasValue = Boolean(val)
      if (val) {
        result[key] = value(val, n)
      }
    } else if (inArrayOfObjects && currentArrayObj) {
      if (strict && indent <= itemIndent) fail(n, `khoá \`${key}\` lệch thụt lề so với mục danh sách`)
      if (nested && indent > nested.indent) {
        // Property of nested object: `      approved_at: …`
        if (strict && !val) fail(n, `khoá \`${key}\` lồng quá sâu — mục trong \`${nested.key}\` chỉ nhận giá trị đơn`)
        setOnce(nested.obj, key, val ? value(val, n) : null, n)
        continue
      }
      nested = null
      // Property of current array object: `  status: approved`
      setOnce(currentArrayObj, key, val ? value(val, n) : null, n)
      if (!val) subKey = key
      else if (strict) subKey = null
    } else if (topKey && sp.length > 0) {
      // Nested key under topKey
      if (strict) {
        if (result[topKey] !== undefined && (typeof result[topKey] !== "object" || Array.isArray(result[topKey]))) {
          fail(n, `khoá \`${topKey}\` đã có giá trị, không lồng thêm được`)
        }
        if (subIndent < 0) subIndent = indent
        else if (indent !== subIndent) fail(n, `khoá \`${key}\` lồng quá hai cấp hoặc lệch thụt lề`)
        if (result[topKey] && Object.prototype.hasOwnProperty.call(result[topKey], key)) fail(n, `khoá \`${key}\` khai hai lần`)
      }
      if (typeof result[topKey] !== "object" || Array.isArray(result[topKey])) {
        result[topKey] = {}
      }
      subKey = key
      if (val) {
        result[topKey][key] = value(val, n)
        subKey = null
      }
    } else if (strict) {
      fail(n, `khoá \`${key}\` thụt lề mà không có khoá cha`)
    }
  }

  // Flush last array-of-objects
  if (inArrayOfObjects && currentArrayObj && topKey) {
    if (!Array.isArray(result[topKey])) result[topKey] = []
    result[topKey].push(currentArrayObj)
  }

  return result
}

/** `khoá: giá trị`. Chế độ thường giữ như cũ (`a:b` vẫn là khoá); strict theo YAML: sau `:` phải là khoảng trắng hoặc hết dòng. */
const KV_LINE = /^(\s*)([A-Za-z_][\w-]*):\s*(.*)$/
const KV_LINE_STRICT = /^(\s*)([A-Za-z_][\w-]*):(?:\s+(.*))?$/
const KV_ITEM = /^([A-Za-z_][\w-]*):\s*(.*)$/
const KV_ITEM_STRICT = /^([A-Za-z_][\w-]*):(?:\s+(.*))?$/

/**
 * Mở nháy mà không đóng — lỗi ở CẢ HAI chế độ (#47 quyết định C3): chế độ thường trước đây
 * trả giá trị cắt cụt im lặng (`{"text":"\"Nhắc issue"}`) rồi ghi thẳng vào index.
 * Chế độ thường chỉ kiểm nháy, không kiểm `|` `>` `{ }` `[ ]` — frontmatter vẫn bỏ qua
 * dòng không đọc được như cũ.
 */
function checkOpenQuote(val, n, fail) {
  if (!val) return
  for (const q of ['"', "'"]) {
    if (val.startsWith(q) && (val.length < 2 || !val.endsWith(q))) fail(n, `thiếu dấu ${q} đóng`)
  }
}

/** Strict: giá trị một dòng phải đóng nháy / ngoặc; chuỗi nhiều dòng và `{ }` chưa hỗ trợ. */
function checkStrictScalar(val, n, fail) {
  if (!val) return
  if (/^[|>][+-]?\d*$/.test(val)) fail(n, "chuỗi nhiều dòng (`|` `>`) chưa hỗ trợ — viết một dòng trong ngoặc kép")
  if (val.startsWith("{")) fail(n, "khối `{ }` chưa hỗ trợ — viết dạng nhiều dòng `khoá: giá trị`")
  checkOpenQuote(val, n, fail)
  if (val.startsWith("[")) {
    if (!val.endsWith("]")) fail(n, "thiếu dấu `]` đóng")
    for (const item of splitInlineArray(val.slice(1, -1))) {
      if (item.startsWith("[")) fail(n, "danh sách lồng trong `[ ]` chưa hỗ trợ")
      checkStrictScalar(item, n, fail)
    }
  }
}

/** Tách `a, "b, c", d` theo dấu phẩy ngoài nháy. */
function splitInlineArray(body) {
  const out = []
  let cur = ""
  let quote = null
  for (const ch of body) {
    if (quote) {
      if (ch === quote) quote = null
      cur += ch
    } else if (ch === '"' || ch === "'") {
      quote = ch
      cur += ch
    } else if (ch === ",") {
      out.push(cur.trim())
      cur = ""
    } else {
      cur += ch
    }
  }
  out.push(cur.trim())
  return out.filter(Boolean)
}

/**
 * Bỏ comment cuối dòng kiểu YAML: `#` đứng sau khoảng trắng (hoặc đầu giá trị).
 * `url#frag` giữ nguyên; `"a # b"` trong ngoặc giữ nguyên.
 * Cần vì khuôn TPL-link / TPL-meeting-note / TPL-doc-index ghi chú ngay sau giá trị.
 */
function stripYamlComment(val) {
  if (val.startsWith("#")) return ""
  const q = val[0]
  if (q === '"' || q === "'") {
    const m = val.match(q === '"' ? /^(".*")\s+#.*$/ : /^('.*')\s+#.*$/)
    return m ? m[1] : val
  }
  return val.replace(/\s+#.*$/, "")
}

/**
 * Mục danh sách chế độ thường: `- "X"` / `['X']` là chuỗi X — khuôn `docs/_template/feature/` ghi
 * ID trong nháy (`- "{MOD}-AC-NNN"`); giữ nháy thì cạnh trỏ `"X"`, không nối được artifact X.
 * Không đổi kiểu (số / boolean) — chế độ thường giữ mục danh sách là chuỗi như cũ.
 */
function unquote(val) {
  const q = val[0]
  return val.length >= 2 && (q === '"' || q === "'") && val.endsWith(q) ? val.slice(1, -1) : val
}

function parseInlineValue(val, strict = false) {
  // `key:` rỗng trong mảng object (vd `writer:` chưa gán)
  if (val == null) return null
  // Inline array: [a, b, c] — strict tách ngoài nháy và đọc từng phần tử như giá trị đơn
  if (val.startsWith("[") && val.endsWith("]")) {
    if (strict) return splitInlineArray(val.slice(1, -1)).map((s) => parseInlineValue(s, true))
    return val.slice(1, -1).split(",").map(s => unquote(s.trim())).filter(Boolean)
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
 * @param {{ frontmatterOnly?: boolean }} [opts] - frontmatterOnly: bỏ quét regex thân bài
 *   (file `assets/`: biên bản họp / sổ link · file bước `workflows/`: nhắc ID artifact khác,
 *   không được khai lại chúng)
 * @returns {{ artifacts: object[], links: object[], references: string[], declarations: object[], hash: string, filePath: string, frontmatter: Record<string,any>|null }}
 *   declarations — MỌI chỗ khai ID `{id, file_path, line, via}` (via: frontmatter | h1..h6 | table),
 *   kể cả chỗ khai lại ID đã khai: `docgraph:check` đếm từ đây để bắt khai trùng.
 */
export function parseMarkdown(filePath, relPath, opts = {}) {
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
  /** @type {{id:string, file_path:string, line:number, via:string}[]} */
  const declarations = []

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
    declarations.push({ id: a.id, file_path: relPath, line: 1, via: "frontmatter" })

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

  if (opts.frontmatterOnly) return { artifacts, links, references, declarations, hash, filePath: relPath, frontmatter }

  // ── Regex scan on body (fallback or supplement) ──
  const declaredIds = new Set(artifacts.map(a => a.id))
  const idsInFile = new Set()
  // File khai `id` ở frontmatter là file của artifact đó: heading / ô đầu bảng trong thân chỉ khai
  // thêm ID CÙNG LOẠI (vd `tc.md` nhiều TC). ID loại khác ở đó là nhắc — bảng ADR trong `sad.md`,
  // heading nhóm theo FR trong `ac.md` không khai lại ADR / FR.
  const fileType = frontmatter?.id ? artifacts[0].type : null
  const linkKeys = new Set(links.map(linkKey))

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const via = i >= bodyStart ? declarationVia(line) : null // dòng YAML frontmatter không khai
    const idMatches = []
    for (const re of [ID_RE, STANDALONE_RE]) {
      re.lastIndex = 0
      let m
      while ((m = re.exec(line))) idMatches.push({ id: m[0], start: m.index, end: m.index + m[0].length })
    }
    // Bỏ match bị một match KHÁC (dài hơn) chứa trọn — `ORD-BRQ-001` (ID_RE) chứa `BRQ-001`
    // (STANDALONE_RE, #61): lookbehind của STANDALONE_RE không chặn `-` đứng trước nên vẫn khớp
    // phần đuôi của ID có mã module. Không giữ hai ID trùng chỗ cho cùng một token trong văn bản.
    const idsOnLine = idMatches
      .filter((a) => !idMatches.some((b) => b !== a && b.start <= a.start && b.end >= a.end))
      .map((m) => m.id)

    let rowHead = null
    for (const id of idsOnLine) {
      idsInFile.add(id)
      const declares = via !== null && isDeclaration(line, id) && (!fileType || guessTypeFromId(id) === fileType)

      if (declares) {
        if (!declarations.some(d => d.id === id && d.line === i + 1)) {
          declarations.push({ id, file_path: relPath, line: i + 1, via })
        }
        if (via === "table") rowHead = id
        if (!declaredIds.has(id)) {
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
        }
      } else if (!declaredIds.has(id)) {
        references.push(id)
      }
    }

    // Dòng bảng khai TC (ô đầu) nhắc AC cùng dòng → cạnh `tests` TC → AC (cột `AC` catalog DOC-16).
    // 0.9: suy từ bố cục dòng, không phải `traces` khai tay.
    if (rowHead && guessTypeFromId(rowHead) === "tc") {
      for (const target of idsOnLine) {
        if (guessTypeFromId(target) !== "ac") continue
        const l = {
          from_id: rowHead, to_id: target, rel: "tests",
          provenance: "row", confidence: 0.9, file_path: relPath, line: i + 1,
        }
        if (linkKeys.has(linkKey(l))) continue
        linkKeys.add(linkKey(l))
        links.push(l)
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
          from_id: tc, to_id: ac, rel: "tests", // TC → AC, cùng chiều `tc.md` (bảng «Chiều trace» convention.md)
          provenance: "cofile", confidence: 0.8, file_path: relPath, line: null,
        })
      }
    }
  }

  return { artifacts, links, references, declarations, hash, filePath: relPath, frontmatter }
}

function linkKey(l) {
  return `${l.from_id}\u0000${l.to_id}\u0000${l.rel}`
}

/** Kiểu chỗ khai của một dòng thân bài: `h1`..`h6` · `table` · null (không khai được). */
function declarationVia(line) {
  const t = line.trim()
  const h = /^(#{1,6})\s/.exec(t)
  if (h) return `h${h[1].length}`
  if (t.startsWith("|")) return "table"
  return null
}

// ── Doc-index parser (_index.md) ─────────────────────────────────────────────

/**
 * Parse đầu mục một tài liệu dùng chung: `docs/_shared/<tài liệu>/_index.md`.
 * Tài liệu = thư mục chứa `_index.md`. Không phải artifact — không sinh ID, không sinh link.
 * @param {string} filePath - absolute path
 * @param {string} relPath  - relative to project root
 * @returns {{ index: object, sections: object[], hash: string, filePath: string }|null}
 *   null khi file không có frontmatter `kind: doc-index`.
 */
export function parseDocIndex(filePath, relPath) {
  const text = readFileSync(filePath, "utf8")
  const { frontmatter } = extractFrontmatter(text)
  if (!frontmatter || frontmatter.kind !== "doc-index") return null

  const doc = relPath.split("/").slice(0, -1).join("/")
  const list = Array.isArray(frontmatter.sections) ? frontmatter.sections : []
  const sections = list.map((s, i) => {
    if (!s || typeof s !== "object" || !s.file) {
      throw new Error(`${relPath}: sections[${i}] thiếu 'file'`)
    }
    return {
      doc,
      seq: i + 1,
      file: String(s.file),
      title: String(s.title ?? ""),
      writer: s.writer ?? null,
      due: s.due ?? null,
      status: s.status ?? null,
    }
  })

  return {
    index: {
      doc,
      title: String(frontmatter.title ?? ""),
      writer_default: frontmatter.writer_default ?? null,
      file_path: relPath,
    },
    sections,
    hash: sha256(text),
    filePath: relPath,
  }
}

// ── Workflow parser ──────────────────────────────────────────────────────────

/**
 * Parse `workflow.yaml` (khuôn `templates/TPL-workflow.yaml`). YAML đọc ở chế độ strict:
 * file hỏng → ném lỗi có số dòng, không index một nửa.
 *
 * `workflow` / `steps` là hàng DB cho `docgraph_workflow_*` (lưu tối thiểu): bước khoá theo
 * `id` (`NN-name`, ≡ tên file bước) — khuôn cũ chưa có `id` thì theo `name`; `approved_by` /
 * `approved_at` của bước lấy từ phần tử `approvals` đủ hai trường cuối cùng.
 * `data` là YAML gốc chưa gán mặc định — `workflow:check` kiểm `approvals`, `runs`,
 * `steps[].owner/gate` trên đây.
 *
 * @param {string} filePath - absolute path to workflow.yaml
 * @param {string} relPath  - relative to project root
 * @returns {{ workflow: object, steps: object[], impacts: object[], data: Record<string,any>, hash: string, filePath: string }}
 */
export function parseWorkflow(filePath, relPath) {
  const text = readFileSync(filePath, "utf8")
  const hash = sha256(text)
  const data = parseSimpleYaml(text, { strict: true })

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
    stop_reason: data.stop_reason ?? null,
    file_path: relPath,
  }

  const steps = []
  if (Array.isArray(data.steps)) {
    data.steps.forEach((s, i) => {
      if (!s || typeof s !== "object" || Array.isArray(s)) {
        throw new Error(`steps[${i}] phải là object (\`- id: …\`), gặp: ${JSON.stringify(s)}`)
      }
      const approval = lastFullApproval(s.approvals)
      steps.push({
        workflow_id: workflow.id,
        name: s.id ?? s.name ?? `step-${i + 1}`,
        seq: i + 1,
        status: s.status ?? "pending",
        approved_by: approval?.approved_by ?? s.approved_by ?? null,
        approved_at: approval?.approved_at ?? s.approved_at ?? null,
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

  return { workflow, steps, impacts, data, hash, filePath: relPath }
}

/** Phần tử `approvals` cuối cùng có đủ `approved_by` + `approved_at`; không có → null. */
function lastFullApproval(list) {
  if (!Array.isArray(list)) return null
  const full = list.filter((a) => a && typeof a === "object" && a.approved_by && a.approved_at)
  return full.length ? full[full.length - 1] : null
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex")
}

/**
 * ID khai ở heading hoặc ô đầu bảng = declaration.
 * Nhắc giữa câu = reference.
 *
 * Ô đầu bảng bỏ dấu nhấn mạnh markdown — `**ID**`, `` `ID` ``, `_ID_` vẫn là khai (#42).
 * **Không** bỏ link markdown: `[ID](../x.md)` ở ô đầu là bảng tham chiếu trỏ file khác,
 * tính là khai thì sinh `duplicate-id` giả.
 */
function isDeclaration(line, id) {
  const t = line.trim()
  if (/^#{1,6}\s/.test(t) && t.includes(id)) return true
  if (t.startsWith("|")) {
    const first = t.slice(1).split("|")[0].trim().replace(/[`*_]/g, "")
    return first === id
  }
  return false
}

/** `LNK-NNN` — ID link khách. */
function isLinkId(id) {
  return typeof id === "string" && LNK_ID_RE.test(id)
}

function guessTypeFromId(id) {
  if (isLinkId(id)) return "link"
  if (MTG_ID_RE.test(id)) return "meeting"
  const m = id.match(/^(?:[A-Z][A-Z0-9]{1,5}-)?(UC|FR|BRQ|BR|AC|NFR|TC|CMP|DEPLOY|ADR|DOC|BPM)-/)
  return m ? KIND_MAP[m[1]] || "doc" : "doc"
}

function guessModuleFromId(id) {
  const m = id.match(/^([A-Z][A-Z0-9]{1,5})-(UC|FR|BR|BRQ|AC|NFR|TC|CMP|DEPLOY)-/)
  return m ? m[1] : null
}

export { sha256, isDeclaration, guessTypeFromId, guessModuleFromId, isLinkId, ID_RE }
