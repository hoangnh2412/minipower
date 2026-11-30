import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync, existsSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { execFileSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { dirname } from "node:path"

const HERE = dirname(fileURLToPath(import.meta.url))
const COMPILE = join(HERE, "..", "delivery", "compile.js")

function tmp() { return mkdtempSync(join(tmpdir(), "dg-delivery-")) }

function write(root, rel, text) {
  const p = join(root, ...rel.split("/"))
  mkdirSync(join(p, ".."), { recursive: true })
  writeFileSync(p, text, "utf8")
}

test("compile — template with {{module.type}} placeholder", () => {
  const root = tmp()
  try {
    // Write doc
    write(root, "docs/tenant/crud/fr.md", [
      "---", "id: TEN-FR-001", "kind: FR", "module: TEN", "---",
      "# TEN-FR-001 — Create tenant",
      "As a user I want to create a tenant.",
    ].join("\n"))

    // Write template
    write(root, "delivery/_standard/templates/SRS.template.md", [
      "# Software Requirements Specification",
      "",
      "## Functional Requirements — Tenant",
      "",
      "{{tenant.fr}}",
    ].join("\n"))

    // Run compile
    execFileSync("node", [COMPILE, root, "--profile", "_standard", "--format", "md"], {
      timeout: 10000,
    })

    // Verify output
    const outputPath = join(root, "delivery", "_standard", "output", "SRS.md")
    assert.ok(existsSync(outputPath), "SRS.md should be generated")
    const content = readFileSync(outputPath, "utf8")
    assert.match(content, /Software Requirements Specification/)
    assert.match(content, /TEN-FR-001/)
    assert.match(content, /create a tenant/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("compile — {{_shared.vision}} placeholder", () => {
  const root = tmp()
  try {
    write(root, "docs/_shared/vision.md", "# Vision\nBuild the best platform.")
    write(root, "delivery/_standard/templates/Overview.template.md", [
      "# Project Overview",
      "",
      "{{_shared.vision}}",
    ].join("\n"))

    execFileSync("node", [COMPILE, root, "--profile", "_standard", "--format", "md"], {
      timeout: 10000,
    })

    const content = readFileSync(join(root, "delivery", "_standard", "output", "Overview.md"), "utf8")
    assert.match(content, /Build the best platform/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("compile — missing placeholder → comment", () => {
  const root = tmp()
  try {
    write(root, "delivery/_standard/templates/Empty.template.md", "# Doc\n\n{{nonexistent.thing}}")

    execFileSync("node", [COMPILE, root, "--profile", "_standard", "--format", "md"], {
      timeout: 10000,
    })

    const content = readFileSync(join(root, "delivery", "_standard", "output", "Empty.md"), "utf8")
    assert.match(content, /<!-- {{nonexistent\.thing}}: not found -->/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("compile — specific feature {{module.feature.type}}", () => {
  const root = tmp()
  try {
    write(root, "docs/tenant/crud/fr.md", "---\nid: TEN-FR-001\nkind: FR\n---\n# CRUD FR")
    write(root, "docs/tenant/hierarchy/fr.md", "---\nid: TEN-FR-010\nkind: FR\n---\n# Hierarchy FR")
    write(root, "delivery/_standard/templates/CRUD.template.md", "# CRUD Only\n\n{{tenant.crud.fr}}")

    execFileSync("node", [COMPILE, root, "--profile", "_standard", "--format", "md"], {
      timeout: 10000,
    })

    const content = readFileSync(join(root, "delivery", "_standard", "output", "CRUD.md"), "utf8")
    assert.match(content, /CRUD FR/)
    assert.ok(!content.includes("Hierarchy FR"), "should NOT include hierarchy")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("compile — no template dir → error exit", () => {
  const root = tmp()
  try {
    assert.throws(() => {
      execFileSync("node", [COMPILE, root, "--profile", "_standard", "--format", "md"], {
        timeout: 10000,
      })
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
