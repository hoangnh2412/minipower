/**
 * Minipower — version:check (ADR-044 §8.1 Q2).
 * So mỗi lá `minipower-*` và mỗi agent `minipower-agent-*` (ADR-047 đợt 4) giữa `--base` (nhánh
 * gốc / commit trước) và hiện tại: nội dung thư mục đổi mà `metadata.version` trong file chính
 * (`SKILL.md` của lá, `AGENT.md` của agent) không đổi → WARN. Không FAIL —
 * script chưa kiểm chứng qua bump thật (ADR-044 Q2: nâng FAIL sau 2 lần).
 *
 * So theo TÊN lá, không theo đường dẫn: ở base lá có thể còn nằm chỗ khác (trước ADR-047
 * là `src/<module>/skills/<tên>/`, nay là `src/skills/<tên>/`). Lá chỉ dời chỗ mà nội dung
 * giữ nguyên thì không tính là đổi.
 */

import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import { basename, relative, dirname, join, sep } from "node:path"
import { frontmatter, fmVersion } from "./skill-catalog.js"

/** Git coi path sau `--`/trong `rev:path` là đường dẫn trong object, luôn dùng `/`
 *  — trên Windows `relative()` trả về `\`, phải đổi trước khi đưa cho git. */
function toGitPath(p) {
  return p.split(sep).join("/")
}

function git(root, args, input) {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      input,
      maxBuffer: 64 * 1024 * 1024,
      stdio: [input === undefined ? "ignore" : "pipe", "pipe", "ignore"],
    })
  } catch (e) {
    process.stderr.write(`[version-check] git command failed: ${e.message}\n`)
    return null
  }
}

/** `git ls-tree -r` của base → Map đường dẫn → blob hash. */
function baseBlobs(root, base) {
  const out = git(root, ["ls-tree", "-r", "--full-tree", "-z", base])
  const blobs = new Map()
  if (out === null) return blobs
  for (const entry of out.split("\0")) {
    const m = entry.match(/^\d+ blob ([0-9a-f]+)\t(.+)$/)
    if (m) blobs.set(m[2], m[1])
  }
  return blobs
}

/**
 * Thư mục của `name` ở base: `…/<kho>/<name>/<file chính>` (`skills/…/SKILL.md` hoặc
 * `agents/…/AGENT.md`) — ưu tiên đúng đường dẫn hiện tại.
 */
function baseDirOf(blobs, name, currentDir, mainFile) {
  if (blobs.has(`${currentDir}/${mainFile}`)) return currentDir
  const tail = `${basename(dirname(currentDir))}/${name}/${mainFile}`
  for (const p of blobs.keys()) {
    if (p === tail || p.endsWith(`/${tail}`)) return p.slice(0, -`/${mainFile}`.length)
  }
  return null
}

/** File hiện tại của lá (tracked + untracked, trừ ignore) → Map đường dẫn tương đối → blob hash. */
function currentBlobs(root, relDir) {
  const listed = git(root, ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", relDir])
  if (listed === null) return null
  const files = [...new Set(listed.split("\0").filter(Boolean))].filter((f) => existsSync(join(root, f)))
  const blobs = new Map()
  if (!files.length) return blobs
  const hashes = git(root, ["hash-object", "--stdin-paths"], files.join("\n") + "\n")
  if (hashes === null) return null
  const list = hashes.trim().split("\n")
  files.forEach((f, i) => blobs.set(f.slice(relDir.length + 1), list[i]))
  return blobs
}

function sameContent(blobs, baseDir, now) {
  const prefix = `${baseDir}/`
  const before = new Map()
  for (const [p, h] of blobs) if (p.startsWith(prefix)) before.set(p.slice(prefix.length), h)
  if (before.size !== now.size) return false
  for (const [p, h] of now) if (before.get(p) !== h) return false
  return true
}

function versionAt(root, base, relSkillMd) {
  const text = git(root, ["show", `${base}:${relSkillMd}`])
  if (text === null) return null
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  return m ? fmVersion(m[1]) : null
}

/**
 * @param {{name:string, skillMd:string}[]} leaves từ listLeafSkills(); agent truyền `skillMd` = đường dẫn AGENT.md
 * @param {string} root — repo root (để chạy git đúng cwd + relative path)
 * @param {string} base — ref để so (nhánh gốc / commit trước)
 * @returns {{name:string, path:string}[]} lá / agent có thư mục đổi mà version không đổi
 */
export function checkVersionBumps(leaves, root, base) {
  if (git(root, ["rev-parse", "--verify", base]) === null) return []
  const blobs = baseBlobs(root, base)
  const warnings = []
  for (const leaf of leaves) {
    const relDir = toGitPath(relative(root, dirname(leaf.skillMd)))
    const mainFile = basename(leaf.skillMd)
    const baseDir = baseDirOf(blobs, leaf.name, relDir, mainFile)
    if (baseDir === null) continue // lá / agent mới — chưa có ở base, không có gì để so
    const now = currentBlobs(root, relDir)
    if (now === null || sameContent(blobs, baseDir, now)) continue
    const baseVersion = versionAt(root, base, `${baseDir}/${mainFile}`)
    const currentVersion = fmVersion(frontmatter(leaf.skillMd))
    if (currentVersion === baseVersion) warnings.push({ name: leaf.name, path: relDir })
  }
  return warnings
}
