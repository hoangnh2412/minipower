/**
 * Catalog lá đăng ký + agent theo vai — toàn repo.
 * Consumer: test/minipower-catalog.test.js · cli/minipower.mjs · lib/facts.js · bin/version-check.js
 *
 * Cây phẳng (ADR-047): mọi lá ở `src/skills/minipower-*` · agent ở `src/agents/minipower-agent-*`
 * · runtime + skeleton + templates ở `src/core/`. Gốc plugin Claude Code = `src/`.
 */

import { readdirSync, existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const HOOKS_LIB = dirname(fileURLToPath(import.meta.url))
/** lib → hooks */
export const HOOKS = dirname(HOOKS_LIB)
/** hooks → core (runtime + skeleton + templates) */
export const CORE = dirname(HOOKS)
/** core → src (gốc plugin) */
export const SRC = dirname(CORE)
/** gốc repo */
export const ROOT = dirname(SRC)
/** mọi lá đăng ký, phẳng */
export const SKILLS_DIR = join(SRC, "skills")
/** agent theo vai */
export const AGENTS_DIR = join(SRC, "agents")

export function frontmatter(path) {
  const t = readFileSync(path, "utf8")
  const m = t.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  return m ? m[1] : ""
}

export function fmHasDescription(fm) {
  return /^description:\s*\S/m.test(fm)
}

export function fmName(fm) {
  return (fm.match(/^name:\s*(\S+)/m) || [])[1]
}

/** `metadata.version` (ADR-044 §8.1) — chuỗi thô, chưa kiểm semver. */
export function fmVersion(fm) {
  return (fm.match(/^\s*version:\s*(\S+)/m) || [])[1]
}

/** Loại việc của lá = đoạn thứ hai của tên `minipower-<type>-…`; tên sai tiền tố → "". */
export function leafType(name) {
  return (name.match(/^minipower-([a-z0-9]+)/) || [])[1] || ""
}

/**
 * Mọi thư mục dưới `skillsDir` là một lá — không lọc theo tiền tố, để test catalog
 * bắt được lá sai tên thay vì bỏ qua nó.
 * @param {string} [skillsDir] mặc định `src/skills/` (test truyền thư mục tạm)
 */
export function listLeafSkills(skillsDir = SKILLS_DIR) {
  if (!existsSync(skillsDir)) return []
  return readdirSync(skillsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => ({
      type: leafType(e.name),
      name: e.name,
      skillMd: join(skillsDir, e.name, "SKILL.md"),
      readme: join(skillsDir, e.name, "README.md"),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Agent theo vai: `src/agents/minipower-agent-{vai}/AGENT.md` (ADR-047 đợt 4). Consumer: gen-agents-doc.js · bin/version-check.js · test agent-catalog / leaf-types / minipower-catalog. */
export function listAgents(agentsDir = AGENTS_DIR) {
  if (!existsSync(agentsDir)) return []
  return readdirSync(agentsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith("minipower-agent-"))
    .map((e) => ({ name: e.name, path: join(agentsDir, e.name, "AGENT.md") }))
    .sort((a, b) => a.name.localeCompare(b.name))
}
