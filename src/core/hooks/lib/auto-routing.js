/**
 * Minipower — auto-routing @ beforeSubmitPrompt.
 * SSOT. Port từ minipower-auto-routing.py (bản trưởng thành nhất) + auto-routing.ts.
 *
 * Map DOC → phase, chèn Phase:/@skill khi rõ 1 phase, block khi xung đột hoặc
 * nhiều phase. Trả quyết định thuần; caller mỗi nền tảng tự ghép prompt.
 *
 * @typedef {{action:"allow"}
 *          |{action:"block", message:string}
 *          |{action:"enrich", prefix:string, context:string, phase:string}} RouteResult
 *
 * Khác biệt API có chủ đích so với .py (xem ADR §7b):
 *   - Trả `prefix` (các dòng cần chèn), KHÔNG ghép sẵn — mỗi nền tảng ghép khác nhau.
 *   - `opts.root` thay cho đọc thẳng process.env → test không phụ thuộc global state.
 *     Ưu tiên: opts.root → process.env.MINIPOWER_ROOT → thư mục core
 *     (lib → hooks → core), kể cả khi chạy qua symlink.
 *   - `opts.projectRoot` = gốc dự án đích (mặc định như profile-guard: MP_PROJECT_ROOT → cwd) —
 *     file đính kèm tuyệt đối đưa về tương đối gốc này rồi mới so với `doc_paths`.
 */

import { dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { shouldBypass } from "./bypass.js"
import { matchSkillIntents, hasChainWords } from "./intent-match.js"
import { projectRoot } from "./profile-guard.js"
import { projectRelative, promptPaths } from "./project-paths.js"

const PACK_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))))
const DISPATCH = "/minipower-router"
// [R3] Map DOC→phase và nhãn phase sinh từ rules.json (SSOT) — không hardcode.
// [N2] state/role gợi ý theo phase (project-state awareness).
// Cây docgraph (ADR-047 đợt 3): file không mang chữ DOC-NN → đường dẫn → DOC qua `doc_paths`.
import { PHASE_BY_DOC, PHASE_LABEL, docForPath, stateForPhase, roleForPhase } from "./rules.js"

// [FIX-8] Không phân biệt hoa thường; separator `-` hoặc khoảng trắng;
//         số 1–2 chữ số (DOC 4 → 04). Tránh khớp tiếp chữ số (doc 100).
const DOC_IN_PROMPT = /\bDOC[\s-](\d{1,2})-[\w-]+\.md\b/gi
const DOC_BARE_IN_PROMPT = /\bDOC[\s-](\d{1,2})(?![\d\w-])/gi
const DOC_IN_NAME = /DOC[\s-](\d{1,2})/i
const EXPLICIT_PHASE =
  /Phase:\s*(discovery|requirements|architecture|planning|delivery|change-control)/i

function resolveRoot(opts) {
  const root = (opts && opts.root) || process.env.MINIPOWER_ROOT || PACK_ROOT
  return root.replace(/[/\\]+$/, "")
}

// SOP lá nghề dưới src/skills/ (ADR-047). root mặc định = core chứa hooks; strip core → src/.
// delivery tách theo DOC (ADR-039 QĐ-6): 16 → qa, 17 → ops.
const LEAF = {
  discovery: "skills/minipower-discovery-survey/SKILL.md",
  requirements: "skills/minipower-analyze-srs/SKILL.md",
  architecture: "skills/minipower-architecture-sad/SKILL.md",
  planning: "skills/minipower-plan-project/SKILL.md",
  "change-control": "skills/minipower-analyze-cr/SKILL.md",
}
const DELIVERY_BY_DOC = {
  "16": "skills/minipower-test-strategy/SKILL.md",
  "17": "skills/minipower-ops-deploy/SKILL.md",
}
// DOC-11 (Data Model) tách thành skill riêng — tương tự delivery tách DOC-16/17.
const ARCHITECTURE_BY_DOC = {
  "11": "skills/minipower-architecture-db/SKILL.md",
}

/** @typedef {{label:string, doc:string}} DocRef nhãn hiển thị (path / `DOC-NN`) + số DOC đã nhận */

/** @param {string} phase @param {DocRef[]} refs */
function leafRels(phase, refs) {
  const byDoc = phase === "delivery" ? DELIVERY_BY_DOC
    : phase === "architecture" ? ARCHITECTURE_BY_DOC
    : null
  if (byDoc) {
    const rels = []
    let hasUnmapped = false
    for (const { doc } of refs || []) {
      const rel = byDoc[doc]
      if (rel) { if (!rels.includes(rel)) rels.push(rel) }
      else hasUnmapped = true
    }
    // DOC khớp bảng tách → skill tách; DOC không khớp → thêm lá chung của phase.
    if (hasUnmapped && LEAF[phase] && !rels.includes(LEAF[phase])) rels.push(LEAF[phase])
    if (rels.length) return rels
  }
  return LEAF[phase] ? [LEAF[phase]] : []
}

function skillPaths(phase, root, refs) {
  const rels = leafRels(phase, refs)
  if (rels.length) {
    // nhắc tên cũ có chủ đích: MINIPOWER_ROOT của bản cài cũ còn trỏ router/ hoặc sdlc/ — vẫn về src/
    const src = root.replace(/[/\\](core|router|sdlc)$/, "")
    if (src !== root) return rels.map((rel) => `${src}/${rel}`)
  }
  return [`${root}/skills/${phase}/SKILL.md`]
}

function basename(path) {
  const norm = path.replace(/\\/g, "/")
  const i = norm.lastIndexOf("/")
  return i >= 0 ? norm.slice(i + 1) : norm
}

/** "4" / "04" / "19" → "04" / "19"; số không có trong map (rules.json) → null. */
function normalizeDocNum(raw) {
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 1) return null
  const key = String(n).padStart(2, "0")
  return key in PHASE_BY_DOC ? key : null
}

function addDocRef(byPhase, seen, docNumRaw, label) {
  const docNum = normalizeDocNum(docNumRaw)
  if (!docNum || !label.trim() || seen.has(docNum)) return
  const phase = PHASE_BY_DOC[docNum]
  if (!phase) return
  seen.add(docNum)
  ;(byPhase[phase] ||= []).push({ label, doc: docNum })
}

/**
 * Tên file mang `DOC-NN` (template, file cũ) → số đó; còn lại đường dẫn tương đối gốc dự án → `doc_paths`.
 * URL và file nằm ngoài dự án không bao giờ khớp `doc_paths` (neo đầu `docs/` · `design/`).
 */
function addEntry(byPhase, seen, path, projRoot) {
  if (!path || !path.trim()) return
  const match = basename(path).match(DOC_IN_NAME)
  if (match) addDocRef(byPhase, seen, match[1], path)
  else {
    const doc = docForPath(projectRelative(path, projRoot))
    if (doc) addDocRef(byPhase, seen, doc, path)
  }
}

function collectByPhase(prompt, filePaths, projRoot) {
  const byPhase = {}
  const seen = new Set()

  for (const path of filePaths) addEntry(byPhase, seen, path || "", projRoot)

  for (const match of prompt.matchAll(DOC_IN_PROMPT)) addEntry(byPhase, seen, match[0], projRoot)
  for (const path of promptPaths(prompt)) addEntry(byPhase, seen, path, projRoot)
  for (const match of prompt.matchAll(DOC_BARE_IN_PROMPT)) {
    const num = normalizeDocNum(match[1])
    if (num) addDocRef(byPhase, seen, num, `DOC-${num}`)
  }

  return byPhase
}

function parseExplicitPhase(prompt) {
  const match = prompt.match(EXPLICIT_PHASE)
  return match ? match[1].toLowerCase() : undefined
}

function buildRoutePrefix(prompt, phase, skills, docLabels) {
  const lines = []
  if (!prompt.includes(DISPATCH)) lines.push(DISPATCH)
  if (!new RegExp(`Phase:\\s*${phase}\\b`, "i").test(prompt)) lines.push(`Phase: ${phase}`)
  for (const skill of skills) {
    if (!prompt.includes(skill)) lines.push(`@${skill}`)
  }
  for (const doc of docLabels) {
    // chỉ nhãn là đường dẫn file (attachment / path trong prompt) — `DOC-06` trần thì không
    if (!doc || !/[/\\]/.test(doc)) continue
    const docNorm = doc.replace(/\\/g, "/")
    if (!prompt.includes(docNorm)) lines.push(`@${docNorm}`)
  }
  return lines.join("\n")
}

function handleSinglePhase(byPhase, explicit, prompt, root) {
  const detected = Object.keys(byPhase)[0]
  const files = byPhase[detected].map((r) => r.label).join(", ")
  const label = PHASE_LABEL[detected] || detected

  if (explicit && explicit !== detected) {
    return {
      action: "block",
      message: [
        `Phase conflict: prompt ghi Phase: ${explicit} nhưng file DOC thuộc ${label}.`,
        "",
        `File: ${files}`,
        "",
        "Sửa prompt thành:",
        `Phase: ${detected}`,
        DISPATCH,
        "@<file DOC>",
        "",
        `Hoặc bỏ dòng Phase: và chỉ tag file thuộc phase ${explicit}.`,
      ].join("\n"),
    }
  }

  if (!explicit) {
    const skills = skillPaths(detected, root, byPhase[detected])
    const prefix = buildRoutePrefix(prompt, detected, skills, byPhase[detected].map((r) => r.label))
    const role = roleForPhase(detected)
    const context = [
      "Minipower auto-route (DOC -> phase).",
      `Phase: ${detected} Skill: ${skills.map((s) => `@${s}`).join(" ")}`,
      // [N2] Giai đoạn dự án + vai trò chính (lăng kính hỗ trợ, không phải agent tự chạy).
      `State: ${stateForPhase(detected)}${role ? ` Role: ${role}` : ""}`,
      "Follow minipower-token-guard: one slice, read skill con for this phase only.",
    ].join(" ")
    return { action: "enrich", prefix, context, phase: detected }
  }

  return { action: "allow" }
}

function handleMultiPhase(byPhase, explicit, root) {
  const lines = ["Conflict phase — các file DOC bạn tag thuộc nhiều phase khác nhau.", ""]
  const sorted = Object.keys(byPhase).sort()

  for (const phase of sorted) {
    lines.push(`• ${PHASE_LABEL[phase] || phase}:`)
    for (const { label } of byPhase[phase]) lines.push(`  - ${label}`)
    lines.push("")
  }

  lines.push("Gợi ý — tách thành từng prompt (mỗi prompt 1 phase):", "")

  sorted.forEach((phase, idx) => {
    const sample = byPhase[phase][0].label
    lines.push(
      `${idx + 1}) Phase: ${phase}`,
      `   ${DISPATCH}`,
      `   @${sample}`,
      ...skillPaths(phase, root, byPhase[phase]).map((s) => `   @${s}`),
      "   <mô tả task cho phase này>",
      "",
    )
  })

  if (explicit) {
    lines.push(
      `Lưu ý: prompt hiện có Phase: ${explicit} — chỉ giữ file thuộc phase đó, bỏ tag file phase khác.`,
    )
  }

  return { action: "block", message: lines.join("\n") }
}

/**
 * Intent fallback — khi byPhase rỗng (prompt không nhắc DOC/file path).
 * matchSkillIntents bắt keyword từ INTENT_RULES (hooks/lib/intent-match.js).
 * ≥ 2 intents hoặc từ nối chuỗi → tín hiệu PHỨC.
 */
function handleIntentFallback(prompt) {
  const intents = matchSkillIntents(prompt)
  if (intents.length === 0) return { action: "allow" }

  const complex = intents.length >= 2 || hasChainWords(prompt)
  const prefix = prompt.includes(DISPATCH) ? "" : DISPATCH
  const context = complex
    ? [
        `Minipower auto-route (intent, PHỨC — ${intents.length} skill match).`,
        `Skills: ${intents.join(", ")}.`,
        "Bắt buộc lập kế hoạch (minipower-router-plan) và chờ người duyệt trước khi thực thi.",
      ].join(" ")
    : [
        "Minipower auto-route (intent).",
        `Skill gợi ý: ${intents.join(", ")}.`,
        "Follow minipower-router: thông báo skill rồi mới đọc SOP.",
      ].join(" ")

  return { action: "enrich", prefix, context, phase: "intent" }
}

/**
 * @param {string|null|undefined} prompt
 * @param {string[]|null|undefined} filePaths
 * @param {{root?:string, projectRoot?:string}} [opts]
 * @returns {RouteResult}
 */
export function checkAutoRouting(prompt, filePaths, opts) {
  const p = prompt || ""
  const files = filePaths || []
  if (!p.trim() && files.length === 0) return { action: "allow" }
  if (shouldBypass(p)) return { action: "allow" }

  const byPhase = collectByPhase(p, files, projectRoot(opts && opts.projectRoot))
  const phases = Object.keys(byPhase)

  // DOC/file path signals take priority
  if (phases.length > 0) {
    const root = resolveRoot(opts)
    const explicit = parseExplicitPhase(p)
    if (phases.length === 1) return handleSinglePhase(byPhase, explicit, p, root)
    return handleMultiPhase(byPhase, explicit, root)
  }

  // No DOC signals → check keyword intents
  return handleIntentFallback(p)
}
