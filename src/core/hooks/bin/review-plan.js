#!/usr/bin/env node
/**
 * Minipower review:plan — ai review một artifact, theo vai (ADR-047 QĐ-6). Luật: ../lib/rules.js → reviewPlan.
 * Agent chính gọi ở bước `gate: review` (minipower-router-plan § Review cuối):
 *   node .minipower/core/hooks/bin/review-plan.js docs/ord/dat-hang/fr.md --level full
 * `--level light` = vai chủ · `full` = vai chủ + vai tiêu thụ (tầng micro / light / full của router quyết).
 * In JSON — mảng `{ role, kind: "owner"|"consumer", consumeId?, leaves }`; `leaves` rỗng ⇒ vai chưa có lá review.
 * Đường dẫn tương đối gốc dự án (MP_PROJECT_ROOT, không có thì thư mục hiện tại). Chạy ở gốc dự án.
 * exit 0 in JSON · exit 2 gọi sai (thiếu / thừa đối số, mức lạ, file ngoài dự án, không vai chủ).
 */
import { projectRoot } from "../lib/profile-guard.js"
import { ReviewPlanError, reviewPlan } from "../lib/rules.js"

const USAGE = "Dùng: review-plan.js <đường dẫn artifact> --level light|full"

/** @returns {{path: string, level: string}} */
function parseArgs(args) {
  let path
  let level
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (a === "--level") {
      const v = args[i + 1]
      if (level !== undefined || v === undefined || v.startsWith("--")) throw new ReviewPlanError(`--level cần đúng một giá trị: ${args.join(" ")}`)
      level = v
      i++
    } else if (a.startsWith("--") || path !== undefined) {
      throw new ReviewPlanError(`đối số không nhận: ${a}`)
    } else path = a
  }
  if (path === undefined) throw new ReviewPlanError("thiếu đường dẫn artifact")
  if (level === undefined) throw new ReviewPlanError("thiếu --level")
  return { path, level }
}

try {
  const { path, level } = parseArgs(process.argv.slice(2))
  process.stdout.write(`${JSON.stringify(reviewPlan(path, level, projectRoot()), null, 2)}\n`)
} catch (e) {
  if (!(e instanceof ReviewPlanError)) throw e
  process.stderr.write(`[review-plan] ${e.message}\n${USAGE}\n`)
  process.exitCode = 2
}
