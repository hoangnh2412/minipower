#!/usr/bin/env node
/**
 * Doc-Graph Delivery — Compile docs/ → delivery output.
 *
 * Logic thuần, không LLM:
 * 1. Đọc delivery template (markdown với placeholder)
 * 2. Đọc docs/ files → extract nội dung (parse frontmatter + body)
 * 3. Gắn nội dung vào template
 * 4. Output markdown gom (luôn có)
 * 5. Convert → docx/xlsx (khi dependency có sẵn)
 *
 * Usage:
 *   node delivery/compile.js [root] --profile standard --format md
 *   node delivery/compile.js [root] --profile standard --format docx
 */

import { existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs"
import { execFileSync } from "node:child_process"
import { join, basename, dirname, relative } from "node:path"

import { extractFrontmatter } from "../lib/parser.js"

const args = process.argv.slice(2)
const positional = args.filter(a => !a.startsWith("--"))
const root = positional[0] || process.env.MP_PROJECT_ROOT || process.cwd()

function flag(name) {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

const profile = flag("--profile") || "_standard"
const format = flag("--format") || "md"

// ── Main ─────────────────────────────────────────────────────────────────────

const deliveryDir = join(root, "delivery", profile)
const templateDir = join(deliveryDir, "templates")
const outputDir = join(deliveryDir, "output")

if (!existsSync(templateDir)) {
  process.stderr.write(`Template directory not found: ${templateDir}\n`)
  process.stderr.write(`Create delivery/${profile}/templates/ with .template.md files.\n`)
  process.exit(1)
}

mkdirSync(outputDir, { recursive: true })

// Find all templates
const templates = readdirSync(templateDir).filter(f => f.endsWith(".template.md"))

if (templates.length === 0) {
  process.stderr.write(`No .template.md files found in ${templateDir}\n`)
  process.exit(1)
}

for (const tpl of templates) {
  const tplPath = join(templateDir, tpl)
  const tplContent = readFileSync(tplPath, "utf8")
  const outputName = tpl.replace(".template.md", "")

  // Replace placeholders
  const compiled = resolvePlaceholders(tplContent, root)

  // Write markdown output (always)
  const mdOut = join(outputDir, `${outputName}.md`)
  writeFileSync(mdOut, compiled, "utf8")
  process.stdout.write(`Generated: ${relative(root, mdOut)}\n`)

  // Convert to other formats
  if (format === "docx") {
    try {
      convertToDocx(compiled, join(outputDir, `${outputName}.docx`))
    } catch (e) {
      process.stderr.write(`docx conversion failed: ${e.message}\n`)
      process.stderr.write(`Install pandoc or run: npm install docx\n`)
    }
  }
}

// ── Placeholder resolution ───────────────────────────────────────────────────

// Replace {{module.type}} placeholders with content from docs/.
// {{tenant.fr}}           → content of all docs/tenant/[feature]/fr.md
// {{tenant.crud.fr}}      → content of docs/tenant/crud/fr.md
// {{_shared.vision}}      → content of docs/_shared/vision.md
// {{_governance.dev-rules}}→ content of docs/_governance/dev-rules.md
function resolvePlaceholders(template, root) {
  return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
    const parts = path.trim().split(".")
    const content = resolveDocContent(root, parts)
    return content !== null ? content : `<!-- ${match}: not found -->`
  })
}

function resolveDocContent(root, parts) {
  if (parts.length === 2) {
    const [module, type] = parts
    if (module.startsWith("_")) {
      // _shared.vision → docs/_shared/vision.md
      const filePath = join(root, "docs", module, `${type}.md`)
      return readDocBody(filePath)
    }
    // tenant.fr → gom tất cả docs/tenant/*/fr.md
    const moduleDir = join(root, "docs", module)
    if (!existsSync(moduleDir)) return null
    const contents = []
    for (const feature of readdirSync(moduleDir, { withFileTypes: true })) {
      if (!feature.isDirectory()) continue
      const filePath = join(moduleDir, feature.name, `${type}.md`)
      const body = readDocBody(filePath)
      if (body) contents.push(body)
    }
    return contents.length ? contents.join("\n\n---\n\n") : null
  }

  if (parts.length === 3) {
    const [module, feature, type] = parts
    const filePath = join(root, "docs", module, feature, `${type}.md`)
    return readDocBody(filePath)
  }

  return null
}

function readDocBody(filePath) {
  if (!existsSync(filePath)) return null
  const text = readFileSync(filePath, "utf8")
  const { bodyStart } = extractFrontmatter(text)
  const lines = text.split(/\r?\n/)
  return lines.slice(bodyStart).join("\n").trim()
}

// ── Format converters ────────────────────────────────────────────────────────

function convertToDocx(markdown, outputPath) {
  try {
    execFileSync("pandoc", ["-f", "markdown", "-t", "docx", "-o", outputPath], {
      input: markdown,
      timeout: 30000,
    })
    process.stdout.write(`Generated: ${basename(outputPath)}\n`)
  } catch {
    throw new Error("pandoc not found. Install pandoc for docx conversion.")
  }
}
