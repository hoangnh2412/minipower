#!/usr/bin/env node
/**
 * Minipower complexity — chấm phiếu độ phức tạp cho một `workflow.yaml` (#70 §6). Luật + mọi con số:
 * ../lib/complexity.js + rules.json → complexity.
 *   node bin/complexity.js <đường dẫn workflow.yaml>
 * In vector **từng bước** rồi vector **tổng workflow**. exit 1 khi không chấm được · exit 2 sai cách gọi.
 * Không gọi mạng, không ghi file nào.
 *
 * YAML đọc bằng `parseWorkflow` của docgraph (strict) — **không tự viết regex đọc YAML**: đó là lớp
 * lỗi của #47 và #48 (parser tay đọc nhầm comment giữa câu, chuỗi nhiều dòng, thụt lề lệch).
 *
 * ĐƠN VỊ — chỗ dễ đọc nhầm nhất, nên in thẳng ra output:
 * bộ mốc trong `rules.json` khai `unit` (hiện là `issue`); mốc duyệt 2/6/7 và mốc model 8/13/14 đều
 * rút từ 24 ca ở **cấp issue**. CLI này chấm **từng bước**. Một bước đơn lẻ gần như luôn cho vector
 * thấp hơn cả bó bước (`blast` chỉ đếm vùng chạm của riêng bước, `clarity` chỉ đếm thiếu sót đầu vào
 * của riêng bước), nên áp thẳng mốc cấp issue cho vector cấp bước thì gần như mỗi bước rơi xuống
 * light/micro — một con số trông như thật mà sai. Vì vậy: mỗi vector in kèm `thresholds unit=…`, và
 * khi đơn vị chấm khác `unit` của bộ mốc thì in một dòng cảnh báo rõ ràng. **Vẫn in kết quả, không
 * chặn** — để mâu thuẫn hiện ra ở output thay vì nằm im trong con số.
 *
 * Tín hiệu lấy ở đâu (in nhãn ngay cạnh từng số, không giấu):
 *   `[đo]`  — suy từ chính `workflow.yaml`: `decisions` = số vai riêng biệt + số module segment riêng
 *             biệt trong `inputs` (một bước: 1 vai của bước; tổng: mọi vai của kế hoạch).
 *   `[khai]`— lấy từ khối `complexity:` cấp workflow. Bốn chiều còn lại hôm nay **không** suy được từ
 *             YAML (`blast` cần docgraph inbound link, `novelty` / `clarity` / `sources` cần người
 *             chấm) — thiếu khối đó thì CLI dừng và nói thiếu, không đặt mặc định im lặng.
 */
import { resolve } from "node:path"
import { parseWorkflow } from "../../docgraph/lib/parser.js"
import { COMPLEXITY, COMPLEXITY_UNIT, ComplexityError, scoreComplexity, tierForScore } from "../lib/complexity.js"
import { displayPath } from "../lib/workflow-check.js"

const USAGE = "Dùng: complexity.js <đường dẫn workflow.yaml>\n"
const args = process.argv.slice(2)
if (args.length !== 1 || args[0].startsWith("-")) {
  process.stderr.write(`Đối số không nhận: ${args.join(" ") || "(trống)"}\n${USAGE}`)
  process.exit(2)
}

const cwd = process.cwd()
const file = resolve(cwd, args[0])
const show = displayPath(file, cwd)

let data
try {
  data = parseWorkflow(file, show).data
} catch (e) {
  process.stdout.write(`${show}: ${e.code === "ENOENT" ? "không tồn tại" : e.message}\n`)
  process.exit(1)
}

const declared = data.complexity
if (!declared || typeof declared !== "object" || Array.isArray(declared)) {
  process.stdout.write(
    `${show}: thiếu khối \`complexity:\` cấp workflow — bốn chiều blast / novelty / clarity / sources không suy được từ YAML, không đặt mặc định hộ. Điền theo khuôn TPL-workflow.yaml rồi chạy lại.\n`,
  )
  process.exit(1)
}

const steps = Array.isArray(data.steps) ? data.steps : []
/** `docs/<module>/` trong một dòng `inputs` — segment không bắt đầu bằng `_` (loại `_shared`). */
const MODULE_SEG = /docs\/(?!_)([A-Za-z0-9][\w-]*)\//g

/** Số vùng của một bộ bước: số vai riêng biệt + số module segment riêng biệt trong `inputs`. */
function areasOf(list) {
  const roles = new Set()
  const modules = new Set()
  for (const s of list) {
    if (s && typeof s === "object" && typeof s.owner === "string") roles.add(s.owner)
    for (const line of Array.isArray(s?.inputs) ? s.inputs : []) {
      for (const m of String(line).matchAll(MODULE_SEG)) modules.add(m[1])
    }
  }
  return { areas: roles.size + modules.size, roles: roles.size, modules: modules.size }
}

/** Nhãn nguồn của từng chiều — `decisions` đo được, phần còn lại khai ở khối `complexity:`. */
const label = (id) => (id === "decisions" ? "đo" : "khai")

/** Một dòng vector có nhãn nguồn + đơn vị của bộ mốc. */
function render(result, signals, note) {
  const cells = COMPLEXITY.dimensions
    .filter((d) => result.vector[d.id] !== undefined)
    .map((d) => `${d.id}=${result.vector[d.id]} [${label(d.id)}: ${JSON.stringify(signals[d.id])}]`)
  const lines = [`  vector  ${cells.join(" · ")}${note ? ` — ${note}` : ""}`]
  // điểm thô (trước sàn / trần) rồi kết luận — để thấy luật nào kéo kết luận đi đâu
  const rawTier = tierForScore(COMPLEXITY.approval_score, result.approval_score)
  const rawModel = result.model_score === null ? null : tierForScore(COMPLEXITY.model_score, result.model_score)
  const model =
    result.model_score === null
      ? "model chưa chấm được (thiếu tín hiệu sources)"
      : `model ${result.model_score}/${COMPLEXITY.model_score.range_max} → ${rawModel}`
  lines.push(
    `  điểm    duyệt ${result.approval_score}/${COMPLEXITY.approval_score.range_max} → ${rawTier} · ${model} · thresholds unit=${COMPLEXITY_UNIT}`,
  )
  const arrow = (raw, final) => (raw === final ? final : `${raw} ⇒ ${final}`)
  lines.push(
    `  kết     tầng ${arrow(rawTier, result.tier)} · hạng model ${result.model_tier === null ? "—" : arrow(rawModel, result.model_tier)}`,
  )
  if (result.applied_floors.length) lines.push(`  sàn     ${result.applied_floors.join(" · ")}`)
  if (result.applied_caps.length) lines.push(`  trần    ${result.applied_caps.join(" · ")}`)
  return lines.join("\n")
}

const out = [`${show} — ${steps.length} bước · thresholds unit=${COMPLEXITY_UNIT} (rules.json → complexity.unit)`]

// Cảnh báo lệch đơn vị — mốc khai cấp issue, dòng "bước" bên dưới chấm cấp step. In, không chặn.
const STEP_UNIT = "step"
if (steps.length && COMPLEXITY_UNIT !== STEP_UNIT) {
  out.push(
    "",
    `cảnh báo — LỆCH ĐƠN VỊ: bộ mốc khai unit=${COMPLEXITY_UNIT}, nhưng phần "bước" dưới đây chấm theo đơn vị ${STEP_UNIT}.`,
    `  Mốc duyệt (${COMPLEXITY.approval_score.thresholds.map((t) => t.tier).join("/")}) và mốc model đều rút từ các ca cấp ${COMPLEXITY_UNIT};`,
    `  một bước đơn lẻ gần như luôn cho vector thấp hơn cả bó bước, nên tầng từng bước chỉ là ƯỚC LƯỢNG.`,
    "  Vẫn in kết quả, không chặn — chốt lại ở dòng tổng, hoặc hiệu chỉnh mốc trên dữ liệu cấp bước.",
  )
}

let failed = 0
for (const s of steps) {
  if (!s || typeof s !== "object") continue
  const { areas, roles, modules } = areasOf([s])
  const signals = { ...declared, decisions: areas, gate: s.gate }
  out.push("", `bước ${s.id ?? "(thiếu id)"} — owner ${s.owner ?? "?"} · gate ${s.gate ?? "?"}`)
  try {
    out.push(render(scoreComplexity(signals), signals, `${roles} vai + ${modules} module trong inputs`))
  } catch (e) {
    if (!(e instanceof ComplexityError)) throw e
    failed++
    out.push(`  LỖI    ${e.message}`)
  }
}

const total = areasOf(steps)
const totalSignals = { ...declared, decisions: total.areas }
out.push("", `tổng workflow — đơn vị ${COMPLEXITY_UNIT}, KHỚP đơn vị của bộ mốc`)
try {
  out.push(render(scoreComplexity(totalSignals), totalSignals, `${total.roles} vai + ${total.modules} module trong inputs`))
} catch (e) {
  if (!(e instanceof ComplexityError)) throw e
  failed++
  out.push(`  LỖI    ${e.message}`)
}

process.stdout.write(`${out.join("\n")}\n`)
process.exit(failed > 0 ? 1 : 0)
