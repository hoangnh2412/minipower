/**
 * Agent đọc bài học `open` trước mỗi việc (ADR-047 QĐ-7 · đợt 6 task 6.3).
 *
 * Mọi AGENT.md có câu chuẩn `LESSON_RULE` trong mục `### Trước mỗi việc` của vùng generated
 * `agent-common` — tức câu đến từ `src/agents/_common.md`, không viết tay riêng từng agent. Đồng bộ
 * vùng generated với `_common.md` canh ở `npm run gen:check`.
 *
 * Luật nằm trong `lessonRuleProblems()` — hàm thuần trên một thư mục agents, nên chứng minh được nó
 * FAIL thật bằng thư mục tạm có agent giả (test cuối file), không chỉ "xanh trên repo thật".
 */

import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { ROLES } from "../lib/rules.js"
import { AGENTS_DIR, listAgents } from "../lib/skill-catalog.js"

/** Câu chuẩn — `{vai}` giữ nguyên chữ: `_common.md` chép chung cho 12 vai. */
const LESSON_RULE =
  "Đọc mục `open` trong `memory/agents/{vai}/lessons.md` của vai mình (và `platform-gaps.md` nếu là vai kỹ thuật), trước cả skill."
const SECTION = "### Trước mỗi việc"
const REGION = "agent-common"

/** Văn bản vùng generated `id`, hoặc null khi thiếu marker. */
function region(text, id) {
  const begin = text.indexOf(`<!-- BEGIN generated: ${id} `)
  const end = text.indexOf(`<!-- END generated: ${id} -->`)
  return begin < 0 || end < begin ? null : text.slice(begin, end)
}

/** Thân mục `### Trước mỗi việc` (tới heading kế tiếp cấp ≤ 3), hoặc null khi thiếu mục. */
function section(text, heading) {
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((l) => l.trim() === heading)
  if (start < 0) return null
  const rest = lines.slice(start + 1)
  const stop = rest.findIndex((l) => /^#{1,3} /.test(l))
  return (stop < 0 ? rest : rest.slice(0, stop)).join("\n")
}

/**
 * Mọi agent thiếu câu đọc bài học `open`, mỗi vi phạm một chuỗi `<tên>: <lỗi>`.
 * @param {string} agentsDir thư mục chứa `minipower-agent-*`
 */
function lessonRuleProblems(agentsDir) {
  const out = []
  for (const a of listAgents(agentsDir)) {
    if (!existsSync(a.path)) {
      out.push(`${a.name}: thiếu AGENT.md`)
      continue
    }
    const common = region(readFileSync(a.path, "utf8"), REGION)
    if (common === null) {
      out.push(`${a.name}: thiếu vùng generated ${REGION}`)
      continue
    }
    const body = section(common, SECTION)
    if (body === null) out.push(`${a.name}: vùng ${REGION} thiếu mục "${SECTION}"`)
    else if (!body.includes(LESSON_RULE)) out.push(`${a.name}: mục "${SECTION}" thiếu câu đọc bài học \`open\``)
  }
  return out
}

test("ADR-047 task 6.3 — 12 AGENT.md có câu đọc bài học `open` của vai trong mục Trước mỗi việc (vùng agent-common)", () => {
  assert.equal(listAgents().length, ROLES.length)
  assert.deepEqual(lessonRuleProblems(AGENTS_DIR), [])
})

test("ADR-047 task 6.3 — luật câu đọc bài học FAIL thật: thiếu câu / câu ngoài vùng / câu sai mục / thiếu mục bị bắt", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-agent-lessons-"))
  const agent = (name, { inRegion = [], afterRegion = [] }) => {
    mkdirSync(join(dir, name), { recursive: true })
    const body = [
      "---",
      `name: ${name}`,
      "---",
      "",
      `<!-- BEGIN generated: ${REGION} (nguồn: x) -->`,
      ...inRegion,
      `<!-- END generated: ${REGION} -->`,
      ...afterRegion,
    ].join("\n")
    writeFileSync(join(dir, name, "AGENT.md"), body)
  }
  try {
    agent("minipower-agent-dung", { inRegion: [SECTION, "", `1. ${LESSON_RULE} Mục \`retired\` thì thôi đọc.`, "", "### Luật vận hành"] })
    agent("minipower-agent-thieu-cau", { inRegion: [SECTION, "", "1. Tra doc-graph trước."] })
    agent("minipower-agent-ngoai-vung", { inRegion: [SECTION, "", "1. Tra doc-graph trước."], afterRegion: [SECTION, `1. ${LESSON_RULE}`] })
    agent("minipower-agent-sai-muc", { inRegion: [SECTION, "", "1. Tra doc-graph trước.", "", "### Luật vận hành", `1. ${LESSON_RULE}`] })
    agent("minipower-agent-thieu-muc", { inRegion: ["### Luật vận hành", `1. ${LESSON_RULE}`] })
    mkdirSync(join(dir, "minipower-agent-khong-file"))

    const problems = lessonRuleProblems(dir)
    const has = (re) => problems.some((p) => re.test(p))
    assert.ok(has(/^minipower-agent-thieu-cau: mục "### Trước mỗi việc" thiếu câu/), JSON.stringify(problems))
    assert.ok(has(/^minipower-agent-ngoai-vung: mục "### Trước mỗi việc" thiếu câu/), "câu viết tay ngoài vùng agent-common không tính")
    assert.ok(has(/^minipower-agent-sai-muc: mục "### Trước mỗi việc" thiếu câu/), "câu nằm ở mục khác không tính")
    assert.ok(has(/^minipower-agent-thieu-muc: vùng agent-common thiếu mục/), "phải bắt thiếu mục Trước mỗi việc")
    assert.ok(has(/^minipower-agent-khong-file: thiếu AGENT\.md/), "phải bắt thư mục agent thiếu AGENT.md")
    assert.ok(!has(/^minipower-agent-dung:/), "agent đúng luật không bị báo oan")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
