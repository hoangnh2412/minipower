/**
 * Minipower — phiếu chấm độ phức tạp (#70 §6). Logic thuần, không đọc đĩa, không mạng.
 *
 * Thay hai phép đo sai thứ: `token-guard` đếm **độ dài prompt**, `triage-gate` đếm **số intent khớp**
 * — cả hai phân loại CÂU YÊU CẦU, không phân loại CÔNG VIỆC. Phiếu này chấm công việc theo 5 chiều
 * khai ở `rules.json → complexity`; **mọi con số đọc từ đó, file này không hardcode tham số nào**.
 *
 * Hai thang dùng chung bộ chiều:
 *   - `approval_score` = decisions + blast + novelty + clarity  → micro | light | full
 *   - `model_score`    = approval + sources × 2                 → cheap | mid | top
 *
 * Thứ tự áp **bắt buộc** theo `complexity.precedence` = `score → floors → caps` — **trần áp SAU sàn**,
 * nên trần thắng. Ca #64 là ca thử: `floors.deep-sources` đẩy lên `top`, `caps.deterministic-blast`
 * kéo về `mid`, kết quả đúng là `mid` (chép y khuôn một luật đã có). Không khai thứ tự thì hai người
 * hiện thực ra hai kết quả khác nhau mà không ai sai.
 *
 * Nguyên tắc của bảng sàn / trần: **cộng điểm cho thứ tích luỹ được, đặt sàn cho thứ không tích luỹ.**
 * Sàn chỉ NÂNG, trần chỉ HẠ — hai nhóm tách rời, không trộn dưới một cái tên.
 *
 * Giới hạn đã biết (ghi ở comment chốt số thật của #70): mẫu hiệu chỉnh gồm 20 ca full + 4 ca light,
 * **0 ca micro và 0 ca cheap** — hai bậc đó là số đặt cho chạy được, chưa có ca thật nào kiểm. Mốc
 * hiện hành rút từ 24 ca ở **cấp issue** (`complexity.unit`), không phải cấp bước.
 */

import { matchGlob } from "./role-write-guard.js"
import { RULES } from "./rules.js"

/** @type {Record<string, any>} Khối khai báo — SSOT mọi con số của phiếu chấm. */
export const COMPLEXITY = RULES.complexity

/** Đơn vị bộ mốc đang dùng (`issue`) — CLI in kèm để mâu thuẫn đơn vị hiện ra ở output. */
export const COMPLEXITY_UNIT = COMPLEXITY.unit

/** @type {Record<string, any>} dimension id → khai báo chiều. */
const DIM = Object.fromEntries(COMPLEXITY.dimensions.map((d) => [d.id, d]))

/** Thang bậc của một thang điểm, theo đúng thứ tự khai `thresholds` (thấp → cao). */
const ladder = (scale) => scale.thresholds.map((t) => t.tier)

/** @type {string[]} micro · light · full */
export const TIERS = ladder(COMPLEXITY.approval_score)
/** @type {string[]} cheap · mid · top */
export const MODEL_TIERS = ladder(COMPLEXITY.model_score)

/** Sai cách gọi phiếu chấm (tín hiệu thiếu / lạ) — bin in thông điệp, exit 2. */
export class ComplexityError extends Error {}

/**
 * Tổng trọng số × điểm tối đa của một thang — dùng để canh `range_max` khai trong `rules.json` khớp
 * với trọng số thật (không có phép canh này thì `range_max` là một con số không ai kiểm).
 * @param {Record<string, any>} scale `approval_score` | `model_score`
 * @returns {number}
 */
export function computeRangeMax(scale) {
  return scale.dimensions.reduce((sum, id) => sum + scale.weights[id] * maxScoreOf(DIM[id]), 0)
}

/** Điểm cao nhất một chiều có thể cho — suy từ `buckets` / `classes`, không khai tay. */
function maxScoreOf(dim) {
  const rows = dim.classes ?? dim.buckets
  return rows.reduce((m, r) => Math.max(m, r.score), 0)
}

/**
 * Một tín hiệu thô → điểm của chiều đó. Tín hiệu là **số đếm** (`counts`) hoặc **id lớp** (`classes`,
 * và bucket có `class` của chiều `sources`). Không nhận điểm chấm sẵn: phiếu chấm phải đi từ tín hiệu,
 * nhận thẳng điểm là mở đường cho "chấm ngược cho khớp kết luận".
 * @param {string} id dimension id
 * @param {number|string} signal số đếm, hoặc id lớp
 * @returns {number}
 */
export function scoreDimension(id, signal) {
  const dim = DIM[id]
  if (!dim) throw new ComplexityError(`chiều "${id}" không có trong rules.json → complexity.dimensions`)
  if (dim.classes) {
    const hit = dim.classes.find((c) => c.id === signal)
    if (!hit) {
      throw new ComplexityError(
        `chiều "${id}" nhận id lớp, "${signal}" không thuộc ${dim.classes.map((c) => c.id).join(" | ")}`,
      )
    }
    return hit.score
  }
  // bucket dạng lớp (sources = "hypothesis-then-verify"): khớp trước khi xét số đếm
  const byClass = dim.buckets.find((b) => b.class !== undefined && b.class === signal)
  if (byClass) return byClass.score
  if (typeof signal !== "number" || !Number.isInteger(signal) || signal < 0) {
    const classes = dim.buckets.filter((b) => b.class !== undefined).map((b) => b.class)
    const alt = classes.length ? `, hoặc một trong ${classes.join(" | ")}` : ""
    throw new ComplexityError(`chiều "${id}" nhận số đếm ${dim.counts} ≥ 0${alt} — nhận được ${JSON.stringify(signal)}`)
  }
  for (const b of dim.buckets) {
    if (b.class !== undefined) continue
    if (b.count_max !== undefined && signal <= b.count_max) return b.score
    if (b.count_min !== undefined && signal >= b.count_min) return b.score
  }
  throw new ComplexityError(`chiều "${id}": số đếm ${signal} không rơi vào bucket nào`)
}

/** Điểm của một thang = Σ trọng số × điểm chiều. */
function sumScore(scale, vector) {
  return scale.dimensions.reduce((sum, id) => sum + scale.weights[id] * vector[id], 0)
}

/**
 * Điểm → bậc theo `thresholds` (`score_max` trước, `score_min` sau — đúng thứ tự khai). Đây là bậc
 * **trước** sàn / trần; CLI in cả hai để thấy luật nào đã kéo kết luận đi đâu.
 */
export function tierForScore(scale, score) {
  for (const t of scale.thresholds) {
    if (t.score_max !== undefined && score <= t.score_max) return t.tier
    if (t.score_min !== undefined && score >= t.score_min) return t.tier
  }
  throw new ComplexityError(`điểm ${score} không rơi vào mốc nào của thang`)
}

/** Bậc cao hơn trong một thang (sàn: chỉ nâng). */
const raise = (list, cur, to) => (list.indexOf(to) > list.indexOf(cur) ? to : cur)
/** Bậc thấp hơn trong một thang (trần: chỉ hạ). */
const lower = (list, cur, to) => (list.indexOf(to) < list.indexOf(cur) ? to : cur)

/**
 * Khoảng cách bậc giữa hai tier của cùng một thang — `workflow:check` dùng để cảnh báo khai lệch.
 * @returns {number|null} null khi một trong hai không thuộc thang
 */
export function tierDistance(list, a, b) {
  const i = list.indexOf(a)
  const j = list.indexOf(b)
  return i < 0 || j < 0 ? null : Math.abs(i - j)
}

/** Vế điều kiện của một luật sàn / trần. Mọi khoá phải đúng — thiếu khoá nào thì vế đó không khớp. */
function whenMatches(when, vector, signals) {
  if (when.dimension !== undefined) {
    const v = vector[when.dimension]
    if (v === undefined) return false
    if (when.score !== undefined && v !== when.score) return false
    if (when.score_min !== undefined && v < when.score_min) return false
    if (when.score_max !== undefined && v > when.score_max) return false
  }
  if (when.touches !== undefined) {
    const globs = COMPLEXITY.definitions[when.touches]
    if (!Array.isArray(globs)) throw new ComplexityError(`definitions."${when.touches}" không phải danh sách glob`)
    const paths = signals.touches ?? []
    if (!paths.some((p) => globs.some((g) => matchGlob(g, String(p).replace(/\\/g, "/"))))) return false
  }
  if (when.gate_in !== undefined) {
    const names = COMPLEXITY.definitions[when.gate_in]
    if (!Array.isArray(names)) throw new ComplexityError(`definitions."${when.gate_in}" không phải danh sách`)
    if (!names.includes(signals.gate)) return false
  }
  if (when.phase !== undefined && signals.phase !== when.phase) return false
  if (when.scope !== undefined && signals.scope !== when.scope) return false
  if (when.has_machine_check !== undefined && Boolean(signals.has_machine_check) !== when.has_machine_check) return false
  if (when.and !== undefined && !whenMatches(when.and, vector, signals)) return false
  return true
}

/**
 * Chấm một đơn vị công việc. Thứ tự áp theo `complexity.precedence` — khai thứ tự lạ thì ném lỗi
 * thay vì chạy theo thứ tự tự nghĩ.
 *
 * @param {Record<string, any>} signals tín hiệu thô:
 *   - **mỗi dimension id** → số đếm (`decisions`, `blast`, `clarity`, `sources`) hoặc id lớp
 *     (`novelty`, và `sources: "hypothesis-then-verify"`). Chiều `used_by` (chỉ vào `model_score`)
 *     thiếu thì chỉ bỏ thang model, không bỏ thang duyệt.
 *   - `touches` danh sách đường dẫn **tương đối gốc dự án** (sàn `shared-commitment`, `source-write`)
 *   - `gate` tên gate của bước · `phase` · `scope` · `has_machine_check`
 * @returns {{vector: Record<string,number>, approval_score: number, model_score: number|null,
 *   tier: string, model_tier: string|null, applied_floors: string[], applied_caps: string[],
 *   reasons: string[], unit: string}} `model_score` / `model_tier` = null khi thiếu tín hiệu chiều
 *   `sources` — không đoán hộ, không trả bậc rẻ cho một thang chưa chấm được
 */
export function scoreComplexity(signals) {
  if (!signals || typeof signals !== "object" || Array.isArray(signals)) {
    throw new ComplexityError("scoreComplexity cần một object tín hiệu")
  }
  const order = COMPLEXITY.precedence
  const expected = ["score", "floors", "caps"]
  if (order.join(">") !== expected.join(">")) {
    throw new ComplexityError(
      `complexity.precedence = ${JSON.stringify(order)} — bản này chỉ hiện thực ${JSON.stringify(expected)} (trần áp sau sàn)`,
    )
  }

  // ── score ──
  const vector = {}
  for (const dim of COMPLEXITY.dimensions) {
    const raw = signals[dim.id]
    if (raw === undefined || raw === null) {
      // chiều chỉ dùng cho thang model được phép vắng: thang duyệt vẫn chấm được
      if (Array.isArray(dim.used_by) && !dim.used_by.includes("approval_score")) continue
      throw new ComplexityError(`thiếu tín hiệu chiều "${dim.id}" (${dim.counts}) — không đoán hộ`)
    }
    vector[dim.id] = scoreDimension(dim.id, raw)
  }

  const approvalScore = sumScore(COMPLEXITY.approval_score, vector)
  const hasModel = COMPLEXITY.model_score.dimensions.every((id) => vector[id] !== undefined)
  const modelScore = hasModel ? sumScore(COMPLEXITY.model_score, vector) : null

  let tier = tierForScore(COMPLEXITY.approval_score, approvalScore)
  let modelTier = modelScore === null ? null : tierForScore(COMPLEXITY.model_score, modelScore)
  const reasons = [
    `điểm duyệt ${approvalScore}/${COMPLEXITY.approval_score.range_max} → ${tier}`,
    modelScore === null
      ? `điểm model: chưa chấm được (thiếu tín hiệu chiều "sources")`
      : `điểm model ${modelScore}/${COMPLEXITY.model_score.range_max} → ${modelTier}`,
  ]

  // ── floors (chỉ NÂNG) ──
  const appliedFloors = []
  for (const f of COMPLEXITY.floors) {
    if (!whenMatches(f.when, vector, signals)) continue
    appliedFloors.push(f.id)
    if (f.min_tier) {
      const next = raise(TIERS, tier, f.min_tier)
      if (next !== tier) reasons.push(`sàn ${f.id}: tầng ${tier} → ${next}`)
      tier = next
    }
    if (f.min_model_tier && modelTier !== null) {
      const next = raise(MODEL_TIERS, modelTier, f.min_model_tier)
      if (next !== modelTier) reasons.push(`sàn ${f.id}: hạng model ${modelTier} → ${next}`)
      modelTier = next
    }
  }

  // ── caps (chỉ HẠ, áp SAU sàn — trần thắng) ──
  const appliedCaps = []
  for (const c of COMPLEXITY.caps) {
    if (!whenMatches(c.when, vector, signals)) continue
    appliedCaps.push(c.id)
    if (c.max_model_tier && modelTier !== null) {
      const next = lower(MODEL_TIERS, modelTier, c.max_model_tier)
      if (next !== modelTier) reasons.push(`trần ${c.id}: hạng model ${modelTier} → ${next}`)
      modelTier = next
    }
    if (c.requires_step) reasons.push(`trần ${c.id}: kế hoạch BẮT BUỘC có bước "${c.requires_step}"`)
  }

  return {
    unit: COMPLEXITY_UNIT,
    vector,
    approval_score: approvalScore,
    model_score: modelScore,
    tier,
    model_tier: modelTier,
    applied_floors: appliedFloors,
    applied_caps: appliedCaps,
    reasons,
  }
}

// ─── Tra bảng tên model theo hạng (#70, chốt 2026-12-31) ─────────────────────
//
// `rules.json` KHÔNG khai tên model — minipower không phải agent runtime (ADR-022 QĐ-1). Tên model
// nằm ở dự án đích: `complexity.definitions.model_names_source.default`, người ghi đè bằng `.override`.
// **Chỉ phần TÍNH HẠNG + TRA BẢNG.** Phần thi hành (đọc hạng rồi truyền `--model` cho agent vai) CHƯA
// chốt — không viết ở đây.

/** @type {{default: string, override: string, merge: string}} Hai nguồn tên model + cách gộp. */
export const MODEL_NAMES_SOURCE = COMPLEXITY.definitions.model_names_source

/** `"memory/profile.json#model_tiers"` → `{file, key}`. */
export function parseModelNamesRef(ref) {
  const [file, key] = String(ref).split("#")
  if (!file || !key) throw new ComplexityError(`model_names_source "${ref}" phải có dạng <file>#<khoá>`)
  return { file, key }
}

/**
 * Gộp bảng tên model theo **TỪNG KHOÁ**, không thay cả khối: người chỉ ghi đè `top` thì `cheap` + `mid`
 * vẫn lấy từ nguồn mặc định. Thay nguyên khối (`Object.assign` cả object, hoặc gán đè) làm ai ghi đè
 * một hàng mất hai hàng kia — đúng cái bảng ghi đè sinh ra để tránh.
 * @param {Record<string,string>|null|undefined} base bảng ở nguồn `default`
 * @param {Record<string,string>|null|undefined} override bảng ở nguồn `override`
 * @returns {{tiers: Record<string,string>, from: Record<string,"default"|"override">, missing: string[]}}
 *   `from` = mỗi hạng lấy từ nguồn nào · `missing` = hạng không nguồn nào khai
 */
export function mergeModelTiers(base, override) {
  if (MODEL_NAMES_SOURCE.merge !== "per_key") {
    throw new ComplexityError(`model_names_source.merge = "${MODEL_NAMES_SOURCE.merge}" — bản này chỉ hiện thực "per_key"`)
  }
  const tiers = {}
  const from = {}
  const missing = []
  for (const tier of MODEL_TIERS) {
    const o = override?.[tier]
    const b = base?.[tier]
    if (typeof o === "string" && o.trim()) {
      tiers[tier] = o
      from[tier] = "override"
    } else if (typeof b === "string" && b.trim()) {
      tiers[tier] = b
      from[tier] = "default"
    } else {
      missing.push(tier)
    }
  }
  return { tiers, from, missing }
}
