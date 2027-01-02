/**
 * Golden test — checkTokenGuard(prompt) @ beforeSubmitPrompt
 *
 * Trả về: { action: "allow" } | { action: "warn", message } | { action: "block", message }
 *
 * Nguồn hành vi: install/cursor/hooks/minipower-token-guard.sh (bản đầy đủ nhất)
 * Đối chiếu:     .ps1 và opencode/plugins/lib/token-guard.ts
 *
 * ⚠ Ba bản cài đặt hiện tại BẤT ĐỒNG. Test này encode hành vi ĐÚNG, không phải
 *   hành vi của một bản cụ thể. Case sửa lỗi được đánh dấu [FIX-n]:
 *
 *   [FIX-1] Động từ sửa: .ps1 dùng danh sách KHÔNG DẤU ('sua|cap nhat'), .sh/.ts
 *           dùng CÓ DẤU ('sửa|cập nhật') và thiếu 'update|write|edit'.
 *           → Bản JS phải nhận CẢ HAI (chuẩn hoá bỏ dấu trước khi match).
 *   [FIX-2] Dấu phân cách path: .ps1 chỉ match '/'; .sh/.ts match cả '\'.
 *           → Bản JS nhận cả hai trên mọi OS.
 *   [FIX-3] hasDoc: cả ba bản dùng /DOC-0[0-9]/ → DOC-10..DOC-18 KHÔNG BAO GIỜ
 *           tính là "đã khai DOC". Một nửa bộ tài liệu bị cảnh báo sai.
 *           → Bản JS dùng /DOC-\d{2}/.
 *   [FIX-4] 'module:' — .sh match chữ thường, .ps1 đòi 'Module:' hoa.
 *           → Bản JS không phân biệt hoa thường.
 *   [FIX-6] @docs / @docs/_shared: neo $ (chỉ cuối prompt) bỏ sót tag giữa
 *           câu. → Neo ranh giới tag (sau đó là khoảng trắng / dấu câu / EOS).
 *   [FIX-7] Cursor @ folder → attachments[].file_path, prompt có thể không còn
 *           chữ "@docs". → checkTokenGuard(prompt, filePaths).
 *
 * Cây docgraph (ADR-047 đợt 3): module = docs/<module>/ (không bắt đầu bằng _),
 * tài liệu dùng chung = docs/_shared/. Mẫu cây cũ 00–06 đã bỏ.
 *
 * Thứ tự quyết định (giữ nguyên từ .sh):
 *   rỗng → allow · bypass → allow · block(@thư mục)
 *   · warn(thiếu scope) · warn(quá rộng) · allow
 */

import test from "node:test"
import assert from "node:assert/strict"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { checkTokenGuard } from "../lib/token-guard.js"

const action = (prompt, filePaths) => checkTokenGuard(prompt, filePaths).action

test("token-guard: cho qua sớm", async (t) => {
  await t.test("prompt rỗng / chỉ khoảng trắng", () => {
    assert.equal(action(""), "allow")
    assert.equal(action("   \n  "), "allow")
  })

  await t.test("BYPASS thắng cả luật block", () => {
    assert.equal(action("BYPASS @docs/"), "allow")
  })
})

test("token-guard: BLOCK — @ cả thư mục", async (t) => {
  await t.test("@docs / @docs/ đứng một mình", () => {
    assert.equal(action("@docs/"), "block")
    assert.equal(action("@docs"), "block")
    assert.equal(action("xem giúp @docs/  "), "block") // khoảng trắng cuối vẫn tính
  })

  await t.test("@docs\\ — dấu Windows [FIX-2]", () => {
    assert.equal(action("@docs\\"), "block")
  })

  await t.test("@docs/_shared đứng một mình — cả bộ tài liệu dùng chung", () => {
    assert.equal(action("@docs/_shared/"), "block")
    assert.equal(action("@docs/_shared"), "block")
    assert.equal(action("@docs\\_shared\\"), "block") // [FIX-2]
  })

  await t.test("@docs / @docs/_shared giữa câu [FIX-6]", () => {
    assert.equal(action("@docs đang có những modules, features nào?"), "block")
    assert.equal(action("liệt kê giúp @docs/_shared nhé"), "block")
    assert.equal(action("xem @docs rồi tóm tắt"), "block")
    assert.equal(action("tóm tắt @docs/, rồi tiếp"), "block")
  })

  await t.test("KHÔNG block khi @ trỏ vào folder một tài liệu / module hoặc file cụ thể", () => {
    assert.equal(action("@docs/billing/invoice/fr.md"), "allow")
    assert.equal(action("Phase: requirements — sửa @docs/billing/invoice/fr.md giúp"), "allow")
    assert.equal(action("@docs/_shared/brd/03-muc-tieu-nghiep-vu.md"), "allow")
    assert.equal(action("@docs/_shared/brd/"), "allow")
  })

  await t.test("attachment folder docs/ · docs/_shared [FIX-7]", () => {
    // Cursor @ picker: prompt chỉ còn câu hỏi, path nằm trong attachments.
    assert.equal(action("đang có những modules, features nào?", ["/Volumes/proj/docs"]), "block")
    assert.equal(action("liệt kê tài liệu", ["docs/_shared/"]), "block")
    assert.equal(action("tóm tắt", ["/home/u/proj/docs"]), "block")
    assert.equal(action("tóm tắt", ["docs\\_shared"]), "block") // Windows
  })

  await t.test("attachment file cụ thể → không block folder [FIX-7]", () => {
    assert.equal(action("sửa giúp", ["docs/billing/invoice/fr.md"]), "allow")
    assert.equal(action("sửa giúp", ["/Volumes/proj/docs/billing/invoice/fr.md"]), "allow")
  })

  await t.test("thông điệp block gợi ý @ 1 file cụ thể theo cây mới", () => {
    const r = checkTokenGuard("@docs/")
    assert.equal(r.action, "block")
    assert.match(r.message, /@docs\/\{module\}\/\{feature\}\/fr\.md/)
  })
})

test("token-guard: WARN — thiếu scope", async (t) => {
  // Điều kiện warn: looksLikeMinipower && looksLikeEdit && !hasAtFile
  //                 && (!hasPhase || !hasDoc || !hasScopeTarget)

  await t.test("đủ scope (Phase + DOC + Module) → allow", () => {
    assert.equal(action("Phase: requirements — sửa DOC-06, Module: billing"), "allow")
  })

  await t.test("[FIX-3] DOC-10..DOC-18 phải tính là đã khai DOC", () => {
    // Cả 3 bản hiện tại: /DOC-0[0-9]/ → warn sai ở toàn bộ nhóm này.
    assert.equal(action("Phase: architecture — sửa DOC-12, Module: billing"), "allow")
    assert.equal(action("Phase: architecture — sửa DOC-10, Module: billing"), "allow")
    assert.equal(action("Phase: planning — sửa DOC-14, Module: billing"), "allow")
    assert.equal(action("Phase: delivery — sửa DOC-16, Module: billing"), "allow")
    assert.equal(action("Phase: change-control — sửa DOC-18, Module: billing"), "allow")
  })

  await t.test("DOC-01..DOC-09 vẫn tính (không được regress)", () => {
    assert.equal(action("Phase: discovery — sửa DOC-01, Module: billing"), "allow")
    assert.equal(action("Phase: requirements — sửa DOC-09, Module: billing"), "allow")
  })

  await t.test("thiếu Phase → warn", () => {
    assert.equal(action("minipower sửa DOC-06, Module: billing"), "warn")
  })

  await t.test("thiếu DOC → warn", () => {
    assert.equal(action("Phase: requirements — sửa mô tả, Module: billing"), "warn")
  })

  await t.test("thiếu Module / docs/_shared → warn", () => {
    assert.equal(action("Phase: requirements — sửa DOC-06"), "warn")
  })

  await t.test("[FIX-1] động từ sửa: cả có dấu lẫn không dấu, Việt lẫn Anh", () => {
    // .sh/.ts bỏ sót 'update|edit|write'; .ps1 bỏ sót toàn bộ chữ có dấu.
    for (const verb of ["sửa", "sua", "cập nhật", "cap nhat", "viết", "viet", "thêm", "them", "update", "edit", "write", "sync", "đồng bộ", "review"]) {
      assert.equal(action(`Phase: requirements — ${verb} DOC-06`), "warn", `động từ "${verb}" phải kích hoạt kiểm tra scope`)
    }
  })

  await t.test("prompt không phải hành động sửa → không warn", () => {
    // 'giải thích' không nằm trong danh sách động từ sửa.
    assert.equal(action("Phase: requirements — giải thích DOC-06 giúp tôi"), "allow")
  })

  await t.test("không liên quan minipower → không warn dù thiếu scope", () => {
    assert.equal(action("sửa hàm login trong auth.js"), "allow")
  })

  await t.test("có @ file đích → bỏ qua kiểm tra scope", () => {
    assert.equal(action("Phase: requirements — sửa @docs/billing/invoice/fr.md"), "allow")
    assert.equal(action("minipower sửa @docs/_shared/sad/04-cac-goc-nhin-kien-truc.md"), "allow")
  })

  await t.test("thông điệp warn nêu đúng 3 thứ cần thêm", () => {
    const r = checkTokenGuard("Phase: requirements — sửa DOC-06")
    assert.equal(r.action, "warn")
    assert.match(r.message, /Phase/)
    assert.match(r.message, /Module/)
    assert.match(r.message, /DOC-XX/)
    assert.match(r.message, /docs\/_shared/)
  })
})

test("token-guard: nhận dạng scope target", async (t) => {
  await t.test("Module: — không phân biệt hoa thường [FIX-4]", () => {
    assert.equal(action("Phase: requirements — sửa DOC-06, Module: billing"), "allow")
    assert.equal(action("Phase: requirements — sửa DOC-06, module: billing"), "allow")
    assert.equal(action("Phase: requirements — sửa DOC-06, MODULE: billing"), "allow")
  })

  await t.test("đường dẫn docs/{module}", () => {
    assert.equal(action("Phase: requirements — sửa DOC-06 trong docs/billing"), "allow")
    assert.equal(action("Phase: requirements — sửa DOC-06 trong docs\\billing"), "allow")
  })

  await t.test("folder đặc biệt bắt đầu bằng _ KHÔNG tính là module", () => {
    assert.equal(action("Phase: requirements — sửa DOC-06 trong docs/_template"), "warn")
    assert.equal(action("Phase: requirements — sửa DOC-06 trong docs/_governance"), "warn")
  })

  await t.test("file ngay dưới docs/ KHÔNG tính là module", () => {
    assert.equal(action("Phase: requirements — sửa DOC-06 trong docs/README.md"), "warn")
  })

  await t.test("module neo đầu đường dẫn tương đối gốc dự án — URL / docs/ sâu trong code KHÔNG tính (như prereq-gate 3.R)", () => {
    assert.equal(action("Phase: requirements — sửa DOC-06 theo https://nodejs.org/docs/latest/api/fs.html"), "warn")
    assert.equal(action("Phase: requirements — sửa DOC-06 trong frontend/src/docs/billing"), "warn")
    assert.equal(action("Phase: requirements — sửa DOC-06 theo @docs/billing/invoice"), "allow", "@ đường dẫn tương đối vẫn nhận")
    const root = join(tmpdir(), "mp-tg-root")
    const at = (files) => checkTokenGuard("minipower sửa DOC-06 Phase: requirements", files, { root }).action
    assert.equal(at([join(root, "docs", "billing")]), "allow", "attachment tuyệt đối trong gốc dự án")
    assert.equal(at([join(tmpdir(), "du-an-khac", "docs", "billing")]), "warn", "attachment ngoài gốc dự án")
  })

  await t.test("ID có prefix module (BIL-FR-012) tính là module", () => {
    assert.equal(action("Phase: requirements — sửa BIL-FR-012 trong DOC-06"), "allow")
    assert.equal(action("Phase: architecture — sửa PAY-ADR-003 trong DOC-09"), "allow")
  })

  await t.test("docs/_shared (tài liệu dùng chung) tính là scope target", () => {
    assert.equal(action("Phase: architecture — sửa DOC-08 trong docs/_shared/sad"), "allow")
    assert.equal(action("Phase: architecture — sửa DOC-08 @docs/_shared/sad/"), "allow")
  })

  await t.test("mẫu cây cũ không còn là scope target", () => {
    // nhắc tên cũ có chủ đích: cây 00–06 đã gỡ (ADR-047 đợt 3) — không được nhận diện nữa
    assert.equal(action("Phase: requirements — sửa DOC-06 trong 03-modules/billing"), "warn")
    assert.equal(action("Phase: architecture — sửa DOC-08 trong 04-platform"), "warn") // nhắc tên cũ có chủ đích: như dòng trên
  })
})

test("token-guard: WARN — prompt quá rộng", async (t) => {
  // Khai ĐỦ scope (Phase + Module: + DOC) để nhánh "thiếu scope" KHÔNG bắn,
  // cô lập đúng nhánh "quá rộng". Nếu không, warn thiếu-scope bắn trước → test pass nhầm lý do.
  await t.test("từ khoá độ rộng (đã đủ scope, chỉ còn nhánh breadth)", () => {
    for (const w of ["toàn bộ", "all modules", "sync everything", "đồng bộ hết", "review all"]) {
      const r = checkTokenGuard(`Phase: requirements — Module: billing, ${w} DOC-06`)
      assert.equal(r.action, "warn", `"${w}" phải cảnh báo quá rộng`)
      assert.match(r.message, /tách|token/i)
    }
  })

  await t.test("[FIX-1] từ khoá độ rộng không dấu", () => {
    assert.equal(action("Phase: requirements — Module: billing, toan bo DOC-06"), "warn")
    assert.equal(action("Phase: requirements — Module: billing, dong bo het DOC-06"), "warn")
  })

  await t.test("không phân biệt hoa thường", () => {
    assert.equal(action("Phase: requirements — Module: billing, REVIEW ALL DOC-06"), "warn")
  })
})

test("token-guard: MICRO — hạ cảnh báo scope (R2 / tầng)", async (t) => {
  const micro = (p) => checkTokenGuard(p)

  await t.test("typo không khai scope → allow tier micro (không warn)", () => {
    const r = micro('/minipower sửa typo "khách hàn" trong DOC-06')
    assert.equal(r.action, "allow")
    assert.equal(r.tier, "micro")
    assert.match(r.note, /micro/i)
  })

  await t.test("format bảng → micro", () => {
    assert.equal(micro("/minipower format lại bảng FR trong DOC-06").tier, "micro")
  })

  await t.test("đổi version metadata → micro", () => {
    assert.equal(micro("minipower đổi version 0.1 sang 0.2 header DOC-08").tier, "micro")
  })

  await t.test("không dấu cũng nhận (chuẩn hoá)", () => {
    assert.equal(micro("/minipower sua typo trong DOC-06").tier, "micro")
  })

  await t.test("thiếu tín hiệu micro (thêm requirement) → KHÔNG micro, vẫn theo luồng thường", () => {
    // 'thêm requirement' là light — phải cảnh báo thiếu scope như cũ, không được nuốt.
    const r = micro("/minipower thêm requirement đăng nhập SSO vào DOC-06")
    assert.notEqual(r.tier, "micro")
    assert.equal(r.action, "warn")
  })

  await t.test("micro NHƯNG breadth → KHÔNG micro", () => {
    assert.notEqual(micro("minipower sửa typo toàn bộ module DOC-06").tier, "micro")
  })

  await t.test("micro NHƯNG đổi kiến trúc → KHÔNG micro", () => {
    assert.notEqual(micro("minipower format DOC-08 rồi đổi kiến trúc sang message queue").tier, "micro")
  })

  // #70 — ĐÃ GỠ phép đếm độ dài prompt: độ dài câu yêu cầu không phải đặc tính công việc (issue mô tả
  // kỹ một lỗi 1 dòng từng bị đẩy lên full). Prompt dài mà tín hiệu vẫn là sửa bề mặt ⇒ vẫn micro.
  await t.test("prompt dài > 20 từ vẫn micro — độ dài prompt không còn là căn cứ phân tầng (#70)", () => {
    const long = "minipower " + "sửa typo " + Array.from({ length: 25 }, (_, i) => `từ${i}`).join(" ")
    assert.equal(micro(long).tier, "micro")
  })

  await t.test("note nói rõ đây là ước lượng, chốt lại sau khi có kế hoạch (#70)", () => {
    const r = micro('/minipower sửa typo "khách hàn" trong DOC-06')
    assert.match(r.note, /ƯỚC LƯỢNG/)
    assert.match(r.note, /chốt lại sau khi có kế hoạch/)
    assert.match(r.note, /complexity/)
  })

  await t.test("đủ scope + micro signal → vẫn allow (không đổi hành vi tốt)", () => {
    const r = micro("Phase: requirements — Module: billing, sửa typo DOC-06")
    assert.equal(r.action, "allow")
  })
})

test("token-guard: block ưu tiên hơn warn", async (t) => {
  await t.test("prompt vừa quá rộng vừa @ thư mục → block", () => {
    assert.equal(action("review toàn bộ @docs/"), "block")
  })
})

test("token-guard: đầu vào không hợp lệ", async (t) => {
  await t.test("null / undefined → allow, không ném lỗi", () => {
    assert.equal(action(null), "allow")
    assert.equal(action(undefined), "allow")
  })
})
