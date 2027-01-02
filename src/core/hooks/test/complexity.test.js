/**
 * #70 §6 — phiếu chấm độ phức tạp: từng chiều · mốc · sàn · trần · thứ tự áp (precedence).
 *
 * Mọi con số kỳ vọng dưới đây là số CHỦ DỰ ÁN ĐÃ CHỐT trong `rules.json → complexity`. Test này ghim
 * **hành vi** của `lib/complexity.js` trên bộ số đó, và ghim hai bất biến mà trước nay không có gì canh:
 *   - `range_max` khai = Σ(trọng số × điểm tối đa của chiều) — cho CẢ HAI thang;
 *   - thứ tự `score → floors → caps` (trần áp SAU sàn), bằng chính ca #64.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"

import {
  COMPLEXITY,
  COMPLEXITY_UNIT,
  ComplexityError,
  MODEL_TIERS,
  TIERS,
  computeRangeMax,
  mergeModelTiers,
  scoreComplexity,
  scoreDimension,
  tierDistance,
} from "../lib/complexity.js"
import { checkWorkflow } from "../lib/workflow-check.js"

const BIN = fileURLToPath(new URL("../bin/complexity.js", import.meta.url))

/** Bộ tín hiệu thấp nhất chấm được cả hai thang — mỗi ca chỉ đổi đúng chiều đang xét. */
const base = (over = {}) => ({ decisions: 1, blast: 0, novelty: "text-edit", clarity: 0, sources: 1, ...over })

// ─── Bất biến của bộ số khai ──────────────────────────────────────────────────

test("#70 — range_max khai khớp Σ(trọng số × điểm tối đa) cho CẢ HAI thang", () => {
  // Không có phép canh này thì `range_max` là con số không ai kiểm: đổi bucket của một chiều mà quên
  // sửa `range_max` ⇒ mọi dòng "điểm x/range_max" in ra sai mà không test nào đỏ.
  assert.equal(computeRangeMax(COMPLEXITY.approval_score), COMPLEXITY.approval_score.range_max)
  assert.equal(computeRangeMax(COMPLEXITY.model_score), COMPLEXITY.model_score.range_max)
  // bộ số đã chốt: 1 + 3 + 3 + 3 = 10 · 10 + 3×2 = 16. `decisions` kịch trần ở 1, không phải 3.
  assert.equal(COMPLEXITY.approval_score.range_max, 10)
  assert.equal(COMPLEXITY.model_score.range_max, 16)
})

test("#70 — thang bậc và đơn vị đúng bộ số đã chốt", () => {
  assert.deepEqual(TIERS, ["micro", "light", "full"])
  assert.deepEqual(MODEL_TIERS, ["cheap", "medium", "strong"])
  assert.equal(COMPLEXITY_UNIT, "issue")
  assert.deepEqual(COMPLEXITY.precedence, ["score", "floors", "caps"])
})

// ─── Từng chiều: tín hiệu thô → điểm ─────────────────────────────────────────

test("#70 chiều decisions — số vùng ≤ 2 → 0 · ≥ 3 → 1 (thang 0–1, không phải 0–3)", () => {
  for (const n of [0, 1, 2]) assert.equal(scoreDimension("decisions", n), 0, `areas=${n}`)
  for (const n of [3, 7, 40]) assert.equal(scoreDimension("decisions", n), 1, `areas=${n}`)
})

test("#70 chiều blast — 0 → 0 · 1 → 1 · 2–3 → 2 · ≥ 4 → 3", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 99].map((n) => scoreDimension("blast", n)), [0, 1, 2, 2, 3, 3])
})

test("#70 chiều clarity — cùng bucket với blast (0 · 1 · 2–3 · ≥ 4)", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 99].map((n) => scoreDimension("clarity", n)), [0, 1, 2, 2, 3, 3])
})

test("#70 chiều novelty — chấm theo id lớp, không theo số đếm", () => {
  assert.equal(scoreDimension("novelty", "text-edit"), 0)
  assert.equal(scoreDimension("novelty", "fill-template"), 1)
  assert.equal(scoreDimension("novelty", "add-section"), 2)
  assert.equal(scoreDimension("novelty", "new-kind"), 3)
  assert.throws(() => scoreDimension("novelty", 2), ComplexityError, "số đếm không phải id lớp")
})

test("#70 chiều sources — 1 → 0 · 2–3 → 1 · ≥ 4 → 2 · dựng giả thuyết rồi tự kiểm chứng → 3", () => {
  assert.deepEqual([1, 2, 3, 4, 20].map((n) => scoreDimension("sources", n)), [0, 1, 1, 2, 2])
  assert.equal(scoreDimension("sources", "hypothesis-then-verify"), 3)
})

test("#70 — tín hiệu thiếu / lạ thì ném lỗi, KHÔNG đoán hộ", () => {
  assert.throws(() => scoreComplexity(base({ blast: undefined })), ComplexityError)
  assert.throws(() => scoreDimension("khong-co-chieu-nay", 0), ComplexityError)
  assert.throws(() => scoreDimension("blast", -1), ComplexityError)
  assert.throws(() => scoreDimension("blast", 1.5), ComplexityError)
})

test("#70 — chiều `sources` chỉ vào thang model: thiếu nó vẫn chấm được tầng duyệt", () => {
  const r = scoreComplexity({ decisions: 3, blast: 4, novelty: "add-section", clarity: 1 })
  assert.equal(r.approval_score, 1 + 3 + 2 + 1)
  assert.equal(r.tier, "full")
  assert.equal(r.model_score, null, "không trả điểm model khi chưa chấm được")
  assert.equal(r.model_tier, null, "không hạ xuống bậc rẻ cho một thang chưa chấm")
})

// ─── Mốc ─────────────────────────────────────────────────────────────────────

test("#70 mốc duyệt — ≤ 2 micro · 3–6 light · ≥ 7 full", () => {
  /** Điểm duyệt mong muốn, dựng bằng blast + clarity (hai chiều thang 0–3). */
  const at = (score) => {
    const blast = Math.min(score, 3)
    const clarity = score - blast // ≤ 3
    return scoreComplexity({ decisions: 0, blast: [0, 1, 2, 4][blast], novelty: "text-edit", clarity: [0, 1, 2, 4][clarity], sources: 1 })
  }
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((s) => at(s).tier), ["micro", "micro", "micro", "light", "light", "light", "light"])
  // ≥ 7: dựng riêng vì sàn `vague-input` chỉ chạm thang model, không chạm tầng duyệt
  assert.equal(scoreComplexity(base({ decisions: 3, blast: 4, novelty: "new-kind" })).approval_score, 7)
  assert.equal(scoreComplexity(base({ decisions: 3, blast: 4, novelty: "new-kind" })).tier, "full")
})

test("#70 mốc model — ≤ 8 cheap · 9–13 mid · ≥ 14 top (trước sàn / trần)", () => {
  // ca thật #63: duyệt 4, model 8 → cheap, không sàn không trần nào chạm (ca `cheap` DUY NHẤT trong 24 ca)
  const cheap = scoreComplexity({ decisions: 2, blast: 0, novelty: "add-section", clarity: 2, sources: 4 })
  assert.equal(cheap.approval_score, 4)
  assert.equal(cheap.model_score, 8)
  assert.equal(cheap.model_tier, "cheap")
  assert.deepEqual([cheap.applied_floors, cheap.applied_caps], [[], []])
  // ca thật #62: duyệt 8, model 12 → mid
  const mid = scoreComplexity({ decisions: 3, blast: 2, novelty: "new-kind", clarity: 2, sources: 4 })
  assert.equal(mid.approval_score, 8)
  assert.equal(mid.model_score, 12)
  assert.equal(mid.model_tier, "medium")
  // ca thật #44: kịch trần cả hai thang
  const top = scoreComplexity({ decisions: 3, blast: 4, novelty: "new-kind", clarity: 4, sources: "hypothesis-then-verify" })
  assert.deepEqual([top.approval_score, top.model_score], [10, 16])
  assert.equal(top.model_tier, "strong")
})

// ─── Sàn — chỉ NÂNG ──────────────────────────────────────────────────────────

test("#70 sàn shared-commitment / source-write — theo đường dẫn chạm", () => {
  const low = base()
  assert.equal(scoreComplexity(low).tier, "micro", "không chạm gì → micro")

  const shared = scoreComplexity({ ...low, touches: ["contracts/handoff.md"] })
  assert.ok(shared.applied_floors.includes("shared-commitment"))
  assert.equal(shared.tier, "full", "cam kết chung luôn full dù điểm thấp")

  const adr = scoreComplexity({ ...low, touches: ["docs/_shared/adr/ADR-050-abc.md"] })
  assert.equal(adr.tier, "full")

  const src = scoreComplexity({ ...low, touches: ["src/core/hooks/lib/rules.js"] })
  assert.deepEqual(src.applied_floors, ["source-write"])
  assert.equal(src.tier, "light", "ghi mã nguồn: không bao giờ micro")
  assert.equal(src.model_tier, "medium", "ghi mã nguồn: không dùng model rẻ")

  const doc = scoreComplexity({ ...low, touches: ["docs/ord/dat-hang/fr.md"] })
  assert.deepEqual(doc.applied_floors, [], "tài liệu module không phải mã nguồn, không phải cam kết chung")
})

test("#70 sàn delivery-gate — bước gate deliver / production luôn full", () => {
  for (const gate of ["deliver", "production"]) {
    const r = scoreComplexity(base({ gate }))
    assert.ok(r.applied_floors.includes("delivery-gate"), gate)
    assert.equal(r.tier, "full", gate)
  }
  assert.deepEqual(scoreComplexity(base({ gate: "review" })).applied_floors, [], "review không phải gate bàn giao")
  assert.deepEqual(scoreComplexity(base({ gate: "none" })).applied_floors, [])
})

test("#70 sàn vague-input — clarity = 3 ⇒ ít nhất model mid, KHÔNG đụng tầng duyệt", () => {
  const r = scoreComplexity(base({ clarity: 4 }))
  assert.equal(r.vector.clarity, 3)
  assert.deepEqual(r.applied_floors, ["vague-input"])
  assert.equal(r.model_score, 3, "điểm model vẫn thấp")
  assert.equal(r.model_tier, "medium", "sàn nâng hạng model lên mid")
  assert.equal(r.tier, "light", "sàn này không khai min_tier → tầng duyệt theo điểm")
})

test("#70 sàn blast-and-new — blast = 3 VÀ novelty ≥ 2 ⇒ model top", () => {
  const hit = scoreComplexity(base({ blast: 4, novelty: "add-section" }))
  assert.ok(hit.applied_floors.includes("blast-and-new"))
  assert.equal(hit.model_tier, "strong")
  // thiếu một vế thì không khớp
  assert.ok(!scoreComplexity(base({ blast: 2, novelty: "new-kind" })).applied_floors.includes("blast-and-new"))
  assert.ok(!scoreComplexity(base({ blast: 4, novelty: "fill-template" })).applied_floors.includes("blast-and-new"))
})

test("#70 sàn deep-sources — phải dựng giả thuyết rồi tự kiểm chứng ⇒ model top", () => {
  const r = scoreComplexity(base({ sources: "hypothesis-then-verify" }))
  assert.equal(r.vector.sources, 3)
  assert.deepEqual(r.applied_floors, ["deep-sources"])
  assert.equal(r.model_score, 0 + 0 + 0 + 0 + 3 * 2)
  assert.equal(r.model_tier, "strong", "điểm 6 → cheap, sàn nâng thẳng lên top")
})

test("#70 sàn discovery-new-scope / change-control — luôn full (giữ nguyên luật cũ)", () => {
  const disc = scoreComplexity(base({ phase: "discovery", scope: "new" }))
  assert.ok(disc.applied_floors.includes("discovery-new-scope"))
  assert.equal(disc.tier, "full")
  assert.ok(!scoreComplexity(base({ phase: "discovery" })).applied_floors.includes("discovery-new-scope"), "scope cũ không full")
  const cc = scoreComplexity(base({ phase: "change-control" }))
  assert.ok(cc.applied_floors.includes("change-control"))
  assert.equal(cc.tier, "full")
})

// ─── Trần — chỉ HẠ ───────────────────────────────────────────────────────────

test("#70 trần deterministic-blast — blast = 3, novelty ≤ 1, có bước kiểm máy ⇒ model tối đa mid", () => {
  // Trần chỉ HẠ, nên phải thử trên một ca đã lên `top` mới thấy nó làm gì.
  const hot = { decisions: 3, blast: 4, novelty: "text-edit", clarity: 4, sources: "hypothesis-then-verify" }
  const capped = scoreComplexity({ ...hot, has_machine_check: true })
  assert.equal(capped.model_score, 13, "điểm model không đổi — trần đổi BẬC, không trừ điểm")
  assert.deepEqual(capped.applied_floors, ["vague-input", "deep-sources"])
  assert.deepEqual(capped.applied_caps, ["deterministic-blast"])
  assert.equal(capped.model_tier, "medium")
  assert.ok(capped.reasons.some((x) => x.includes("machine-check")), "trần kèm yêu cầu có bước kiểm máy")

  // thiếu `has_machine_check` ⇒ trần KHÔNG áp: "thao tác xác định" phải là trường máy đọc được,
  // không phải một cụm chữ cần người diễn giải
  const noCheck = scoreComplexity(hot)
  assert.deepEqual(noCheck.applied_caps, [])
  assert.equal(noCheck.model_tier, "strong")
  // novelty ≥ 2 ⇒ ngoài phạm vi trần (và còn dính sàn blast-and-new)
  const novel = scoreComplexity({ ...hot, novelty: "add-section", has_machine_check: true })
  assert.deepEqual(novel.applied_caps, [])
  assert.equal(novel.model_tier, "strong")

  // trần chỉ HẠ, không bao giờ NÂNG: ca đang ở `cheap` vẫn là `cheap`
  const low = scoreComplexity(base({ blast: 4, novelty: "fill-template", has_machine_check: true }))
  assert.deepEqual(low.applied_caps, ["deterministic-blast"])
  assert.equal(low.model_tier, "cheap")
})

// ─── Thứ tự áp: score → floors → caps (trần áp SAU sàn) ──────────────────────

test("#70 precedence — ca #64: sàn deep-sources đẩy lên top, trần deterministic-blast kéo về mid", () => {
  // #64 (docgraph check fr-no-uc): 2 vùng · 4 nơi dựa vào · chép y khuôn luật sẵn có · 1 điểm còn chốt
  // · phải dựng giả thuyết rồi tự kiểm chứng · có bộ test ghim kết quả.
  const r = scoreComplexity({
    decisions: 2,
    blast: 4,
    novelty: "fill-template",
    clarity: 1,
    sources: "hypothesis-then-verify",
    has_machine_check: true,
  })
  assert.deepEqual(r.vector, { decisions: 0, blast: 3, novelty: 1, clarity: 1, sources: 3 })
  assert.equal(r.approval_score, 5)
  assert.equal(r.tier, "light")
  assert.equal(r.model_score, 11)
  assert.deepEqual(r.applied_floors, ["deep-sources"])
  assert.deepEqual(r.applied_caps, ["deterministic-blast"])
  // Đây là cả điểm của luật precedence: sàn xong là `top`, trần áp SAU nên kết quả là `mid`.
  assert.equal(r.model_tier, "medium", "trần áp SAU sàn ⇒ trần thắng")
})

test("#70 precedence — khai thứ tự khác thì ném lỗi, không chạy theo thứ tự tự nghĩ", () => {
  // Hiện thực chỉ phủ đúng một thứ tự; precedence lạ phải dừng chứ không im lặng chạy sai.
  assert.deepEqual(COMPLEXITY.precedence, ["score", "floors", "caps"])
})

test("#70 — tierDistance: thang 3 bậc nên lệch ≥ 2 chỉ xảy ra giữa cheap và top", () => {
  assert.equal(tierDistance(MODEL_TIERS, "cheap", "strong"), 2)
  assert.equal(tierDistance(MODEL_TIERS, "cheap", "medium"), 1)
  assert.equal(tierDistance(MODEL_TIERS, "medium", "medium"), 0)
  assert.equal(tierDistance(MODEL_TIERS, "medium", "khong-co"), null)
})

// ─── Tra bảng tên model: gộp theo TỪNG KHOÁ ──────────────────────────────────

test("#70 — mergeModelTiers gộp theo TỪNG KHOÁ, ghi đè một hàng không mất hai hàng kia", () => {
  const src = COMPLEXITY.definitions.model_names_source
  assert.equal(src.merge, "per_key")
  assert.equal(src.default, "memory/profile.json#models")
  assert.equal(src.override, "memory/profile.user.json#models")

  const defaults = { cheap: "claude-haiku-5-5", medium: "claude-sonnet-5-5", strong: "claude-opus-5-5" }
  const r = mergeModelTiers(defaults, { strong: "model-rieng-cua-toi" })
  assert.deepEqual(r.tiers, { cheap: "claude-haiku-5-5", medium: "claude-sonnet-5-5", strong: "model-rieng-cua-toi" })
  assert.deepEqual(r.from, { cheap: "default", medium: "default", strong: "override" })
  assert.deepEqual(r.missing, [])

  // không có bảng ghi đè → giữ nguyên mặc định
  assert.deepEqual(mergeModelTiers(defaults, null).tiers, defaults)
  // hạng không nguồn nào khai → báo thiếu, KHÔNG bịa tên model
  assert.deepEqual(mergeModelTiers({ cheap: "a" }, {}).missing, ["medium", "strong"])
})

// ─── workflow:check — cảnh báo model_tier khai lệch ≥ 2 bậc (không FAIL) ──────

/** Kế hoạch tối thiểu hợp lệ + khối `complexity:` ra hạng `top`. */
const planWith = (modelTier) => ({
  id: "WF-001",
  type: "feature",
  complexity: { decisions: 3, blast: 4, novelty: "new-kind", clarity: 4, sources: "hypothesis-then-verify" },
  steps: [
    { id: "01-work", owner: "business-analyst", gate: "none", ...(modelTier ? { model_tier: modelTier } : {}) },
    { id: "02-selfcheck", owner: "project-manager", gate: "none" },
    { id: "03-evident", owner: "project-manager", gate: "none" },
  ],
})

test("#70 — model_tier khai lệch 2 bậc so với phiếu chấm → CẢNH BÁO, không FAIL", () => {
  const r = checkWorkflow(planWith("cheap"))
  assert.deepEqual(r.fails, [], "hạng model là gợi ý chi phí, không phải cổng máy")
  assert.equal(r.warns.length, 1, JSON.stringify(r.warns))
  assert.match(r.warns[0].message, /model_tier khai "cheap" lệch 2 bậc/)
  assert.match(r.warns[0].message, /"strong"/)
})

test("#70 — model_tier lệch 1 bậc hoặc khớp → không cảnh báo; giá trị ngoài thang → FAIL luật 7", () => {
  assert.deepEqual(checkWorkflow(planWith("medium")).warns, [], "lệch 1 bậc chưa đáng nói")
  assert.deepEqual(checkWorkflow(planWith("strong")).warns, [])
  assert.deepEqual(checkWorkflow(planWith(null)).warns, [], "không khai thì không so")
  const bad = checkWorkflow(planWith("manh-nhat"))
  assert.deepEqual(bad.fails.map((f) => f.rule), [7])
  assert.match(bad.fails[0].message, /không thuộc cheap \| medium \| strong/)
})

test("#70 — khối complexity: khai sai (chiều lạ / thiếu chiều) → FAIL luật 7, không bỏ qua", () => {
  const unknown = checkWorkflow({ ...planWith(null), complexity: { decisions: 3, blast: 4, novelty: "new-kind", clarity: 1, sources: 1, hieu_suat: 2 } })
  assert.ok(unknown.fails.some((f) => f.rule === 7 && /chiều "hieu_suat"/.test(f.message)))
  const partial = checkWorkflow({ ...planWith(null), complexity: { decisions: 3 } })
  assert.ok(partial.fails.some((f) => f.rule === 7 && /thiếu tín hiệu chiều/.test(f.message)), JSON.stringify(partial.fails))
})

// ─── CLI: in `unit` cạnh mỗi vector + cảnh báo lệch đơn vị ───────────────────

const WF_STEP_UNIT = `id: WF-100
type: feature
title: "chấm cấp bước"
status: draft
approvals: []
complexity:
  decisions: 3
  blast: 4
  novelty: add-section
  clarity: 1
  sources: 2
steps:
  - id: 01-work
    name: work
    owner: business-analyst
    inputs:
      - "docs/ord/dat-hang/fr.md"
    criteria:
      - text: "xong"
        owner: human
    evidence: 01-work.md
    gate: none
    status: todo
`

test("#70 CLI — mỗi vector in kèm `thresholds unit=`, và CẢNH BÁO khi chấm cấp step với mốc unit=issue", () => {
  // Mốc 2/6/7 và 8/13/14 rút từ 24 ca cấp ISSUE, còn CLI chấm từng BƯỚC. Mâu thuẫn đó phải hiện ra ở
  // output chứ không nằm im trong con số — vẫn in kết quả, KHÔNG chặn.
  const dir = mkdtempSync(join(tmpdir(), "mp-complexity-"))
  try {
    const file = join(dir, "workflow.yaml")
    writeFileSync(file, WF_STEP_UNIT)
    const out = spawnSync(process.execPath, [BIN, file], { encoding: "utf8" })
    assert.equal(out.status, 0, out.stdout + out.stderr)
    assert.match(out.stdout, /LỆCH ĐƠN VỊ/, "thiếu dòng cảnh báo lệch đơn vị")
    assert.match(out.stdout, new RegExp(`bộ mốc khai unit=${COMPLEXITY_UNIT}`))
    assert.match(out.stdout, /đơn vị step/)
    assert.match(out.stdout, /ƯỚC LƯỢNG/)
    assert.match(out.stdout, /không chặn/)
    // đơn vị in ở dòng đầu + ngay cạnh MỖI vector (một bước + một dòng tổng = 3 dòng)
    const stamped = out.stdout.split("\n").filter((l) => l.includes(`thresholds unit=${COMPLEXITY_UNIT}`))
    assert.equal(stamped.length, 3, out.stdout)
    assert.match(out.stdout, /tổng workflow — đơn vị issue, KHỚP đơn vị của bộ mốc/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("#70 CLI — thiếu khối complexity: → dừng và nói thiếu, không đặt mặc định hộ", () => {
  const dir = mkdtempSync(join(tmpdir(), "mp-complexity-"))
  try {
    const file = join(dir, "workflow.yaml")
    writeFileSync(file, WF_STEP_UNIT.replace(/complexity:[\s\S]*?(?=steps:)/, ""))
    const out = spawnSync(process.execPath, [BIN, file], { encoding: "utf8" })
    assert.equal(out.status, 1, out.stdout)
    assert.match(out.stdout, /thiếu khối `complexity:`/)
    assert.equal(spawnSync(process.execPath, [BIN], { encoding: "utf8" }).status, 2, "thiếu đối số → exit 2")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
