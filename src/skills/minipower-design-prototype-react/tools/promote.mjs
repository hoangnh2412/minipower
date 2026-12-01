#!/usr/bin/env node
/**
 * Copy một variant prototype (design/src/{module}/{feature}/{variant}/) sang vị trí
 * feature thật (frontend-developer tự chỉ đường đích, theo khuôn
 * minipower-frontend-architecture-react). KHÔNG xoá nguồn — design/ giữ nguyên làm hồ sơ.
 *
 * Dùng: node tools/promote.mjs --from <path variant đã chốt> --to <path feature thật>
 *
 * Plain Node ESM — không build step, không dependency (đúng quy ước src/core/hooks).
 */
import { cpSync, existsSync } from "node:fs"
import { resolve } from "node:path"

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]?.replace(/^--/, "")
    if (!key) continue
    out[key] = argv[i + 1]
  }
  return out
}

const { from, to } = parseArgs(process.argv.slice(2))

if (!from || !to) {
  console.error("Dùng: node tools/promote.mjs --from <variant đã chốt> --to <vị trí feature thật>")
  process.exit(1)
}

const src = resolve(from)
const dest = resolve(to)

if (!existsSync(src)) {
  console.error(`Không thấy variant nguồn: ${src}`)
  process.exit(1)
}

if (existsSync(dest)) {
  console.error(`Đích đã tồn tại: ${dest} — xoá hoặc đổi tên trước khi promote, tool không tự ghi đè.`)
  process.exit(1)
}

cpSync(src, dest, { recursive: true })
console.log(`Đã copy ${src} -> ${dest}.`)
console.log("Nguồn giữ nguyên trong design/ — nhớ thay mock.ts bằng call* API thật tại bản copy.")
