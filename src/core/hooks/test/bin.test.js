/**
 * Integration test — CLI shim (hooks/bin/*.js).
 * Spawn shim thật, pipe JSON vào stdin, kiểm tra stdout JSON + exit code.
 * Đây là lớp khoá HỢP ĐỒNG I/O mà lib (hàm thuần) không có.
 */

import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

import { osUsername } from "../lib/profile-guard.js"

const BIN = join(dirname(fileURLToPath(import.meta.url)), "..", "bin")

/** Chạy shim với input JSON. `env` để trỏ MP_PROJECT_ROOT vào fixture. Trả {code, json, stdout}. */
function run(script, input, env) {
  let stdout = ""
  let code = 0
  try {
    stdout = execFileSync("node", [join(BIN, script)], {
      input: JSON.stringify(input),
      encoding: "utf8",
      stdio: ["pipe", "pipe", "ignore"],
      env: env ? { ...process.env, ...env } : process.env,
    })
  } catch (e) {
    stdout = e.stdout || ""
    code = e.status ?? 1
  }
  let json = null
  try {
    json = JSON.parse(stdout.trim())
  } catch {
    // cố ý im lặng: test helper — stdout không phải JSON thì json giữ null, là kết quả mong đợi
  }
  return { code, json, stdout }
}

test("shim token-guard", async (t) => {
  await t.test("allow → {continue:true} exit 0", () => {
    const r = run("token-guard.js", { prompt: "giải thích pipeline" })
    assert.equal(r.code, 0)
    assert.equal(r.json.continue, true)
  })

  await t.test("block @docs/ → {continue:false, user_message} exit 2", () => {
    const r = run("token-guard.js", { prompt: "@docs/" })
    assert.equal(r.code, 2)
    assert.equal(r.json.continue, false)
    assert.match(r.json.user_message, /1 file/)
  })

  await t.test("block attachment folder docs/_shared [FIX-7]", () => {
    const r = run("token-guard.js", {
      prompt: "đang có những tài liệu nào?",
      attachments: [{ type: "file", file_path: "/proj/docs/_shared" }],
    })
    assert.equal(r.code, 2)
    assert.equal(r.json.continue, false)
    assert.match(r.json.user_message, /1 file/)
  })

  await t.test("warn thiếu scope → vẫn {continue:true} exit 0", () => {
    const r = run("token-guard.js", { prompt: "Phase: requirements — sửa DOC-06" })
    assert.equal(r.code, 0)
    assert.equal(r.json.continue, true)
  })

  await t.test("stdin rỗng → allow, không crash", () => {
    const r = run("token-guard.js", {})
    assert.equal(r.code, 0)
    assert.equal(r.json.continue, true)
  })

  await t.test("micro → allow + additional_context gợi ý tầng (R2)", () => {
    const r = run("token-guard.js", { prompt: "/minipower sửa typo trong DOC-06" })
    assert.equal(r.code, 0)
    assert.equal(r.json.continue, true)
    assert.match(r.json.additional_context, /micro/i)
    assert.equal(r.json.hookSpecificOutput.hookEventName, "UserPromptSubmit")
  })
})

test("shim auto-routing", async (t) => {
  await t.test("enrich → updated_input + hookSpecificOutput exit 0", () => {
    const r = run("auto-routing.js", { prompt: "sửa DOC-06" })
    assert.equal(r.code, 0)
    assert.equal(r.json.continue, true)
    assert.match(r.json.updated_input.prompt, /Phase: requirements/)
    assert.match(r.json.updated_input.prompt, /sửa DOC-06/) // giữ prompt gốc
    assert.equal(r.json.hookSpecificOutput.hookEventName, "UserPromptSubmit")
    assert.match(r.json.hookSpecificOutput.updatedInput.prompt, /Phase: requirements/)
  })

  await t.test("block nhiều phase → {continue:false} exit 2", () => {
    const r = run("auto-routing.js", { prompt: "review DOC-06 và DOC-08" })
    assert.equal(r.code, 2)
    assert.equal(r.json.continue, false)
    assert.match(r.json.user_message, /tách/i)
  })

  await t.test("attachments cây docgraph → nhận diện phase qua doc_paths", () => {
    const r = run("auto-routing.js", {
      prompt: "sửa giúp",
      attachments: [{ type: "file", file_path: "docs/billing/dat-hang/fr.md" }],
    })
    assert.equal(r.code, 0)
    assert.match(r.json.updated_input.prompt, /Phase: requirements/)
  })

  await t.test("không DOC, không intent → allow", () => {
    const r = run("auto-routing.js", { prompt: "tóm tắt cuộc họp hôm qua" })
    assert.equal(r.code, 0)
    assert.equal(r.json.continue, true)
    assert.equal(r.json.updated_input, undefined)
  })
})

test("shim profile-guard", async (t) => {
  await t.test("ngoài dự án minipower → allow", () => {
    const r = run("profile-guard.js", { prompt: "Phase: requirements — DOC-06" })
    assert.equal(r.code, 0)
    assert.equal(r.json.continue, true)
  })

  await t.test("stdin rỗng → allow", () => {
    const r = run("profile-guard.js", {})
    assert.equal(r.code, 0)
    assert.equal(r.json.continue, true)
  })

  await t.test("vai lệch members.json → warn: {continue:true, additional_context} exit 0", () => {
    const root = mkdtempSync(join(tmpdir(), "mp-bin-pg-"))
    try {
      mkdirSync(join(root, "docs"), { recursive: true })
      mkdirSync(join(root, "memory", "tasks-config"), { recursive: true })
      writeFileSync(join(root, "memory", "memory.md"), "# Memory\n")
      writeFileSync(
        join(root, "memory", "profile.json"),
        JSON.stringify({ version: 3, project_name: "d", project_summary: "d", docs_provider: "local", tasks_provider: "none", chat_provider: "none", code_provider: "local" }),
      )
      writeFileSync(
        join(root, "memory", "profile.user.json"),
        JSON.stringify({ user_name: "X", honorific: "anh", roles: ["support"], minipower_experience: "new", os_username: osUsername(), member_id: "ou_A" }),
      )
      writeFileSync(join(root, "memory", "tasks-config", "members.json"), JSON.stringify({ people: [{ open_id: "ou_A", roles: ["devsecops"] }] }))
      const r = run("profile-guard.js", { prompt: "Phase: requirements — DOC-06" }, { MP_PROJECT_ROOT: root })
      assert.equal(r.code, 0)
      assert.equal(r.json.continue, true)
      assert.match(r.json.additional_context, /vai lệch/)
      assert.equal(r.json.hookSpecificOutput.additionalContext, r.json.additional_context)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

test("shim decision-staleness", async (t) => {
  await t.test("prompt không liên quan → {continue:true}, không quét", () => {
    const r = run("decision-staleness.js", { prompt: "sửa DOC-06" })
    assert.equal(r.code, 0)
    assert.equal(r.json.continue, true)
    assert.equal(r.json.additional_context, undefined)
  })

  await t.test("prompt có keyword nhưng ngoài git → vẫn {continue:true} an toàn", () => {
    const r = run("decision-staleness.js", { prompt: "đánh giá lại quyết định cũ" })
    assert.equal(r.code, 0)
    assert.equal(r.json.continue, true)
  })

  await t.test("stdin rỗng → {continue:true}", () => {
    const r = run("decision-staleness.js", {})
    assert.equal(r.code, 0)
    assert.equal(r.json.continue, true)
  })
})

// ─── ADR-020 việc #3 — shim mới ─────────────────────────────────────────────

/** Dự án minipower giả để shim có profile thật mà đọc. */
function fixture() {
  const root = mkdtempSync(join(tmpdir(), "mp-shim-"))
  mkdirSync(join(root, "memory"), { recursive: true })
  mkdirSync(join(root, "docs", "_shared", "brd"), { recursive: true })
  mkdirSync(join(root, "docs", "ORD"), { recursive: true })
  writeFileSync(join(root, "memory", "memory.md"), "# Memory\n", "utf8")
  writeFileSync(
    join(root, "memory", "profile.json"),
    JSON.stringify({
      version: 2,
      user_name: "H",
      honorific: "anh",
      roles: ["business-analyst"],
      project_name: "d",
      project_summary: "d",
      minipower_experience: "returning",
      approval_source: { docs: "local", tasks: "local", code: "local" },
    }),
    "utf8",
  )
  return root
}

test("shim prereq-gate", async (t) => {
  const root = fixture()
  const env = { MP_PROJECT_ROOT: root }
  try {
    await t.test("thiếu DOC-03 → warn: {continue:true} exit 0 + additional_context", () => {
      const r = run("prereq-gate.js", { prompt: "phan tich yeu cau" }, env)
      assert.equal(r.code, 0, "mức khai là warn — không được chặn")
      assert.equal(r.json.continue, true)
      assert.match(r.json.additional_context, /DOC-03/)
      assert.equal(r.json.hookSpecificOutput.hookEventName, "UserPromptSubmit")
    })

    await t.test("có DOC-03 → {continue:true} exit 0", () => {
      writeFileSync(join(root, "docs", "_shared", "brd", "01-tom-tat.md"), "# BRD\n", "utf8")
      const r = run("prereq-gate.js", { prompt: "phan tich yeu cau" }, env)
      assert.equal(r.code, 0)
      assert.equal(r.json.continue, true)
    })

    await t.test("BYPASS → allow, không chặn", () => {
      const r = run("prereq-gate.js", { prompt: "BYPASS ve prototype cho Module: ORD" }, env)
      assert.equal(r.code, 0)
      assert.equal(r.json.continue, true)
    })

    await t.test("module thiếu DOC-04 → warn, nêu tên module", () => {
      const r = run("prereq-gate.js", { prompt: "ve prototype cho Module: ORD" }, env)
      assert.equal(r.code, 0)
      assert.match(r.json.additional_context, /ORD/)
    })

    await t.test("attachments → nhận diện module", () => {
      const r = run(
        "prereq-gate.js",
        { prompt: "ve prototype", attachments: [{ file_path: "docs/ORD/dat-hang/fr.md" }] },
        env,
      )
      assert.equal(r.code, 0)
      assert.match(r.json.additional_context, /DOC-04/, "biết module ORD qua attachment nên phát hiện thiếu DOC-04")
    })

    await t.test("prompt không khớp intent → allow", () => {
      const r = run("prereq-gate.js", { prompt: "chào bạn" }, env)
      assert.equal(r.code, 0)
      assert.equal(r.json.continue, true)
    })

    await t.test("stdin rỗng → allow, không crash", () => {
      const r = run("prereq-gate.js", {}, env)
      assert.equal(r.code, 0)
      assert.equal(r.json.continue, true)
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
