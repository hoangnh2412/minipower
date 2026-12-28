/**
 * `minipower migrate` (ADR-047 đợt 3, task 3.5) — dự án dựng theo cây cũ 00–06 → cây docgraph.
 *
 * Fixture "dự án cũ": init bản mới rồi gỡ cây mới, dựng lại đúng cây cũ, vai cũ `BA` + `DEV`,
 * profile.json còn `current_phase`. Mỗi file cây cũ mang nội dung riêng (= đường dẫn cũ của nó)
 * để kiểm dời đúng file, không chỉ đúng số lượng.
 */

import test from "node:test"
import assert from "node:assert/strict"
import { spawn, spawnSync } from "node:child_process"
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const HOOKS = dirname(dirname(fileURLToPath(import.meta.url)))
const CLI = join(HOOKS, "..", "..", "..", "cli", "minipower.mjs")

// nhắc tên cũ có chủ đích: lệnh chuyển cây cũ — fixture dựng đúng cây cũ để canh lệnh chuyển
const [GOV, PRJ, BASE, MODS, PLAT, TRACE, CHG] = ["00-governance", "01-project", "02-baseline", "03-modules", "04-platform", "05-traceability", "06-changes"].map((b) => `docs/${b}`)
// nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
const [BRAIN, PUB, INT, WF] = ["brainstorm", "assets/public", "assets/internal", "workflows/WF-202612230000-brainstorm"]
const OLD_ROOTS = [GOV, PRJ, BASE, MODS, PLAT, TRACE, CHG, BRAIN, PUB, INT]

/** File cây cũ → đích mong đợi (nháp §16 + chỉnh của điều phối: nhánh không có đích rõ → assets/archive/<tên bỏ số>/). */
const EXPECT = {
  [`${GOV}/lessons.md`]: "docs/_governance/lessons.md",
  [`${GOV}/business-glossary.md`]: "docs/_governance/business-glossary.md",
  [`${GOV}/doc-versioning.md`]: "docs/_governance/doc-versioning.md",
  // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ — "01-project-plan" chứa chuỗi con "01-project", không phải tên folder cũ
  [`${GOV}/DOC-15-project-plan.md`]: "docs/_shared/project-plan/01-project-plan.md",
  [`${GOV}/DOC-18-change-request-register.md`]: "docs/_shared/changes/cr-register.md",
  [`${GOV}/baseline-history.md`]: "assets/archive/governance/baseline-history.md",
  [`${PRJ}/DOC-01-vision-business-case.md`]: "docs/_shared/vision/01-vision.md",
  [`${PRJ}/DOC-02-stakeholder-analysis.md`]: "docs/_shared/stakeholder/01-stakeholder.md",
  [`${PRJ}/DOC-03-brd.md`]: "docs/_shared/brd/01-brd.md",
  [`${BASE}/v1/DOC-06-srs.md`]: "assets/archive/baseline/v1/DOC-06-srs.md",
  [`${MODS}/README.md`]: "assets/archive/modules/README.md",
  [`${MODS}/_template/README.md`]: "assets/archive/modules/_template/README.md",
  [`${MODS}/ORD/DOC-06-srs.md`]: "docs/ord/imported/DOC-06-srs.md",
  [`${MODS}/ORD/DOC-07-ac.md`]: "docs/ord/imported/DOC-07-ac.md",
  [`${MODS}/ORD/phu-luc/so-do.png`]: "docs/ord/imported/phu-luc/so-do.png",
  [`${PLAT}/README.md`]: "assets/archive/platform/README.md",
  [`${PLAT}/DOC-08-sad.md`]: "docs/_shared/sad/01-sad.md",
  [`${PLAT}/DOC-09-adr/ADR-001-chon-db.md`]: "docs/_shared/adr/ADR-001-chon-db.md",
  [`${PLAT}/DOC-10-integration.md`]: "docs/_shared/integration/01-integration.md",
  [`${PLAT}/DOC-11-data-model.md`]: "docs/_shared/db/01-db.md",
  [`${PLAT}/DOC-12-api.md`]: "docs/_shared/api/01-api.md",
  [`${PLAT}/DOC-13-nfr.md`]: "docs/_shared/nfr/01-nfr.md",
  [`${TRACE}/doc-registry.md`]: "assets/archive/traceability/doc-registry.md",
  [`${TRACE}/trace-matrix.md`]: "assets/archive/traceability/trace-matrix.md",
  [`${CHG}/README.md`]: "assets/archive/changes/README.md",
  [`${CHG}/CR-001-them-truong/CR-001-them-truong.md`]: "docs/_shared/changes/CR-001-them-truong/CR-001-them-truong.md",
  [`${CHG}/CR-001-them-truong/impact.yaml`]: "docs/_shared/changes/CR-001-them-truong/impact.yaml",
  [`${CHG}/incident/2026-01-01-sap-cong.md`]: "docs/_shared/incidents/2026-01-01-sap-cong.md",
  [`${BRAIN}/2026-10-01-y-tuong.md`]: `${WF}/2026-10-01-y-tuong.md`,
  [`${PUB}/spec-khach.pdf`]: "assets/client/spec-khach.pdf",
  [`${INT}/bien-ban-noi-bo.md`]: "assets/archive/internal/bien-ban-noi-bo.md",
}

/** Nhánh cây mới mà fixture gỡ đi để giống dự án init bản cũ. */
const NEW_DIRS = [
  "assets/client",
  "assets/survey",
  "assets/meeting-note",
  "assets/links",
  "workflows",
  "docs/_shared",
  "docs/_governance",
  "docs/_template",
  "delivery",
  "memory/agents",
]
const ROLE_FILES = ["memory/profile.user.json", ".minipower/identity.json"]

const p = (root, rel) => join(root, ...rel.split("/"))

function cli(args, opts = {}) {
  const r = spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", ...opts })
  return { code: r.status, out: r.stdout, err: r.stderr }
}

function readJson(root, rel) {
  return JSON.parse(readFileSync(p(root, rel), "utf8"))
}

function writeJson(root, rel, obj) {
  writeFileSync(p(root, rel), JSON.stringify(obj, null, 2))
}

/** Mọi file + folder + link (lstat, không đi theo link) — so trước / sau để chứng minh 0 ghi. */
function snapshot(root, rel = "", out = new Map()) {
  for (const name of readdirSync(rel ? p(root, rel) : root)) {
    const r = rel ? `${rel}/${name}` : name
    const st = lstatSync(p(root, r))
    if (st.isSymbolicLink()) out.set(r, "<link>")
    else if (st.isDirectory()) {
      out.set(r, "<dir>")
      snapshot(root, r, out)
    } else out.set(r, readFileSync(p(root, r), "utf8"))
  }
  return out
}

/** Init bản mới (vai mới) vào `dir` — dựng nền `.minipower/` + memory như dự án đã init. */
function initNew(dir) {
  const answers = join(tmpdir(), `mp-migrate-a-${process.pid}-${Math.random().toString(36).slice(2)}.json`)
  writeFileSync(
    answers,
    JSON.stringify({
      project_name: "cu",
      project_summary: "dự án cây cũ",
      docs_provider: "local",
      tasks_provider: "none",
      chat_provider: "none",
      code_provider: "local",
      user_name: "Test",
      honorific: "anh",
      roles: ["business-analyst"],
      minipower_experience: "returning",
      os_username: "test",
    }),
  )
  const init = cli(["init", "--answers", answers, "--target", dir])
  rmSync(answers, { force: true })
  assert.equal(init.code, 0, init.err)
}

const EXPECT_FILES = Object.fromEntries(Object.keys(EXPECT).map((f) => [f, `nội dung của ${f}\n`]))

/** Dự án cây cũ: init bản mới, gỡ cây mới, dựng `files` (đường dẫn cũ → nội dung; mặc định = EXPECT). */
function oldProject(roles = ["BA", "DEV"], files = EXPECT_FILES) {
  const dir = mkdtempSync(join(tmpdir(), "mp-migrate-"))
  initNew(dir)
  for (const rel of NEW_DIRS) rmSync(p(dir, rel), { recursive: true, force: true })
  for (const [from, content] of Object.entries(files)) {
    mkdirSync(dirname(p(dir, from)), { recursive: true })
    writeFileSync(p(dir, from), content)
  }
  writeJson(dir, "memory/profile.json", { ...readJson(dir, "memory/profile.json"), current_phase: "requirements" })
  for (const rel of ROLE_FILES) writeJson(dir, rel, { ...readJson(dir, rel), roles })
  return dir
}

test("migrate chạy thử — in kế hoạch từ → tới, 0 file bị ghi", async (t) => {
  const dir = oldProject()
  try {
    await t.test("gặp DEV mà thiếu --dev-role → in kế hoạch + DỪNG, exit 1, 0 ghi", () => {
      const before = snapshot(dir)
      const r = cli(["migrate", "--target", dir])
      assert.equal(r.code, 1)
      assert.match(r.out, /chạy thử — không ghi gì/)
      assert.match(r.err, /DỪNG — chưa ghi gì/)
      assert.match(r.err, /memory\/profile\.user\.json: vai DEV .*--dev-role/)
      assert.deepEqual(snapshot(dir), before)
    })

    await t.test("có --dev-role → kế hoạch đủ mọi file, exit 0, 0 ghi", () => {
      const before = snapshot(dir)
      const r = cli(["migrate", "--target", dir, "--dev-role", "backend-developer"])
      assert.equal(r.code, 0, r.err)
      for (const [from, to] of Object.entries(EXPECT)) assert.ok(r.out.includes(`  ${from} → ${to}\n`), `${from} → ${to}`)
      assert.match(r.out, /memory\/profile\.json — bỏ current_phase/)
      assert.match(r.out, /memory\/profile\.user\.json — roles BA, DEV → business-analyst, backend-developer/)
      assert.match(r.out, /docs\/ord\/imported\/DOC-06-srs\.md/, "in danh sách BA cần tách")
      assert.match(r.out, /assets\/archive\/traceability\/ — docgraph sinh thay .*xoá tay/)
      assert.match(r.out, /assets\/archive\/internal\/ — phân loại: biên bản họp → assets\/meeting-note\//)
      assert.deepEqual(snapshot(dir), before)
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("migrate --apply không có --dev-role mà gặp DEV → dừng, báo lỗi, 0 file bị ghi", () => {
  const dir = oldProject()
  try {
    const before = snapshot(dir)
    const r = cli(["migrate", "--target", dir, "--apply"])
    assert.equal(r.code, 1)
    assert.match(r.err, /vai DEV tách thành backend-developer \/ frontend-developer \/ mobile-developer/)
    assert.match(r.err, /không đoán/)
    assert.deepEqual(snapshot(dir), before)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("migrate --apply --dev-role backend-developer → cây mới, không mất file, vai đổi đúng, init --check OK", () => {
  const dir = oldProject()
  try {
    const before = snapshot(dir)
    assert.equal(cli(["init", "--check", "--target", dir]).code, 1, "tiền đề: cây cũ thì init --check FAIL")

    const r = cli(["migrate", "--target", dir, "--apply", "--dev-role", "backend-developer"])
    assert.equal(r.code, 0, r.err)
    const after = snapshot(dir)

    // từng file cây cũ nằm đúng đích, đúng nội dung; chỗ cũ không còn
    for (const [from, to] of Object.entries(EXPECT)) {
      assert.ok(!existsSync(p(dir, from)), `còn ở chỗ cũ: ${from}`)
      assert.equal(after.get(to), `nội dung của ${from}\n`, `${from} → ${to}`)
    }
    for (const root of OLD_ROOTS) assert.ok(!existsSync(p(dir, root)), `folder cũ chưa gỡ: ${root}`)

    // không mất file: mọi file ngoài cây cũ còn nguyên (trừ ba file JSON được sửa); sau = trước + số tạo mới
    const files = (m) => [...m].filter(([, v]) => v !== "<dir>").map(([k]) => k)
    const edited = new Set(["memory/profile.json", ...ROLE_FILES])
    for (const f of files(before)) {
      if (Object.hasOwn(EXPECT, f) || edited.has(f)) continue
      assert.equal(after.get(f), before.get(f), `file ngoài cây cũ bị đổi / mất: ${f}`)
    }
    // Số "trước/sau" mà CLI in ra đến từ listFiles() — bỏ qua .minipower/ ở gốc (và link), khác
    // files() ở trên vốn giữ nguyên mọi thứ để soát "0 mất" trên cả .minipower/. Đếm riêng cho đúng
    // quy ước của CLI thay vì hardcode số tuyệt đối — số này trôi theo skeleton, không phải hằng số.
    const visible = (m) => files(m).filter((f) => f !== ".minipower" && !f.startsWith(".minipower/"))
    const created = Number(/Tạo — (\d+) file/.exec(r.out)[1])
    assert.ok(created > 0)
    assert.equal(visible(after).length, visible(before).length + created, "số file sau = trước + số file khuôn tạo mới")
    assert.match(r.out, new RegExp(`file: trước ${visible(before).length} · sau ${visible(after).length} \\(= trước \\+ ${created} tạo mới, 0 mất\\)`))

    // vai + profile
    for (const rel of ROLE_FILES) assert.deepEqual(readJson(dir, rel).roles, ["business-analyst", "backend-developer"], rel)
    const profile = readJson(dir, "memory/profile.json")
    assert.equal(Object.hasOwn(profile, "current_phase"), false)
    assert.equal(profile.project_name, "cu", "trường khác của profile giữ nguyên")

    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    // brainstorm → workflow research đã dừng, ghi nguồn; tài liệu dùng chung có đầu mục khuôn
    const wf = readFileSync(p(dir, `${WF}/workflow.yaml`), "utf8")
    assert.match(wf, /^type: research$/m)
    assert.match(wf, /^status: stopped$/m)
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    assert.match(wf, /^source: brainstorm\/$/m)
    for (const doc of ["vision", "stakeholder", "brd", "project-plan", "sad", "db"]) {
      assert.ok(existsSync(p(dir, `docs/_shared/${doc}/_index.md`)), `thiếu _index.md: ${doc}`)
    }

    const check = cli(["init", "--check", "--target", dir])
    assert.equal(check.code, 0, check.err)
    assert.match(check.out, /init --check OK/)

    // chạy lại: không còn gì để dời, không ghi thêm
    const again = cli(["migrate", "--target", dir, "--apply"])
    assert.equal(again.code, 0, again.err)
    assert.match(again.out, /Dời \(từ → tới\) — 0 file/)
    assert.deepEqual(snapshot(dir), after)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("migrate dừng, 0 file bị ghi, khi không chuyển an toàn được", async (t) => {
  const cases = [
    {
      name: "đích đã có → không ghi đè",
      setup: (dir) => {
        mkdirSync(p(dir, "docs/_governance"), { recursive: true })
        writeFileSync(p(dir, "docs/_governance/lessons.md"), "của người dùng\n")
      },
      args: ["--dev-role", "backend-developer"],
      err: /đích đã có: docs\/_governance\/lessons\.md/,
    },
    {
      name: "hai nguồn cùng đích → không gộp hộ",
      setup: (dir) => writeFileSync(p(dir, `${PLAT}/DOC-08-sad-v2.md`), "bản 2\n"),
      args: ["--dev-role", "backend-developer"],
      err: /hai nguồn cùng đích docs\/_shared\/sad\/01-sad\.md/,
    },
    {
      name: "vai lạ (không cũ, không mới) → không đoán",
      roles: ["BA", "Tester"],
      args: [],
      err: /vai "Tester" không có trong bảng đổi vai cũ lẫn rules\.json/,
    },
  ]
  for (const c of cases) {
    await t.test(c.name, () => {
      const dir = oldProject(c.roles)
      try {
        if (c.setup) c.setup(dir)
        const before = snapshot(dir)
        const r = cli(["migrate", "--target", dir, "--apply", ...c.args])
        assert.equal(r.code, 1)
        assert.match(r.err, c.err)
        assert.deepEqual(snapshot(dir), before)
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    })
  }

  await t.test("--dev-role ngoài ba vai DEV → dừng", () => {
    const dir = oldProject()
    try {
      const before = snapshot(dir)
      const r = cli(["migrate", "--target", dir, "--apply", "--dev-role", "fullstack"])
      assert.equal(r.code, 1)
      assert.match(r.err, /--dev-role phải là một trong: backend-developer, frontend-developer, mobile-developer/)
      assert.deepEqual(snapshot(dir), before)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  await t.test("không phải dự án minipower (thiếu memory/profile.json) → dừng, không dựng cây", () => {
    const dir = mkdtempSync(join(tmpdir(), "mp-migrate-none-"))
    try {
      const r = cli(["migrate", "--target", dir, "--apply"])
      assert.equal(r.code, 1)
      assert.match(r.err, /thiếu memory\/profile\.json/)
      assert.deepEqual(readdirSync(dir), [])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

// ─── Review độc lập đợt 3 (e1–e13) — mỗi ca một lỗi thật đã gặp ──────────────────

const LINK_TYPE = process.platform === "win32" ? "junction" : "dir"
const noStack = (s) => !/^\s+at .+:\d+:\d+\)?$/m.test(s)
const files = (pairs) => Object.fromEntries(pairs.map((f) => [f, `nội dung của ${f}\n`]))

test("cây cũ nhận đúng 7 tên + 3 folder cũ, không theo mẫu số, không phân biệt hoa thường (e1, e2)", () => {
  // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ — module cũ tên bắt đầu bằng số, nhánh cũ viết hoa khác
  const old = [`docs/03-Modules/01-auth/DOC-06-srs.md`, `docs/00-Governance/Lessons.md`, `docs/06-Changes/CR-001.md`, `Brainstorm/y-tuong.md`, `assets/Public/spec.pdf`]
  const want = ["docs/01-auth/imported/DOC-06-srs.md", "docs/_governance/lessons.md", "docs/_shared/changes/CR-001.md", `${WF}/y-tuong.md`, "assets/client/spec.pdf"]
  const dir = oldProject(["BA"], files(old))
  try {
    const r = cli(["migrate", "--target", dir, "--apply"])
    assert.equal(r.code, 0, r.err)
    old.forEach((from, i) => {
      assert.ok(r.out.includes(`  ${from} → ${want[i]}\n`), `${from} → ${want[i]}`)
      assert.equal(readFileSync(p(dir, want[i]), "utf8"), `nội dung của ${from}\n`)
    })
    const check = cli(["init", "--check", "--target", dir])
    assert.equal(check.code, 0, `docs/01-auth/ là module của cây mới, không phải cây cũ:\n${check.err}`)
    const again = cli(["migrate", "--target", dir])
    assert.equal(again.code, 0, again.err)
    assert.match(again.out, /Dời \(từ → tới\) — 0 file/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("symlink / junction trong cây cũ → dừng trước khi ghi, không kéo dữ liệu chỗ khác vào (e3)", async (t) => {
  for (const at of [MODS, `${PRJ}/chung`]) {
    await t.test(at, () => {
      const shared = mkdtempSync(join(tmpdir(), "mp-migrate-shared-"))
      writeFileSync(join(shared, "DOC-06-srs.md"), "srs của đội\n")
      const dir = oldProject(["BA"], files([`${PRJ}/DOC-03-brd.md`]))
      try {
        mkdirSync(dirname(p(dir, at)), { recursive: true })
        symlinkSync(shared, p(dir, at), LINK_TYPE)
        const before = snapshot(dir)
        const r = cli(["migrate", "--target", dir, "--apply"])
        assert.equal(r.code, 1)
        assert.ok(r.err.includes(`${at} là symlink / junction`), r.err)
        assert.deepEqual(snapshot(dir), before)
        assert.deepEqual(readdirSync(shared), ["DOC-06-srs.md"], "thư mục link trỏ tới không bị đụng")
      } finally {
        rmSync(dir, { recursive: true, force: true })
        rmSync(shared, { recursive: true, force: true })
      }
    })
  }
})

test("đích là link (kể cả link gãy) hoặc nằm dưới link → dừng, 0 ghi (e9)", async (t) => {
  await t.test("đích là junction / symlink gãy", () => {
    const gone = mkdtempSync(join(tmpdir(), "mp-migrate-gone-"))
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    const dir = oldProject(["BA"], files(["docs/00-governance/lessons.md"]))
    try {
      mkdirSync(p(dir, "docs/_governance"), { recursive: true })
      symlinkSync(gone, p(dir, "docs/_governance/lessons.md"), LINK_TYPE)
      rmSync(gone, { recursive: true, force: true })
      assert.equal(existsSync(p(dir, "docs/_governance/lessons.md")), false, "tiền đề: link gãy, existsSync không thấy")
      const before = snapshot(dir)
      const r = cli(["migrate", "--target", dir, "--apply"])
      assert.equal(r.code, 1)
      assert.match(r.err, /đích đã có: docs\/_governance\/lessons\.md/)
      assert.deepEqual(snapshot(dir), before)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  await t.test("thư mục cha của đích là link ra ngoài dự án", () => {
    const outside = mkdtempSync(join(tmpdir(), "mp-migrate-out-"))
    const dir = oldProject(["BA"], files([`${PRJ}/DOC-03-brd.md`]))
    try {
      symlinkSync(outside, p(dir, "docs/_shared"), LINK_TYPE)
      const before = snapshot(dir)
      const r = cli(["migrate", "--target", dir, "--apply"])
      assert.equal(r.code, 1)
      assert.match(r.err, /nằm dưới docs\/_shared — đó là symlink \/ junction/)
      assert.deepEqual(snapshot(dir), before)
      assert.deepEqual(readdirSync(outside), [], "không ghi qua link ra ngoài dự án")
    } finally {
      rmSync(dir, { recursive: true, force: true })
      rmSync(outside, { recursive: true, force: true })
    }
  })
})

// nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
test("nhánh cũ là file (brainstorm là file) → lưu trữ, không chết giữa chừng (e4)", () => {
  // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
  const dir = oldProject(["BA"], { "docs/01-project/DOC-03-brd.md": "brd\n", brainstorm: "ghi chép\n" })
  try {
    const r = cli(["migrate", "--target", dir, "--apply"])
    assert.equal(r.code, 0, r.err)
    assert.equal(readFileSync(p(dir, "assets/archive/brainstorm"), "utf8"), "ghi chép\n") // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    assert.equal(existsSync(p(dir, WF)), false, "không có folder nháp để dựng workflow")
    assert.equal(cli(["init", "--check", "--target", dir]).code, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

/**
 * Khoá một file sao cho dời (rename) thất bại: Windows mở FileShare.None; nơi khác bỏ quyền ghi folder chứa.
 * Trả hàm mở khoá gọi được nhiều lần (thân test mở khoá trước lần chạy lại, `finally` gọi lại để dọn khi
 * test hỏng giữa chừng) — lần chạy lại đã dời folder đi, mở khoá lần hai không được chạm folder đó
 * (CI Linux / macOS 2026-11-30: `chmod` lần hai ném ENOENT).
 */
async function lockForRename(file) {
  let unlocked = false
  if (process.platform === "win32") {
    const ps = spawn("powershell.exe", ["-NoProfile", "-Command", `$f=[IO.File]::Open('${file}','Open','ReadWrite','None'); Write-Output LOCKED; Start-Sleep 60; $f.Close()`])
    const exited = new Promise((res) => ps.on("exit", res))
    await new Promise((res, rej) => {
      ps.stdout.on("data", (d) => String(d).includes("LOCKED") && res())
      exited.then(() => rej(new Error("không khoá được file bằng PowerShell")))
    })
    return async () => {
      if (unlocked) return
      unlocked = true
      ps.kill()
      await exited
    }
  }
  chmodSync(dirname(file), 0o555)
  return async () => {
    if (unlocked) return
    unlocked = true
    chmodSync(dirname(file), 0o755)
  }
}

test("lỗi đĩa giữa chừng (file đang mở) → dừng, in đã / còn / lệnh chạy lại; chạy lại làm nốt cả workflow.yaml (e5)", async (t) => {
  if (process.platform !== "win32" && process.getuid?.() === 0) return t.skip("root bỏ qua quyền folder — không tạo được lỗi dời")
  // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
  const dir = oldProject(["BA"], { "docs/01-project/DOC-03-brd.md": "brd\n", "brainstorm/y-tuong.md": "ý\n", "assets/public/bang-gia.xlsx": "xlsx\n" })
  // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
  const unlock = await lockForRename(p(dir, "assets/public/bang-gia.xlsx"))
  try {
    const r = cli(["migrate", "--target", dir, "--apply"])
    await unlock()
    assert.equal(r.code, 1)
    assert.match(r.err, /DỪNG giữa chừng — đã làm \d+\/\d+ việc; không file nào của người dùng bị xoá/)
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    assert.match(r.err, /Lỗi ở: dời assets\/public\/bang-gia\.xlsx → assets\/client\/bang-gia\.xlsx/)
    assert.match(r.err, /Chạy lại để làm nốt .*minipower migrate --target .* --apply/)
    assert.ok(noStack(r.err), `không in stack thô:\n${r.err}`)
    assert.ok(existsSync(p(dir, `${WF}/y-tuong.md`)), "việc trước chỗ lỗi đã làm")
    assert.equal(existsSync(p(dir, `${WF}/workflow.yaml`)), false, "việc sau chỗ lỗi chưa làm")

    const again = cli(["migrate", "--target", dir, "--apply"])
    assert.equal(again.code, 0, again.err)
    assert.ok(existsSync(p(dir, `${WF}/workflow.yaml`)), "folder nhập có mà thiếu workflow.yaml → lần chạy lại tạo")
    assert.equal(readFileSync(p(dir, "assets/client/bang-gia.xlsx"), "utf8"), "xlsx\n")
    assert.deepEqual(readJson(dir, "memory/profile.user.json").roles, ["business-analyst"])
    assert.equal(cli(["init", "--check", "--target", dir]).code, 0)
  } finally {
    await unlock()
    rmSync(dir, { recursive: true, force: true })
  }
})

test("profile.json không phải profile minipower / roles sai kiểu → dừng trước khi ghi, thông báo rõ (e6)", async (t) => {
  const cases = [
    ["[]", "[]", /không phải profile minipower/],
    ["null", "null", /không phải profile minipower/],
    ["{}", "{}", /không phải profile minipower/],
    ["thiếu version", JSON.stringify({ project_name: "x", surfaces: ["docs"] }), /không phải profile minipower/],
    ["có BOM", `﻿${JSON.stringify({ version: 3 })}`, /BOM/],
  ]
  for (const [name, body, err] of cases) {
    await t.test(name, () => {
      const dir = oldProject(["BA"], files([`${PRJ}/DOC-03-brd.md`]))
      try {
        writeFileSync(p(dir, "memory/profile.json"), body)
        const before = snapshot(dir)
        const r = cli(["migrate", "--target", dir, "--apply"])
        assert.equal(r.code, 1)
        assert.match(r.err, err)
        assert.ok(noStack(r.err), r.err)
        assert.deepEqual(snapshot(dir), before)
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    })
  }
  await t.test("profile.user.json roles là chuỗi", () => {
    const dir = oldProject(["BA"], files([`${PRJ}/DOC-03-brd.md`]))
    try {
      writeJson(dir, "memory/profile.user.json", { user_name: "T", roles: "DEV" })
      const before = snapshot(dir)
      const r = cli(["migrate", "--target", dir, "--apply"])
      assert.equal(r.code, 1)
      assert.match(r.err, /memory\/profile\.user\.json: roles phải là mảng id vai/)
      assert.deepEqual(snapshot(dir), before)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

test("folder ẩn trong module cũ → lưu trữ; folder rỗng liệt kê trong kế hoạch (e10)", () => {
  // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
  const dir = oldProject(["BA"], { "docs/03-modules/.obsidian/workspace.json": "{}", "docs/03-modules/ORD/DOC-06-srs.md": "srs\n" })
  try {
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    mkdirSync(p(dir, "docs/03-modules/INV/con"), { recursive: true })
    const r = cli(["migrate", "--target", dir])
    assert.equal(r.code, 0, r.err)
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    assert.ok(r.out.includes("  docs/03-modules/.obsidian/workspace.json → assets/archive/modules/.obsidian/workspace.json\n"), r.out)
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
    assert.match(r.out, /folder rỗng sẵn \(không file nào để dời\): docs\/03-modules\/INV$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("đối số lạ / thừa → dừng, 0 ghi ở cả thư mục đang đứng lẫn thư mục định chuyển (e12)", () => {
  const A = oldProject(["BA"], files([`${PRJ}/DOC-03-brd.md`]))
  const B = oldProject(["BA"], files([`${PRJ}/DOC-03-brd.md`]))
  try {
    const before = [snapshot(A), snapshot(B)]
    const cases = [
      [["migrate", B, "--apply"], /không nhận đối số vị trí/],
      [["migrate", "--targte", B, "--apply"], /flag lạ --targte/],
      [["migrate", "--apply", B], /--apply không nhận giá trị/],
      [["migrate", "--apply", "--target"], /--target cần giá trị/],
      [["migrate", "--apply", "--dev-role=backend-developer"], /flag lạ --dev-role=backend-developer/],
    ]
    for (const [args, err] of cases) {
      const r = cli(args, { cwd: A })
      assert.equal(r.code, 1, args.join(" "))
      assert.match(r.err, err, args.join(" "))
    }
    assert.deepEqual([snapshot(A), snapshot(B)], before)
  } finally {
    rmSync(A, { recursive: true, force: true })
    rmSync(B, { recursive: true, force: true })
  }
})

test("init bản mới chạy trước migrate: file khuôn chưa sửa được thay bằng file cũ; sửa một byte → dừng (e13)", async (t) => {
  // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
  const old = { "docs/00-governance/lessons.md": "bài học cũ\n", "docs/01-project/DOC-03-brd.md": "brd\n" }
  await t.test("khuôn chưa sửa → thay, in ra, init --check OK", () => {
    const dir = oldProject(["BA"], old)
    try {
      initNew(dir)
      const r = cli(["migrate", "--target", dir, "--apply"])
      assert.equal(r.code, 0, r.err)
      // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ
      assert.ok(r.out.includes("docs/00-governance/lessons.md → docs/_governance/lessons.md  (thay file khuôn chưa sửa"), r.out)
      assert.equal(readFileSync(p(dir, "docs/_governance/lessons.md"), "utf8"), "bài học cũ\n")
      assert.match(r.out, /− 1 file khuôn chưa sửa được thay, 0 mất/)
      assert.equal(cli(["init", "--check", "--target", dir]).code, 0)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  await t.test("khuôn đã sửa (khác một byte) → dừng, 0 ghi", () => {
    const dir = oldProject(["BA"], old)
    try {
      initNew(dir)
      writeFileSync(p(dir, "docs/_governance/lessons.md"), `${readFileSync(p(dir, "docs/_governance/lessons.md"), "utf8")}x`)
      const before = snapshot(dir)
      const r = cli(["migrate", "--target", dir, "--apply"])
      assert.equal(r.code, 1)
      assert.match(r.err, /đích đã có: docs\/_governance\/lessons\.md/)
      assert.deepEqual(snapshot(dir), before)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

test("kế hoạch dời tự mâu thuẫn → dừng trước khi ghi", async (t) => {
  const cases = [
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ — module cũ trùng tên nhánh cũ thì đích lại là cây cũ
    ["module trùng tên nhánh cây cũ", ["docs/03-modules/00-governance/x.md"], /rơi vào tên nhánh cây cũ \(docs\/00-governance\)/],
    // nhắc tên cũ có chủ đích: lệnh chuyển cây cũ — đích này là file, đích kia cần nó là thư mục
    ["xung đột file ↔ thư mục", ["docs/04-platform/DOC-09-adr.md", "docs/04-platform/DOC-09-cu/01-adr.md/ghi-chu.md"], /xung đột file ↔ thư mục: docs\/_shared\/adr\/01-adr\.md/],
  ]
  for (const [name, old, err] of cases) {
    await t.test(name, () => {
      const dir = oldProject(["BA"], files(old))
      try {
        const before = snapshot(dir)
        const r = cli(["migrate", "--target", dir, "--apply"])
        assert.equal(r.code, 1)
        assert.match(r.err, err)
        assert.deepEqual(snapshot(dir), before)
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    })
  }
})
