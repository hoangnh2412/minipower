/**
 * Test ĐỎ cho prereq-gate (ADR-020 C2, QĐ-11d, QĐ-13 · việc #2 §8).
 * Viết TRƯỚC hook (QĐ-10). Mức chặn là số khai `rules.json → gate_levels.prereq`.
 * Cây dự án theo doc-graph (ADR-047 đợt 3): tiền đề dò theo `rules.json → doc_paths`.
 *
 * Ba tính chất phải đúng, theo thứ tự quan trọng:
 *  1. **Theo module** (QĐ-13) — module lệch nhịp là bình thường: kêu cho module
 *     thiếu tài liệu, IM cho module đã đủ. Không nêu module → im, chỉ kiểm cấp dự án.
 *  2. **Người quyết cuối** (QĐ-11d) — chặn luôn mở được bằng BYPASS.
 *  3. **Fail-open** (R2) — không đọc được profile thì cũng không bao giờ ném.
 */

import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"

import { DOC_PATHS, GATE_LEVELS } from "../lib/rules.js"
import { checkPrereqGate, extractModuleId } from "../lib/prereq-gate.js"

const BASE_PROFILE = {
  user_name: "Hoàng",
  honorific: "anh",
  roles: ["business-analyst"],
  project_name: "demo",
  project_summary: "Hệ thống đặt hàng chuỗi cửa hàng",
  minipower_experience: "returning",
}

/** Dự án minipower giả theo cây doc-graph: docs/_shared/ + memory/memory.md. */
function makeProject() {
  const root = mkdtempSync(join(tmpdir(), "mp-prereq-"))
  mkdirSync(join(root, "memory"), { recursive: true })
  mkdirSync(join(root, "docs", "_shared"), { recursive: true })
  writeFileSync(join(root, "memory", "memory.md"), "# Memory\n", "utf8")
  return root
}

/** Ghi profile v2 hợp lệ. */
function setProfile(root) {
  writeFileSync(
    join(root, "memory", "profile.json"),
    JSON.stringify({
      ...BASE_PROFILE,
      version: 2,
      approval_source: { docs: "local", tasks: "local", code: "local" },
    }),
    "utf8",
  )
}

/** Ghi profile v1 — nhánh legacy của R2. */
function setLegacyProfile(root) {
  writeFileSync(
    join(root, "memory", "profile.json"),
    JSON.stringify({ ...BASE_PROFILE, version: 1 }),
    "utf8",
  )
}

/** Folder tài liệu dùng chung của một DOC cấp dự án (theo `doc_paths`). */
function sharedDir(root, doc) {
  const dir = join(root, ...DOC_PATHS[doc].split("/").filter(Boolean))
  mkdirSync(dir, { recursive: true })
  return dir
}

/** Tạo DOC cấp dự án: một file mục cạnh `_index.md`. */
function addProjectDoc(root, doc) {
  writeFileSync(join(sharedDir(root, doc), "01-muc.md"), `# DOC-${doc}\n`, "utf8")
}

/** Ghi `_index.md` của DOC cấp dự án với trạng thái mục cho trước. */
function writeIndex(root, doc, statuses) {
  const sections = statuses
    .map((s, i) => `  - file: 0${i + 1}-muc.md\n    title: Mục ${i + 1}\n    status: ${s}   # todo | writing | done`)
    .join("\n")
  writeFileSync(
    join(sharedDir(root, doc), "_index.md"),
    `---\nkind: doc-index\ntitle: T\nwriter_default: business-analyst\nsections:\n${sections}\n---\n\n# T\n`,
    "utf8",
  )
}

/** Tạo DOC trong một feature của module: `docs/{module}/{feature}/<file>`. */
function addModuleDoc(root, mod, doc, feature = "f1") {
  const file = DOC_PATHS[doc].split("/").pop()
  const dir = join(root, "docs", mod, feature)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, file), `# DOC-${doc}\n`, "utf8")
}

/** Tạo folder module rỗng (đã đăng ký, chưa có tài liệu). */
function addModule(root, mod) {
  mkdirSync(join(root, "docs", mod), { recursive: true })
}

// ─── extractModuleId — Q9 ───────────────────────────────────────────────────

test("extractModuleId (Q9) — 4 pattern tường minh", async (t) => {
  const root = makeProject()
  try {
    await t.test("Module: {id}", () => {
      assert.equal(extractModuleId("Phase: requirements — Module: INV", [], { root }), "INV")
    })

    await t.test("module: — không phân biệt hoa thường", () => {
      assert.equal(extractModuleId("module: inv, viết SRS", [], { root }), "inv")
    })

    await t.test("đường dẫn docs/{module}/", () => {
      assert.equal(extractModuleId("xem @docs/INV/nhap-kho/fr.md", [], { root }), "INV")
    })

    await t.test("đường dẫn dấu Windows", () => {
      assert.equal(extractModuleId("docs\\INV\\nhap-kho\\fr.md", [], { root }), "INV")
    })

    await t.test("file ngay dưới docs/ KHÔNG phải module", () => {
      assert.equal(extractModuleId("đọc docs/README.md", [], { root }), null)
    })

    await t.test("ID có prefix module — INV-FR-012", () => {
      assert.equal(extractModuleId("cập nhật INV-FR-012 cho rõ", [], { root }), "INV")
    })

    await t.test("attachment filePaths — tương đối, hoặc tuyệt đối trong gốc dự án", () => {
      assert.equal(extractModuleId("viết SRS", ["docs/ORD/dat-hang/fr.md"], { root }), "ORD")
      assert.equal(extractModuleId("viết SRS", [join(root, "docs", "ORD", "dat-hang", "fr.md")], { root }), "ORD")
    })

    await t.test("không lấy module từ URL / file ngoài dự án / docs/ nằm sâu trong code (neo đầu đường dẫn)", () => {
      assert.equal(extractModuleId("viết SRS theo https://nodejs.org/docs/latest/api/fs.html", [], { root }), null)
      assert.equal(extractModuleId("viết SRS", [join(tmpdir(), "khac", "docs", "ORD", "fr.md")], { root }), null)
      assert.equal(extractModuleId("viết SRS", ["frontend/docs/ORD/x.md"], { root }), null)
      assert.equal(extractModuleId("viết SRS @docs/ORD/dat-hang/fr.md", [], { root }), "ORD")
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("extractModuleId (Q9) — đối chiếu folder có thật", async (t) => {
  const root = makeProject()
  addModule(root, "billing")
  addModule(root, "ORD")
  mkdirSync(join(root, "docs", "_template"), { recursive: true })
  mkdirSync(join(root, "docs", "_governance"), { recursive: true })
  try {
    await t.test("tên module tự nhiên trong câu → nhận ra vì folder tồn tại", () => {
      assert.equal(extractModuleId("viết SRS cho module billing", [], { root }), "billing")
    })

    await t.test("không phân biệt hoa thường khi đối chiếu folder", () => {
      assert.equal(extractModuleId("viết SRS cho module ord", [], { root }), "ORD")
    })

    await t.test("tên KHÔNG có folder tương ứng → null (không đoán mò)", () => {
      assert.equal(extractModuleId("viết SRS cho module kho", [], { root }), null)
    })

    await t.test("folder đặc biệt bắt đầu bằng _ KHÔNG phải module", () => {
      assert.equal(extractModuleId("đọc _template", [], { root }), null)
      assert.equal(extractModuleId("đọc _governance", [], { root }), null)
      assert.equal(extractModuleId("docs/_governance/x.md", [], { root }), null)
      assert.equal(extractModuleId("sửa docs/_shared/brd/01-muc.md", [], { root }), null)
      assert.equal(extractModuleId("viết SRS cho module shared", [], { root }), null)
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("extractModuleId (Q9) — không nhận ra thì im lặng, không ném", async (t) => {
  const root = makeProject()
  try {
    await t.test("prompt không nhắc module nào → null", () => {
      assert.equal(extractModuleId("viết SRS giúp tôi", [], { root }), null)
    })

    await t.test("prompt null / undefined → null, không ném", () => {
      assert.equal(extractModuleId(null, null, { root }), null)
      assert.equal(extractModuleId(undefined, undefined, { root }), null)
    })

    await t.test("root không tồn tại → vẫn chạy được pattern tường minh", () => {
      assert.equal(
        extractModuleId("Module: INV", [], { root: join(root, "khong-co") }),
        "INV",
      )
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ─── checkPrereqGate — cho qua sớm ──────────────────────────────────────────

test("prereq-gate — cho qua sớm", async (t) => {
  const root = makeProject()
  setProfile(root)
  try {
    await t.test("BYPASS → allow (QĐ-11d: thao tác OK tường minh của người)", () => {
      assert.equal(
        checkPrereqGate("BYPASS viết SRS cho Module: INV", [], { root }).action,
        "allow",
      )
    })

    await t.test("prompt không khớp intent nào → allow", () => {
      assert.equal(checkPrereqGate("chào bạn", [], { root }).action, "allow")
    })

    await t.test("ngoài dự án minipower → allow", () => {
      assert.equal(checkPrereqGate("viết SRS", [], { root: tmpdir() }).action, "allow")
    })

    await t.test("prompt null → allow, không ném", () => {
      assert.equal(checkPrereqGate(null, null, { root }).action, "allow")
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ─── Mức khai: warn ─────────────────────────────────────────────────────────

test("prereq-gate — mức khai `gate_levels.prereq` = warn: nhắc, không chặn", async (t) => {
  assert.equal(GATE_LEVELS.prereq, "warn", "test này viết cho mức warn — đổi số khai thì đổi test")

  await t.test("thiếu DOC-03 → warn, nêu đúng DOC thiếu + nơi sống, nhắc ghi nợ", () => {
    const root = makeProject()
    setProfile(root)
    try {
      const r = checkPrereqGate("phan tich yeu cau cho du an", [], { root })
      assert.equal(r.action, "warn")
      assert.match(r.message, /DOC-03/)
      assert.match(r.message, /docs\/_shared\/brd\//, "phải chỉ nơi DOC sống trong cây mới")
      assert.match(r.message, /doc-debt/, "phải nhắc ghi nợ tài liệu")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  await t.test("có DOC-03 → allow", () => {
    const root = makeProject()
    setProfile(root)
    addProjectDoc(root, "03")
    try {
      assert.equal(checkPrereqGate("phan tich yeu cau", [], { root }).action, "allow")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

// ─── ADR-047 — "có" DOC cấp dự án theo cây doc-graph ────────────────────────

test("prereq-gate (ADR-047) — DOC dự án: file mục, hoặc _index.md có mục ≠ todo", async (t) => {
  const run = (setup) => {
    const root = makeProject()
    setProfile(root)
    try {
      setup(root)
      return checkPrereqGate("phan tich yeu cau", [], { root }).action
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }

  await t.test("folder chỉ có _index.md, mọi mục todo → CHƯA có (skeleton mới init)", () => {
    assert.equal(run((root) => writeIndex(root, "03", ["todo", "todo"])), "warn")
  })

  await t.test("_index.md có một mục writing → có", () => {
    assert.equal(run((root) => writeIndex(root, "03", ["todo", "writing"])), "allow")
  })

  await t.test("README.md không tính là nội dung tài liệu", () => {
    assert.equal(run((root) => writeFileSync(join(sharedDir(root, "03"), "README.md"), "# (chưa điền)\n")), "warn")
  })

  await t.test("file mục .md cạnh _index.md (todo) → có", () => {
    assert.equal(
      run((root) => {
        writeIndex(root, "03", ["todo"])
        addProjectDoc(root, "03")
      }),
      "allow",
    )
  })

  await t.test("file của tài liệu khác không thoả DOC-03", () => {
    assert.equal(run((root) => addProjectDoc(root, "01")), "warn")
  })
})

// ─── QĐ-13 — theo module, module lệch nhịp ──────────────────────────────────

test("prereq-gate (QĐ-13) — module lệch nhịp: kêu module thiếu, im module đủ", async (t) => {
  const root = makeProject()
  setProfile(root)
  addModuleDoc(root, "ORD", "04") // Đặt hàng đã có Business Rules (docs/ORD/f1/br.md)
  addModule(root, "INV") // Kho đã đăng ký, chưa có gì
  try {
    await t.test("module ĐỦ tài liệu → im lặng", () => {
      assert.equal(
        checkPrereqGate("ve prototype cho Module: ORD", [], { root }).action,
        "allow",
      )
    })

    await t.test("module THIẾU tài liệu → warn, nêu đúng tên module + nơi sống", () => {
      const r = checkPrereqGate("ve prototype cho Module: INV", [], { root })
      assert.equal(r.action, "warn")
      assert.match(r.message, /DOC-04/)
      assert.match(r.message, /INV/, "phải nêu module nào đang thiếu")
      assert.match(r.message, /docs\/INV\/\*\/br\.md/, "phải chỉ nơi DOC sống")
    })

    await t.test("KHÔNG nêu module → im lặng (không kêu oan, không kêu bừa)", () => {
      assert.equal(checkPrereqGate("ve prototype", [], { root }).action, "allow")
    })

    await t.test("một module xong KHÔNG tắt chuông cho module khác", () => {
      // Đây là lý do bỏ phương án "có ≥1 file là đủ" (QĐ-13).
      assert.equal(checkPrereqGate("ve prototype cho Module: ORD", [], { root }).action, "allow")
      assert.equal(checkPrereqGate("ve prototype cho Module: INV", [], { root }).action, "warn")
    })

    await t.test("file đúng tên nằm thẳng dưới docs/{module}/ (không trong feature) → chưa tính", () => {
      writeFileSync(join(root, "docs", "INV", "br.md"), "# lạc chỗ\n", "utf8")
      assert.equal(checkPrereqGate("ve prototype cho Module: INV", [], { root }).action, "warn")
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("prereq-gate (QĐ-13) — intent trộn hai cấp kiểm đúng từng cấp", async (t) => {
  // design-architecture đòi DOC-03 (dự án) + DOC-06 (module) + DOC-13 (dự án).
  const root = makeProject()
  setProfile(root)
  addModuleDoc(root, "ORD", "06")
  addProjectDoc(root, "13")
  try {
    await t.test("thiếu DOC-03 cấp dự án → warn, chỉ nêu DOC-03", () => {
      const r = checkPrereqGate("thiet ke kien truc cho Module: ORD", [], { root })
      assert.equal(r.action, "warn")
      assert.match(r.message, /DOC-03/)
      assert.doesNotMatch(r.message, /DOC-06/, "DOC-06 của ORD đã có — không được kêu")
      assert.doesNotMatch(r.message, /DOC-13/, "DOC-13 đã có — không được kêu")
    })

    await t.test("đủ cả hai cấp → allow", () => {
      addProjectDoc(root, "03")
      assert.equal(
        checkPrereqGate("thiet ke kien truc cho Module: ORD", [], { root }).action,
        "allow",
      )
    })

    await t.test("DOC module-scope KHÔNG được thoả bằng file của module khác", () => {
      addModule(root, "INV")
      const r = checkPrereqGate("thiet ke kien truc cho Module: INV", [], { root })
      assert.equal(r.action, "warn")
      assert.match(r.message, /DOC-06/, "INV chưa có DOC-06 dù ORD đã có")
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("prereq-gate (ADR-047) — DOC-19 prototype ở design/{module}/: feature có file mới tính", async (t) => {
  // implement đòi DOC-06/07 (module), 08/11/12 (dự án), 19 (design/{module}/).
  const root = makeProject()
  setProfile(root)
  for (const d of ["08", "11", "12"]) addProjectDoc(root, d)
  addModuleDoc(root, "ORD", "06")
  addModuleDoc(root, "ORD", "07")
  try {
    await t.test("chưa có design/ORD/ → warn DOC-19", () => {
      const r = checkPrereqGate("viet code cho Module: ORD", [], { root })
      assert.equal(r.action, "warn")
      assert.match(r.message, /DOC-19/)
      assert.match(r.message, /design\/ORD\//)
    })

    await t.test("design/ORD/ chỉ có README → vẫn warn", () => {
      mkdirSync(join(root, "design", "ORD", "dat-hang"), { recursive: true })
      writeFileSync(join(root, "design", "ORD", "dat-hang", "README.md"), "# x\n", "utf8")
      assert.match(checkPrereqGate("viet code cho Module: ORD", [], { root }).message, /DOC-19/)
    })

    await t.test("feature có màn hình HTML → allow", () => {
      writeFileSync(join(root, "design", "ORD", "dat-hang", "index.html"), "<html></html>\n", "utf8")
      assert.equal(checkPrereqGate("viet code cho Module: ORD", [], { root }).action, "allow")
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// ─── R2 — fail-open ─────────────────────────────────────────────────────────

test("prereq-gate (R2) — fail-open: không đọc được mode thì chỉ WARN, không bao giờ block", async (t) => {
  await t.test("chưa có profile.json → warn", () => {
    const root = makeProject()
    try {
      const r = checkPrereqGate("phan tich yeu cau", [], { root })
      assert.equal(r.action, "warn", "thiếu profile không được chặn oan")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  await t.test("profile v1 (chưa khai mode) → warn", () => {
    const root = makeProject()
    setLegacyProfile(root)
    try {
      assert.equal(checkPrereqGate("phan tich yeu cau", [], { root }).action, "warn")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  await t.test("profile.json hỏng JSON → warn, không ném", () => {
    const root = makeProject()
    writeFileSync(join(root, "memory", "profile.json"), "{ hong", "utf8")
    try {
      assert.equal(checkPrereqGate("phan tich yeu cau", [], { root }).action, "warn")
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

test("mã module viết hoa trong ID (ORD-FR-001) ↔ folder viết thường docs/ord/ (convention doc-graph)", () => {
  const root = makeProject()
  setProfile(root)
  try {
    addModule(root, "ord")
    const before = checkPrereqGate("vẽ prototype cho ORD-FR-001", [], { root })
    assert.notEqual(before.action, "allow", "chưa có br.md → phải nhắc thiếu")
    assert.match(before.message, /docs\/ord\/\*\/br\.md/, "chỉ đúng folder có thật, không phải docs/ORD")
    addModuleDoc(root, "ord", "04")
    assert.equal(checkPrereqGate("vẽ prototype cho ORD-FR-001", [], { root }).action, "allow", "br.md của docs/ord/ phải được thấy dù ID viết hoa")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
