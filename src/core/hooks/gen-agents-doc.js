#!/usr/bin/env node
/**
 * Minipower — sinh các bảng "rules-as-data" từ rules.json (R3 + N1/N2/N3/N4).
 *
 * Mỗi target = 1 file có cặp marker HTML comment; generator thay phần GIỮA marker,
 * mọi thứ ngoài marker do người viết tay. Nhờ đó "thêm DOC-19 / intent / role = sửa
 * rules.json" — chạy `npm run gen` là mọi doc tự cập nhật.
 *
 *   node gen-agents-doc.js          # ghi lại mọi target
 *   node gen-agents-doc.js --check  # CI: exit 1 nếu bất kỳ target lệch rules.json
 *
 * Target (đường dẫn tính từ gốc repo):
 *   src/skills/minipower-router-readiness/SKILL.md — bảng tiền đề theo intent (N1)
 *   src/core/roles/README.md        — chỉ mục vai trò (N3)
 *   contracts/doc-mode.md           — DOC × loại việc (tiền tố skill)
 *   src/core/hooks/hooks.json, cli/claude/settings.fragment.json,
 *   cli/cursor/hooks/hooks.fragment.json — wiring hook (SSOT: rules.json install_hooks)
 *   src/core/hooks/lib/facts.json + marker `<!--f:…-->` trong markdown — số liệu suy ra từ cây repo
 *
 * Không sinh bốn file agent đã bỏ (ADR-039 QĐ-2/QĐ-5). phase_meta vẫn trong rules.json — hook đọc.
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { fileURLToPath } from "node:url"
import {
  ROLES,
  PREREQ_BY_INTENT,
  docLabel,
  docScope,
  PHASE_BY_DOC,
} from "./lib/rules.js"
import {
  claudeSettingsFragment,
  cursorHooksFragment,
  pluginHooksJson,
  jsonFile,
} from "./lib/install-fragments.js"
import { scanFacts, markdownFiles, injectInto } from "./lib/facts.js"
import { CORE, ROOT, SKILLS_DIR } from "./lib/skill-catalog.js"
import { join, relative, sep } from "node:path"

const rel = (p) => fileURLToPath(new URL(p, import.meta.url))
/** Tên in ra = đường dẫn tính từ gốc repo, dấu `/` trên mọi OS. */
const shown = (file) => relative(ROOT, file).split(sep).join("/")

const marker = (id) =>
  `<!-- BEGIN generated: ${id} (nguồn: hooks/lib/rules.json — chạy \`npm run gen\`) -->`
const END = (id) => `<!-- END generated: ${id} -->`

function prereqTable() {
  const rows = [
    "| Intent | Tiền đề cần có | Kiểm ở đâu |",
    "|--------|----------------|------------|",
  ]
  for (const it of PREREQ_BY_INTENT) {
    const reqs = it.requires.map(docLabel).join(" · ")
    const scopes = new Set(it.requires.map(docScope))
    const where = scopes.has("module")
      ? scopes.has("project")
        ? "module + dự án"
        : "theo module"
      : "cấp dự án"
    rows.push(`| **${it.label}** | ${reqs} | ${where} |`)
  }
  return rows.join("\n")
}

function docModeTable() {
  const leavesByPhase = {
    discovery: "`minipower-discovery-*`",
    requirements: "`minipower-analyze-*`",
    architecture: "`minipower-architecture-*`",
    planning: "`minipower-plan-*`",
    "change-control": "`minipower-analyze-cr` + `minipower-plan-cr-track` + `minipower-doc-registry`",
  }
  const leavesByDoc = {
    "16": "`minipower-test-*`",
    "17": "`minipower-ops-*`",
  }
  const rows = [
    "| DOC | Phase (`rules.json`) | Loại việc (tiền tố skill) |",
    "|-----|----------------------|---------------------------|",
  ]
  for (const [num, phase] of Object.entries(PHASE_BY_DOC)) {
    rows.push(`| DOC-${num} | \`${phase}\` | ${leavesByDoc[num] || leavesByPhase[phase] || "—"} |`)
  }
  return rows.join("\n")
}


function rolesTable() {
  const rows = ["| Vai trò | Chức danh | Phase liên quan | File |", "|---------|-----------|-----------------|------|"]
  for (const r of ROLES) {
    rows.push(`| **${r.id}** | ${r.title} | ${r.phase} | [${r.file}](${r.file}) |`)
  }
  return rows.join("\n")
}

const TARGETS = [
  { file: join(SKILLS_DIR, "minipower-router-readiness", "SKILL.md"), id: "prereq-by-intent", build: prereqTable },
  { file: join(CORE, "roles", "README.md"), id: "roles-index", build: rolesTable },
  { file: rel("../../../contracts/doc-mode.md"), id: "doc-mode", build: docModeTable },
]

function escape(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function render(target) {
  const current = readFileSync(target.file, "utf8")
  const begin = marker(target.id)
  const end = END(target.id)
  const block = `${begin}\n\n${target.build()}\n\n${end}`
  const re = new RegExp(`${escape(begin)}[\\s\\S]*?${escape(end)}`)
  if (!re.test(current)) {
    throw new Error(`Không tìm thấy marker "${target.id}" trong ${target.file}. Thêm cặp:\n${begin}\n${end}`)
  }
  return { current, next: current.replace(re, block) }
}

const check = process.argv.includes("--check")
let drift = false

for (const target of TARGETS) {
  const { current, next } = render(target)
  const name = shown(target.file)
  if (check) {
    if (next !== current) {
      drift = true
      process.stderr.write(`${name} lệch rules.json. Chạy \`npm run gen\` rồi commit.\n`)
    }
  } else if (next !== current) {
    writeFileSync(target.file, next)
    process.stdout.write(`Đã cập nhật ${name} từ rules.json.\n`)
  } else {
    process.stdout.write(`${name} đã đồng bộ — không đổi.\n`)
  }
}

const PLUGIN_HOOKS = rel("hooks.json")

function writeJsonTarget(file, next, src = "rules.json install_hooks") {
  const name = shown(file)
  const current = existsSync(file) ? readFileSync(file, "utf8") : ""
  if (check) {
    if (next !== current) {
      drift = true
      process.stderr.write(`${name} lệch ${src}. Chạy \`npm run gen\` rồi commit.\n`)
    }
  } else if (next !== current) {
    writeFileSync(file, next)
    process.stdout.write(`Đã cập nhật ${name} từ ${src}.\n`)
  } else {
    process.stdout.write(`${name} đã đồng bộ — không đổi.\n`)
  }
}

writeJsonTarget(rel("../../../cli/claude/settings.fragment.json"), jsonFile(claudeSettingsFragment()))
writeJsonTarget(rel("../../../cli/cursor/hooks/hooks.fragment.json"), jsonFile(cursorHooksFragment()))
writeJsonTarget(PLUGIN_HOOKS, jsonFile(pluginHooksJson()))

// ── Số liệu suy ra được: facts.json + tiêm vào marker trong markdown ────────
const FACTS = scanFacts()
writeJsonTarget(rel("lib/facts.json"), jsonFile(FACTS), "cây repo")

const REPO = rel("../../../")
let injected = 0
for (const file of markdownFiles(REPO)) {
  const current = readFileSync(file, "utf8")
  if (!current.includes("<!--f:")) continue
  const { next, bad } = injectInto(current, FACTS)
  const name = file.slice(REPO.length)
  if (bad.length) {
    drift = true
    process.stderr.write(`${name}: marker trỏ fact không có — ${[...new Set(bad)].join(", ")}\n`)
  }
  if (next === current) continue
  if (check) {
    drift = true
    process.stderr.write(`${name} lệch số liệu. Chạy \`npm run gen\` rồi commit.\n`)
  } else {
    writeFileSync(file, next)
    injected++
    process.stdout.write(`Đã tiêm số liệu vào ${name}.\n`)
  }
}
if (!check && injected === 0) process.stdout.write("Số liệu trong markdown đã đồng bộ — không đổi.\n")

if (check) {
  if (drift) process.exit(1)
  process.stdout.write("Mọi bảng generated đồng bộ với rules.json.\n")
}
