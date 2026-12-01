/**
 * Golden test — checkAutoRouting(prompt, filePaths, opts) @ beforeSubmitPrompt
 *
 * Trả về:
 *   { action: "allow" }
 *   { action: "enrich", phase, prefix, context }
 *   { action: "block", message }
 *
 * Nguồn hành vi: install/cursor/hooks/minipower-auto-routing.py (289 dòng — bản trưởng thành nhất)
 * Đối chiếu:     .ps1 (191 dòng, bản dựng lại) và opencode/plugins/lib/auto-routing.ts (207 dòng)
 * SSOT map: rules.json phase_by_doc + doc_paths (đường dẫn → DOC) + lá trong auto-routing.js (ADR-039 QĐ-6)
 *
 * Khác biệt API so với .py (cố ý):
 *   - .py trả prompt đã ghép sẵn; ở đây trả `prefix` + để caller ghép (theo bản .ts).
 *     Lý do: caller mỗi nền tảng ghép khác nhau (Cursor updated_input, OpenCode prependText).
 *   - `opts.root` thay cho đọc thẳng process.env.MINIPOWER_ROOT → test không cần global state.
 *     Mặc định vẫn là env, rồi tới thư mục `src/core` cạnh file hook.
 */

import test from "node:test"
import assert from "node:assert/strict"

import { checkAutoRouting } from "../lib/auto-routing.js"
import { DOC_PATHS, PHASE_BY_DOC } from "../lib/rules.js"
import { tmpdir } from "node:os"
import { join } from "node:path"

const ROOT = "ai-skills/sdlc"
const opts = { root: ROOT }
const route = (prompt, filePaths = []) => checkAutoRouting(prompt, filePaths, opts)

test("auto-routing: cho qua sớm", async (t) => {
  await t.test("prompt rỗng, không file", () => {
    assert.equal(route("").action, "allow")
    assert.equal(route("   ").action, "allow")
  })

  await t.test("BYPASS thắng mọi luật", () => {
    assert.equal(route("BYPASS sửa DOC-06").action, "allow")
    assert.equal(route("BYPASS review DOC-06 và DOC-08").action, "allow") // kể cả case multi-phase
  })

  await t.test("prompt không nhắc DOC nào, không khớp intent", () => {
    assert.equal(route("tóm tắt cuộc họp hôm qua cho tôi").action, "allow")
  })

  await t.test("số DOC không có trong map → bỏ qua", () => {
    assert.equal(route("sửa DOC-99").action, "allow")
    assert.equal(route("sửa DOC-00").action, "allow")
  })
})

test("auto-routing: map DOC → phase (rules.json phase_by_doc)", async (t) => {
  const MAP = [
    ["DOC-01", "discovery"],
    ["DOC-02", "discovery"],
    ["DOC-03", "discovery"],
    ["DOC-04", "requirements"],
    ["DOC-05", "requirements"],
    ["DOC-06", "requirements"],
    ["DOC-07", "requirements"],
    ["DOC-08", "architecture"],
    ["DOC-09", "architecture"],
    ["DOC-10", "architecture"],
    ["DOC-11", "architecture"],
    ["DOC-12", "architecture"],
    ["DOC-13", "requirements"], // bẫy: nằm ngoài dải 04–07 nhưng vẫn là requirements (NFR)
    ["DOC-14", "planning"],
    ["DOC-15", "planning"],
    ["DOC-16", "delivery"], // DOC-16 sống trong module (docs/{module}/*/tc.md) nhưng phase là delivery
    ["DOC-17", "delivery"],
    ["DOC-18", "change-control"],
  ]

  for (const [doc, phase] of MAP) {
    await t.test(`${doc} → ${phase}`, () => {
      const r = route(`sửa ${doc}`)
      assert.equal(r.action, "enrich")
      assert.equal(r.phase, phase)
    })
  }
})

test("auto-routing: ENRICH — một phase, prompt chưa khai Phase", async (t) => {
  await t.test("default root là core cạnh hook → lá ở src/skills/ (ADR-047)", () => {
    const prev = process.env.MINIPOWER_ROOT
    delete process.env.MINIPOWER_ROOT
    try {
      const r = checkAutoRouting("sửa DOC-06", [])
      assert.equal(r.action, "enrich")
      assert.match(r.prefix, /^\/minipower-router$/m)
      assert.match(r.prefix, /[/\\]src\/skills\/minipower-analyze-srs\/SKILL\.md$/m)
    } finally {
      if (prev === undefined) delete process.env.MINIPOWER_ROOT
      else process.env.MINIPOWER_ROOT = prev
    }
  })

  await t.test("chèn đủ /minipower + Phase + @skill", () => {
    const r = route("sửa DOC-06")
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "requirements")
    assert.match(r.prefix, /^\/minipower-router$/m)
    assert.match(r.prefix, /^Phase: requirements$/m)
    assert.match(
      r.prefix,
      /^@ai-skills\/skills\/minipower-analyze-srs\/SKILL\.md$/m,
    )
  })

  await t.test("không chèn lại /minipower nếu prompt đã có", () => {
    const r = route("/minipower-router sửa DOC-06")
    assert.equal(r.action, "enrich")
    assert.doesNotMatch(r.prefix, /^\/minipower-router$/m)
    assert.match(r.prefix, /^Phase: requirements$/m)
  })

  await t.test("không chèn lại @skill nếu prompt đã có", () => {
    const r = route(
      "sửa DOC-06 @ai-skills/skills/minipower-analyze-srs/SKILL.md",
    )
    assert.equal(r.action, "enrich")
    assert.doesNotMatch(r.prefix, /SKILL\.md/)
  })

  await t.test("context nhắc token-guard: one slice", () => {
    const r = route("sửa DOC-06")
    assert.match(r.context, /Phase: requirements/)
    assert.match(r.context, /token-guard|one slice/i)
  })

  await t.test("[N2] context có State + Role theo phase", () => {
    const r = route("sửa DOC-08") // architecture → Design / solution-architect
    assert.match(r.context, /State: Design/)
    assert.match(r.context, /Role: solution-architect/)
  })

  await t.test("opts.root đổi được đường dẫn skill", () => {
    const r = checkAutoRouting("sửa DOC-06", [], { root: "custom/mp" })
    assert.match(r.prefix, /^@custom\/mp\/skills\/requirements\/SKILL\.md$/m)
  })

  await t.test("root có dấu / thừa ở cuối → cắt bỏ", () => {
    const r = checkAutoRouting("sửa DOC-06", [], { root: "custom/mp/" })
    assert.match(r.prefix, /^@custom\/mp\/skills\/requirements\/SKILL\.md$/m)
  })
})

test("auto-routing: lá thật planning / delivery / change-control (ADR-039 QĐ-6)", async (t) => {
  await t.test("DOC-14 → plan-project", () => {
    const r = route("sửa DOC-14")
    assert.match(r.prefix, /^@ai-skills\/skills\/minipower-plan-project\/SKILL\.md$/m)
    assert.doesNotMatch(r.prefix, /skills\/planning\//)
  })

  await t.test("DOC-16 → test-strategy", () => {
    const r = route("sửa DOC-16")
    assert.match(r.prefix, /^@ai-skills\/skills\/minipower-test-strategy\/SKILL\.md$/m)
    assert.doesNotMatch(r.prefix, /skills\/delivery\//)
  })

  await t.test("DOC-17 → ops-deploy", () => {
    const r = route("sửa DOC-17")
    assert.match(r.prefix, /^@ai-skills\/skills\/minipower-ops-deploy\/SKILL\.md$/m)
    assert.doesNotMatch(r.prefix, /skills\/delivery\//)
  })

  await t.test("DOC-18 → analyze-cr", () => {
    const r = route("sửa DOC-18")
    assert.match(r.prefix, /^@ai-skills\/skills\/minipower-analyze-cr\/SKILL\.md$/m)
    assert.doesNotMatch(r.prefix, /skills\/change-control\//)
  })

  await t.test("DOC-16 và DOC-17 cùng phase → cả hai lá", () => {
    const r = route("sửa DOC-16 và DOC-17")
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "delivery")
    assert.match(r.prefix, /minipower-test-strategy\/SKILL\.md/)
    assert.match(r.prefix, /minipower-ops-deploy\/SKILL\.md/)
  })
})

test("auto-routing: nhận dạng tham chiếu DOC", async (t) => {
  await t.test("tên file đầy đủ trong prompt", () => {
    const r = route("sửa DOC-06-srs.md")
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "requirements")
  })

  await t.test("nhắc trần DOC-06", () => {
    assert.equal(route("sửa DOC-06").phase, "requirements")
  })

  await t.test("không phân biệt hoa thường + separator khoảng trắng [FIX-8]", () => {
    assert.equal(route("doc-16 và doc-04 có trong tài liệu ko?").action, "block")
    assert.equal(route("doc 16 và doc 04 có trong tài liệu ko?").action, "block")
    assert.equal(route("DOC 16 và DOC 4 có trong tài liệu ko?").action, "block")
    const r = route("doc 16 và doc 04 có trong tài liệu ko?")
    assert.match(r.message, /delivery/)
    assert.match(r.message, /requirements/)
  })

  await t.test("DOC 4 (1 chữ số) chuẩn hoá thành 04 [FIX-8]", () => {
    const r = route("sửa doc 4")
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "requirements")
  })

  await t.test("DOC-06-srs.md KHÔNG bị đếm hai lần (dedup theo số DOC)", () => {
    const r = route("sửa DOC-06 trong DOC-06-srs.md")
    assert.equal(r.action, "enrich") // nếu đếm 2 lần vẫn 1 phase → vẫn enrich; kiểm tra không block
    assert.equal(r.phase, "requirements")
  })

  await t.test("attachment filePaths", () => {
    const r = route("sửa giúp", ["docs/billing/dat-hang/fr.md"])
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "requirements")
  })

  await t.test("attachment dấu Windows", () => {
    const r = route("sửa giúp", ["docs\\billing\\dat-hang\\fr.md"])
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "requirements")
  })

  await t.test("@ file DOC được chèn vào prefix (chỉ khi là đường dẫn)", () => {
    const r = route("sửa giúp", ["docs/billing/dat-hang/fr.md"])
    assert.match(r.prefix, /^@docs\/billing\/dat-hang\/fr\.md$/m)
  })

  await t.test("nhắc trần DOC-06 KHÔNG sinh dòng @DOC-06 (không phải path)", () => {
    // .py build_route_prefix: chỉ @ khi label khớp /[\/\\]DOC-\d{2}/
    const r = route("sửa DOC-06")
    assert.doesNotMatch(r.prefix, /^@DOC-06$/m)
  })

  await t.test("đường dẫn Windows được chuẩn hoá sang / trong prefix", () => {
    const r = route("sửa giúp", ["docs\\billing\\dat-hang\\fr.md"])
    assert.match(r.prefix, /^@docs\/billing\/dat-hang\/fr\.md$/m)
    assert.doesNotMatch(r.prefix, /\\/)
  })

  await t.test("không chèn lại @doc nếu prompt đã có", () => {
    const p = "sửa @docs/billing/dat-hang/fr.md"
    const r = route(p, ["docs/billing/dat-hang/fr.md"])
    const hits = (r.prefix.match(/dat-hang\/fr\.md/g) || []).length
    assert.equal(hits, 0)
  })
})

test("auto-routing: một phase + Phase: khai sẵn", async (t) => {
  await t.test("khớp → allow, không enrich", () => {
    assert.equal(route("Phase: requirements — sửa DOC-06").action, "allow")
  })

  await t.test("khớp, không phân biệt hoa thường", () => {
    assert.equal(route("phase: REQUIREMENTS — sửa DOC-06").action, "allow")
  })

  await t.test("xung đột → block", () => {
    const r = route("Phase: architecture — sửa DOC-06")
    assert.equal(r.action, "block")
    assert.match(r.message, /conflict|xung đột/i)
    assert.match(r.message, /architecture/)
    assert.match(r.message, /requirements/)
  })

  await t.test("thông điệp xung đột hướng dẫn cách sửa", () => {
    const r = route("Phase: architecture — sửa DOC-06")
    assert.match(r.message, /Phase: requirements/)
  })
})

test("auto-routing: BLOCK — nhiều phase", async (t) => {
  await t.test("hai DOC khác phase", () => {
    const r = route("review DOC-06 và DOC-08")
    assert.equal(r.action, "block")
    assert.match(r.message, /requirements/)
    assert.match(r.message, /architecture/)
  })

  await t.test("thông điệp gợi ý tách thành từng prompt 1 phase", () => {
    const r = route("review DOC-06 và DOC-08")
    assert.match(r.message, /tách/i)
    assert.match(r.message, /1\) Phase: architecture/)
    assert.match(r.message, /2\) Phase: requirements/)
  })

  await t.test("phase liệt kê theo thứ tự alphabet (ổn định, không phụ thuộc thứ tự gặp)", () => {
    const a = route("review DOC-06 và DOC-08").message
    const b = route("review DOC-08 và DOC-06").message
    assert.equal(a, b)
  })

  await t.test("có Phase: khai sẵn → thêm ghi chú giữ lại file đúng phase", () => {
    const r = route("Phase: requirements — review DOC-06 và DOC-08")
    assert.equal(r.action, "block")
    assert.match(r.message, /Phase: requirements/)
  })

  await t.test("ba phase trở lên", () => {
    const r = route("review DOC-06, DOC-08, DOC-14")
    assert.equal(r.action, "block")
    assert.match(r.message, /requirements/)
    assert.match(r.message, /architecture/)
    assert.match(r.message, /planning/)
  })

  await t.test("cùng phase, nhiều DOC → KHÔNG block", () => {
    const r = route("review DOC-06 và DOC-07")
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "requirements")
  })

  await t.test("attachment + prompt khác phase → block", () => {
    const r = route("sửa DOC-08", ["docs/billing/dat-hang/fr.md"])
    assert.equal(r.action, "block")
  })
})

test("auto-routing: đầu vào không hợp lệ", async (t) => {
  await t.test("filePaths rỗng / null", () => {
    assert.equal(route("sửa DOC-06", []).action, "enrich")
    assert.equal(checkAutoRouting("sửa DOC-06", null, opts).action, "enrich")
    assert.equal(checkAutoRouting("sửa DOC-06", undefined, opts).action, "enrich")
  })

  await t.test("prompt null → allow, không ném lỗi", () => {
    assert.equal(checkAutoRouting(null, [], opts).action, "allow")
  })

  await t.test("filePaths có phần tử rỗng → bỏ qua", () => {
    const r = checkAutoRouting("sửa DOC-06", ["", "   ", null], opts)
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "requirements")
  })

  await t.test("file không phải DOC → bỏ qua", () => {
    const r = route("sửa giúp", ["src/auth.js", "README.md"])
    assert.equal(r.action, "allow")
  })
})

test("auto-routing: file cây docgraph → DOC qua rules.json doc_paths (ADR-047 đợt 3)", async (t) => {
  await t.test("mọi mẫu doc_paths → đúng phase của DOC đó (không bảng tay)", () => {
    for (const [doc, pattern] of Object.entries(DOC_PATHS)) {
      const sample = pattern.replace("{module}", "billing").replace("*", "dat-hang") + (pattern.endsWith("/") ? "01-muc.md" : "")
      const r = route("sửa giúp", [sample])
      assert.equal(r.action, "enrich", `DOC-${doc} ← ${sample}`)
      assert.equal(r.phase, PHASE_BY_DOC[doc], `DOC-${doc} ← ${sample}`)
    }
  })

  await t.test("đường dẫn trong prompt (@ file của Claude Code) → nhận phase, không chèn lại @", () => {
    const r = route("sửa @docs/_shared/brd/01-tom-tat.md cho gọn")
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "discovery")
    assert.doesNotMatch(r.prefix, /01-tom-tat\.md/)
  })

  await t.test("_index.md, đính kèm tuyệt đối trong gốc dự án → đưa về tương đối rồi nhận", () => {
    const proj = join(tmpdir(), "mp-ar-proj")
    const abs = join(proj, "docs", "_shared", "sad", "_index.md")
    const r = checkAutoRouting("sửa đầu mục", [abs], { ...opts, projectRoot: proj })
    assert.equal(r.phase, "architecture")
    assert.ok(r.prefix.split("\n").includes(`@${abs.replace(/\\/g, "/")}`), r.prefix)
    const outside = checkAutoRouting("sửa đầu mục", [join(tmpdir(), "khac", "docs", "_shared", "sad", "_index.md")], { ...opts, projectRoot: proj })
    assert.equal(outside.action, "allow", "file ngoài gốc dự án không phải tài liệu của dự án")
  })

  await t.test("không chặn oan: URL figma.com/design/…, design/ sâu trong code FE (neo đầu đường dẫn)", () => {
    const figma = "https://www.figma.com/design/AbC123xyz/Checkout?node-id=1-2"
    assert.equal(route(`Phase: architecture — vẽ luồng theo ${figma}`).action, "allow")
    assert.equal(route(`đối chiếu màn hình ${figma}`).action, "allow")
    const withSad = route(`cập nhật theo ${figma}`, ["docs/_shared/sad/01-tong-quan.md"])
    assert.equal(withSad.action, "enrich")
    assert.equal(withSad.phase, "architecture")
    const fe = route("sửa nút", ["frontend/src/design/button/Button.tsx", "docs/_shared/api/01-auth.md"])
    assert.equal(fe.action, "enrich")
    assert.equal(fe.phase, "architecture")
  })

  await t.test("folder bắt đầu bằng _ không phải module; file feature ngoài doc_paths → bỏ qua", () => {
    assert.equal(route("sửa giúp", ["docs/_template/feature/fr.md"]).action, "allow")
    assert.equal(route("sửa giúp", ["docs/billing/dat-hang/sad.md"]).action, "allow")
    assert.equal(route("sửa giúp", ["design/README.md"]).action, "allow")
  })

  await t.test("delivery theo đường dẫn → đúng lá (tc.md → test-strategy, deploy → ops-deploy)", () => {
    const tc = route("sửa giúp", ["docs/billing/dat-hang/tc.md"])
    assert.equal(tc.phase, "delivery")
    assert.match(tc.prefix, /minipower-test-strategy\/SKILL\.md/)
    assert.doesNotMatch(tc.prefix, /skills\/delivery\//)
    const dep = route("sửa giúp", ["docs/_shared/deploy/01-moi-truong.md"])
    assert.match(dep.prefix, /minipower-ops-deploy\/SKILL\.md/)
  })

  await t.test("hai file khác phase → block; DOC-NN trong prompt vẫn nhận cạnh file cây mới", () => {
    assert.equal(route("sửa giúp", ["docs/_shared/brd/01-a.md", "docs/billing/dat-hang/fr.md"]).action, "block")
    const r = route("sửa DOC-07", ["docs/billing/dat-hang/fr.md"])
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "requirements")
  })
})

// ────────────────────────────────────────────────────────────────
// Intent fallback (#23) — prompt không có DOC/file → keyword match
// ────────────────────────────────────────────────────────────────

test("auto-routing: intent fallback — một skill match", async (t) => {
  await t.test("keyword đơn → enrich + phase intent + gợi ý skill", () => {
    const r = route("thuộc module nào cái chức năng quản lý user")
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "intent")
    assert.match(r.context, /minipower-architecture-boundary/)
    assert.match(r.context, /minipower-router/)
  })

  await t.test("prefix chứa /minipower-router khi chưa có", () => {
    const r = route("thiết kế kiến trúc cho module Org")
    assert.equal(r.action, "enrich")
    assert.match(r.prefix, /\/minipower-router/)
  })

  await t.test("prompt đã có /minipower-router → prefix không chèn lại", () => {
    const r = route("/minipower-router thiết kế kiến trúc module Org")
    assert.equal(r.action, "enrich")
    assert.equal(r.prefix, "")
  })
})

test("auto-routing: intent fallback — ≥ 2 skills → PHỨC", async (t) => {
  await t.test("hai keyword khác skill → enrich + nhắc PHỨC + plan", () => {
    const r = route("viết FR cho module Org rồi review SAD")
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "intent")
    assert.match(r.context, /PHỨC/)
    assert.match(r.context, /minipower-router-plan/)
  })

  await t.test("từ nối chuỗi + 1 intent → PHỨC", () => {
    const r = route("thiết kế kiến trúc rồi deploy")
    assert.equal(r.action, "enrich")
    assert.match(r.context, /PHỨC/)
  })
})

test("auto-routing: intent fallback — DOC thắng intent", async (t) => {
  await t.test("DOC-06 + keyword kiến trúc → phase requirements (DOC thắng)", () => {
    const r = route("sửa DOC-06 thiết kế kiến trúc")
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "requirements")
  })

  await t.test("file path + keyword → phase từ file (DOC thắng)", () => {
    const r = route("thiết kế kiến trúc", ["docs/billing/dat-hang/fr.md"])
    assert.equal(r.action, "enrich")
    assert.equal(r.phase, "requirements")
  })
})

test("auto-routing: intent fallback — BYPASS + không intent", async (t) => {
  await t.test("BYPASS + intent → allow", () => {
    assert.equal(route("BYPASS thiết kế kiến trúc").action, "allow")
  })

  await t.test("prompt không khớp keyword → allow (không intent)", () => {
    assert.equal(route("giải thích cho tôi luồng authentication").action, "allow")
  })
})
