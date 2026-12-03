/**
 * Golden test — checkTriageGate(prompt) @ UserPromptSubmit (#23).
 *
 * Chạy sau auto-routing. Chèn context nhắc triage khi có intent nhưng chưa phân tầng.
 * Gate mềm — enrich (không block). BYPASS thoát được.
 */

import test from "node:test"
import assert from "node:assert/strict"

import { checkTriageGate, isExecConfirmation } from "../lib/triage-gate.js"

const gate = (prompt) => checkTriageGate(prompt, [])

test("triage-gate: cho qua sớm", async (t) => {
  await t.test("BYPASS → allow", () => {
    assert.equal(gate("BYPASS thiết kế kiến trúc").action, "allow")
  })

  await t.test("có Phase: → allow", () => {
    assert.equal(gate("Phase: architecture — thiết kế kiến trúc").action, "allow")
  })

  await t.test("có Phase: intent (từ auto-routing) → allow", () => {
    assert.equal(gate("Phase: intent — thiết kế kiến trúc").action, "allow")
  })

  await t.test("có @minipower-router → allow", () => {
    assert.equal(gate("@minipower-router thiết kế kiến trúc").action, "allow")
  })

  await t.test("có /minipower-router → allow", () => {
    assert.equal(gate("/minipower-router thiết kế kiến trúc").action, "allow")
  })

  await t.test("prompt rỗng → allow", () => {
    assert.equal(gate("").action, "allow")
    assert.equal(gate("   ").action, "allow")
  })

  await t.test("prompt null → allow", () => {
    assert.equal(checkTriageGate(null, null).action, "allow")
  })

  await t.test("micro task (typo/format) → allow", () => {
    assert.equal(gate("sửa typo trong file").action, "allow")
  })
})

test("triage-gate: 1 intent → suggest", async (t) => {
  await t.test("keyword đơn, không Phase → enrich suggest", () => {
    const r = gate("thiết kế kiến trúc cho module Org")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "suggest")
    assert.match(r.context, /minipower-architecture-sad/)
    assert.match(r.context, /minipower-router/)
  })

  await t.test("keyword boundary → enrich suggest", () => {
    const r = gate("ranh giới module cho chức năng quản lý user")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "suggest")
    assert.match(r.context, /minipower-architecture-boundary/)
  })
})

test("triage-gate: ≥ 2 intents → require", async (t) => {
  await t.test("hai keyword khác skill → require + nhắc PHỨC", () => {
    const r = gate("viết FR cho module Org rồi review SAD")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "require")
    assert.match(r.context, /PHỨC/)
    assert.match(r.context, /BẮT BUỘC/)
    assert.match(r.context, /minipower-router-plan/)
  })
})

test("triage-gate: từ nối chuỗi + 1 intent → require", async (t) => {
  await t.test("'rồi' + intent → require", () => {
    const r = gate("thiết kế kiến trúc rồi deploy")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "require")
    assert.match(r.context, /PHỨC/)
  })

  await t.test("'sau đó' + intent → require", () => {
    const r = gate("viết FR sau đó kiểm tra")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "require")
  })

  await t.test("'xong thì' + intent → require", () => {
    const r = gate("viết FR xong thì gửi review")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "require")
  })
})

test("triage-gate: prompt xác nhận thực thi ngắn → suggest (#27)", async (t) => {
  await t.test('"ok" → enrich suggest', () => {
    const r = gate("ok")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "suggest")
    assert.match(r.context, /xác nhận thực thi/)
    assert.match(r.context, /workflow/)
  })

  await t.test('"làm đi" → enrich suggest', () => {
    const r = gate("làm đi")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "suggest")
  })

  await t.test('"được rồi" → enrich suggest', () => {
    const r = gate("được rồi")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "suggest")
  })

  await t.test('"bắt đầu" → enrich suggest', () => {
    const r = gate("bắt đầu")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "suggest")
  })

  await t.test('"go" → enrich suggest', () => {
    const r = gate("go")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "suggest")
  })

  await t.test('"ok." (trailing punctuation) → enrich suggest', () => {
    const r = gate("ok.")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "suggest")
  })

  await t.test('"ok viết FR rồi review" → require (có intent, không exec-confirm)', () => {
    const r = gate("ok viết FR rồi review SAD")
    assert.equal(r.action, "enrich")
    assert.equal(r.level, "require")
  })
})

test("triage-gate: isExecConfirmation unit", async (t) => {
  await t.test("từ xác nhận → true", () => {
    assert.ok(isExecConfirmation("ok"))
    assert.ok(isExecConfirmation("lam di"))
    assert.ok(isExecConfirmation("bat dau"))
    assert.ok(isExecConfirmation("duoc roi"))
    assert.ok(isExecConfirmation("dong y"))
    assert.ok(isExecConfirmation("tien hanh"))
    assert.ok(isExecConfirmation("thuc hien"))
    assert.ok(isExecConfirmation("chay di"))
    assert.ok(isExecConfirmation("ok."))
    assert.ok(isExecConfirmation("go"))
  })

  await t.test("prompt dài / không khớp → false", () => {
    assert.ok(!isExecConfirmation("giai thich he thong cho toi"))
    assert.ok(!isExecConfirmation("module org hien dang co gi"))
    assert.ok(!isExecConfirmation(""))
    assert.ok(!isExecConfirmation("ok sua typo trong file readme"))
  })
})

test("triage-gate: không intent → allow", async (t) => {
  await t.test("prompt không khớp keyword → allow", () => {
    assert.equal(gate("giải thích hệ thống cho tôi").action, "allow")
  })

  await t.test("hỏi đáp đơn giản → allow", () => {
    assert.equal(gate("module Org hiện đang có gì").action, "allow")
  })
})
