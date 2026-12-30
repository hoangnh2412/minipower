/**
 * Golden test cho rules-as-data (R3). Khoá:
 *  - rules.json phủ đủ DOC-01..18, mọi phase hợp lệ.
 *  - Nhãn phase suy ra khớp chuỗi cũ (không regress message hook).
 *  - Regex edit/breadth sinh từ keyword match đúng như bản hardcode cũ.
 *  - bảng generated đồng bộ rules.json (chạy gen --check).
 */

import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import {
  RULES,
  PHASE_BY_DOC,
  PHASE_ORDER,
  PHASE_LABEL,
  EDIT_VERBS,
  BREADTH,
  DOC_SHORT,
  PHASE_META,
  ROLES,
  PREREQ_BY_INTENT,
  DOC_SCOPE,
  GATE_LEVELS,
  APPROVAL_SOURCE_KINDS,
  PROFILE_PROVIDERS,
  PROJECT_SURFACES,
  INSTALL_EXCLUDE_PREFIXES,
  formatDocRanges,
  stripDiacritics,
  docLabel,
  docScope,
  docForPath,
  DOC_PATHS,
  stateForPhase,
  roleForPhase,
  matchIntents,
  gateLevel,
  requiresForIntent,
} from "../lib/rules.js"
import { ROOT, listLeafSkills } from "../lib/skill-catalog.js"

const HOOKS = dirname(dirname(fileURLToPath(import.meta.url)))

test("rules.json — phủ đủ DOC liên tục, phase hợp lệ", () => {
  const docKeys = Object.keys(PHASE_BY_DOC)
  assert.ok(docKeys.length > 0, "phase_by_doc phải có ít nhất 1 DOC")
  const maxDoc = Math.max(...docKeys.map(Number))
  for (let i = 1; i <= maxDoc; i++) {
    const key = String(i).padStart(2, "0")
    assert.ok(PHASE_BY_DOC[key], `thiếu ${key}`)
    assert.ok(PHASE_ORDER.includes(PHASE_BY_DOC[key]), `phase lạ cho ${key}: ${PHASE_BY_DOC[key]}`)
  }
  assert.equal(docKeys.length, maxDoc, "phase_by_doc phải liên tục từ 01 đến max")
})

test("PHASE_LABEL — suy ra khớp chuỗi cũ", () => {
  assert.equal(PHASE_LABEL.discovery, "discovery (DOC-01–03)")
  assert.equal(PHASE_LABEL.requirements, "requirements (DOC-04–07, 13, 19)")
  assert.equal(PHASE_LABEL.architecture, "architecture (DOC-08–12)")
  assert.equal(PHASE_LABEL.planning, "planning (DOC-14–15)")
  assert.equal(PHASE_LABEL.delivery, "delivery (DOC-16–17)")
  assert.equal(PHASE_LABEL["change-control"], "change-control (DOC-18)")
})

test("formatDocRanges — gom dải liên tục, tách quãng đứt", () => {
  assert.equal(formatDocRanges([1, 2, 3]), "01–03")
  assert.equal(formatDocRanges([4, 5, 6, 7, 13]), "04–07, 13")
  assert.equal(formatDocRanges([18]), "18")
  assert.equal(formatDocRanges([16, 17]), "16–17")
})

test("EDIT_VERBS — match cả có dấu (đã strip) lẫn Anh", () => {
  for (const w of ["sửa", "cập nhật", "viết", "thêm", "update", "edit", "write", "review"]) {
    assert.ok(EDIT_VERBS.test(stripDiacritics(w.toLowerCase())), `miss verb: ${w}`)
  }
  assert.ok(!EDIT_VERBS.test(stripDiacritics("xem gì đó")))
})

test("BREADTH — match từ khoá độ rộng", () => {
  for (const w of ["toàn bộ", "all modules", "đồng bộ hết", "review all"]) {
    assert.ok(BREADTH.test(stripDiacritics(w.toLowerCase())), `miss breadth: ${w}`)
  }
})

test("rules.json giữ đủ danh sách keyword không rỗng", () => {
  assert.ok(RULES.edit_verbs.length >= 5)
  assert.ok(RULES.breadth_words.length >= 3)
})

test("bảng generated đồng bộ rules.json (gen --check)", () => {
  // Nếu lệch, execFileSync ném (exit 1) → test fail với stderr hướng dẫn.
  execFileSync("node", [join(HOOKS, "gen-agents-doc.js"), "--check"], { encoding: "utf8" })
})

// ─── N1/N2/N3/N4 — dữ liệu bổ sung ──────────────────────────────────────────

test("doc_short (N4) — phủ đủ DOC-01..19, không ngoặc lồng", () => {
  for (let i = 1; i <= 19; i++) {
    const key = String(i).padStart(2, "0")
    assert.ok(DOC_SHORT[key], `thiếu doc_short ${key}`)
    assert.ok(!/[()]/.test(DOC_SHORT[key]), `doc_short ${key} có ngoặc → docLabel lồng`)
  }
  assert.equal(docLabel("06"), "DOC-06 (SRS)")
  assert.equal(docLabel(3), "DOC-03 (BRD)")
})

test("phase_meta (N2) — mọi phase có state+role, role trỏ ROLES hợp lệ", () => {
  const roleIds = new Set(ROLES.map((r) => r.id))
  for (const phase of PHASE_ORDER) {
    const meta = PHASE_META[phase]
    assert.ok(meta && meta.state && meta.role, `phase ${phase} thiếu state/role`)
    // role có thể là nhiều vai nối bằng " / " — mỗi token phải là id vai hợp lệ.
    for (const id of meta.role.split("/").map((s) => s.trim())) {
      assert.ok(roleIds.has(id), `phase ${phase}: role lạ "${id}"`)
    }
  }
  assert.equal(stateForPhase("architecture"), "Design")
  assert.equal(roleForPhase("architecture"), "solution-architect")
  assert.equal(stateForPhase("phase-khong-ton-tai"), "phase-khong-ton-tai")
})

// roles (12 vai, ADR-047 QĐ-3) — test riêng ở roles.test.js.

test("prereq_by_intent (N1) — requires trỏ DOC hợp lệ, keyword không dấu", () => {
  assert.ok(PREREQ_BY_INTENT.length >= 3)
  for (const it of PREREQ_BY_INTENT) {
    assert.ok(it.keywords.length >= 1, `intent ${it.id} không keyword`)
    for (const k of it.keywords) {
      assert.equal(k, stripDiacritics(k.toLowerCase()), `keyword "${k}" phải strip+lower để match norm`)
    }
    for (const d of it.requires) {
      assert.ok(PHASE_BY_DOC[d], `intent ${it.id}: DOC lạ "${d}"`)
    }
  }
})

test("matchIntents (N1) — nhận diện intent từ prompt đã strip", () => {
  const hit = matchIntents(stripDiacritics("giúp tôi viết code cho module billing".toLowerCase()))
  assert.ok(hit.some((h) => h.id === "implement"), "miss intent implement")
  assert.equal(matchIntents(stripDiacritics("chào bạn".toLowerCase())).length, 0)
})

test("intent prototype (A3) — nhận diện, requires DOC-04 (Business Rules đã chốt)", () => {
  const proto = PREREQ_BY_INTENT.find((it) => it.id === "prototype")
  assert.ok(proto, "thiếu intent prototype")
  assert.deepEqual(proto.requires, ["04"])
  assert.ok(matchIntents(stripDiacritics("vẽ prototype cho module billing".toLowerCase())).some((h) => h.id === "prototype"))
  // implement (viết code) nay cần cả prototype DOC-19.
  const impl = PREREQ_BY_INTENT.find((it) => it.id === "implement")
  assert.ok(impl.requires.includes("19"), "implement phải yêu cầu DOC-19 prototype")
})

// ─── ADR-020 — doc_scope + mức gate khai thẳng ──────────────────────────────

test("doc_scope (QĐ-13) — phủ đủ DOC-01..19, chỉ project|module, khớp cây docs/ §2b", () => {
  for (let i = 1; i <= 19; i++) {
    const key = String(i).padStart(2, "0")
    const s = DOC_SCOPE[key]
    assert.ok(s, `thiếu doc_scope ${key}`)
    assert.ok(s === "project" || s === "module", `doc_scope ${key} lạ: "${s}"`)
  }
  // DOC sống trong từng module (docs/{module}/{feature}/, design/{module}/) — rules.json → doc_paths.
  for (const d of ["04", "05", "06", "07", "16", "19"]) {
    assert.equal(docScope(d), "module", `DOC-${d} phải là module-scoped`)
  }
  // BRD / SAD / Data model / Plan … ở cấp dự án.
  for (const d of ["01", "02", "03", "08", "11", "12", "15", "17", "18"]) {
    assert.equal(docScope(d), "project", `DOC-${d} phải là project-scoped`)
  }
  assert.equal(docScope("99"), "project", "DOC lạ → mặc định an toàn là project")
})

test("doc_scope — intent trộn hai cấp vẫn diễn đạt được (lý do chọn theo DOC, không theo intent)", () => {
  // design-architecture đòi DOC-03 (dự án) + DOC-06 (module) + DOC-13 (dự án).
  // Nếu gắn scope vào intent thì buộc phải chọn một → sai một nửa.
  const da = PREREQ_BY_INTENT.find((it) => it.id === "design-architecture")
  const scopes = new Set(da.requires.map(docScope))
  assert.deepEqual([...scopes].sort(), ["module", "project"])
})

test("docForPath (ADR-047 đợt 3) — đường dẫn → DOC suy ngược doc_paths, không bảng tay", () => {
  for (const [doc, pattern] of Object.entries(DOC_PATHS)) {
    const sample = pattern.replace("{module}", "billing").replace("*", "dat-hang") + (pattern.endsWith("/") ? "01-muc.md" : "")
    assert.equal(docForPath(sample), doc, `${sample} → DOC-${doc}`)
    assert.equal(docForPath(sample.split("/").join("\\")), doc, `${sample} (dấu \\)`)
    // neo đầu: mẫu là đường dẫn tương đối gốc dự án — nằm sâu hơn / trong URL không khớp
    assert.equal(docForPath(`frontend/src/${sample}`), null, `frontend/src/${sample}`)
    assert.equal(docForPath(`https://example.com/${sample}`), null, `URL …/${sample}`)
  }
  assert.equal(docForPath("D:/proj/docs/_shared/sad/01.md"), null, "path tuyệt đối phải đưa về tương đối trước")
  assert.equal(docForPath("docs/_shared/brd/_index.md"), "03", "đầu mục thuộc chính tài liệu đó")
  assert.equal(docForPath("docs/_template/feature/fr.md"), null, "folder `_` không phải module")
  assert.equal(docForPath("docs/billing/fr.md"), null, "fr.md phải nằm trong folder feature")
  assert.equal(docForPath("docs/_shared/brd"), null, "folder trần, chưa xuống file")
  assert.equal(docForPath("design/README.md"), null, "design/ cần folder module")
  assert.equal(docForPath(""), null)
  assert.equal(docForPath(undefined), null)
})

test("link_review_days — số nguyên dương (docgraph:links đọc khoá này)", () => {
  assert.ok(Number.isInteger(RULES.link_review_days) && RULES.link_review_days > 0, `${RULES.link_review_days}`)
})

test("roles.writes — sổ CR: BA viết CR-*.md, PM giữ cr-register.md (ADR-047 đợt 3)", () => {
  const writes = (id) => ROLES.find((r) => r.id === id).writes
  assert.ok(writes("business-analyst").includes("docs/_shared/changes/CR-*.md"))
  assert.ok(writes("business-analyst").includes("docs/_shared/changes/CR-*/**"), "CR dạng folder (migrate giữ nguyên)")
  assert.ok(writes("project-manager").includes("docs/_shared/changes/cr-register.md"))
})

test("protected_paths (#49) — vùng khoá mọi caller: không rỗng, hẹp hơn `.minipower/` trần", () => {
  const paths = RULES.protected_paths
  assert.ok(Array.isArray(paths) && paths.length > 0, "protected_paths phải là danh sách khác rỗng")
  for (const p of paths) {
    assert.equal(typeof p, "string", `${p}`)
    assert.equal(p.trim(), p, `"${p}" có khoảng trắng thừa`)
    assert.ok(!p.startsWith("/") && !p.includes("..") && !p.includes("\\"), `"${p}": mẫu tương đối gốc dự án, dấu /`)
    assert.ok(
      !/^\.minipower\/?(\*\*)?$/.test(p),
      `"${p}": khoá cả .minipower/ sẽ chặn oan file dự án ghi hợp lệ (clients.json, snap-*.json, minipower.sqlite, VERSION)`,
    )
  }
  // khoá có chủ đích: `.minipower/core` ở dự án đích là junction trỏ vào repo nguồn minipower
  assert.ok(paths.includes(".minipower/core/**"), "thiếu mẫu .minipower/core/**")
  // #54 QĐ 6.3 — cho agent chính sửa settings là cho nó TỰ GỠ HOOK của chính mình
  assert.ok(paths.includes(".claude/settings.json"), "thiếu .claude/settings.json")
  assert.ok(paths.includes(".claude/settings.local.json"), "thiếu .claude/settings.local.json")
})

test("main_agent_writes (#54 hình a) — vùng ghi agent chính: không rỗng, không trùng role_common_writes, workflow.yaml không vai nào giữ", () => {
  const paths = RULES.main_agent_writes
  assert.ok(Array.isArray(paths) && paths.length > 0, "main_agent_writes phải là danh sách khác rỗng")
  for (const p of paths) {
    assert.equal(typeof p, "string", `${p}`)
    assert.equal(p.trim(), p, `"${p}" có khoảng trắng thừa`)
    assert.ok(!p.startsWith("/") && !p.includes("..") && !p.includes("\\"), `"${p}": mẫu tương đối gốc dự án, dấu /`)
    assert.ok(!RULES.role_common_writes.includes(p), `"${p}" đã nằm trong role_common_writes — bỏ dòng thừa`)
  }
  // `workflow.yaml` là SỔ PHÁN XỬ các vai: vai nào ghi được nó thì tự đánh done cho bước của mình và
  // tự thêm approvals ⇒ vô hiệu toàn bộ gate. Bất biến này canh cả hai chiều, không chỉ một.
  assert.ok(paths.includes("workflows/*/workflow.yaml"), "thiếu workflows/*/workflow.yaml")
  for (const r of ROLES) {
    assert.ok(!r.writes.includes("workflows/*/workflow.yaml"), `vai ${r.id} không được giữ workflow.yaml`)
  }
})

test("roles[].must_read (#50) — mọi vai khai, file có thật trên đĩa, anchor khớp heading thật", () => {
  /** Slug kiểu GitHub: thường hoá, bỏ ký tự không phải chữ / số / `-` / `_` / khoảng trắng, khoảng trắng → `-`. */
  const slug = (h) => h.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").trim().replace(/ /g, "-")
  const slugsOf = new Map()
  const headings = (file) => {
    if (!slugsOf.has(file)) {
      const text = readFileSync(join(ROOT, ...file.split("/")), "utf8")
      slugsOf.set(
        file,
        new Set(text.split(/\r?\n/).filter((l) => /^#{1,6} \S/.test(l)).map((l) => slug(l.replace(/^#+ /, "")))),
      )
    }
    return slugsOf.get(file)
  }
  for (const r of ROLES) {
    assert.ok(r.must_read.length >= 1, `${r.id}: thiếu must_read`)
    for (const entry of r.must_read) {
      const i = entry.indexOf("#")
      assert.ok(i > 0, `${r.id}: "${entry}" thiếu anchor`)
      const [file, anchor] = [entry.slice(0, i), entry.slice(i + 1)]
      assert.ok(existsSync(join(ROOT, ...file.split("/"))), `${r.id}: "${file}" không có trên đĩa`)
      assert.ok(headings(file).has(anchor), `${r.id}: "${file}" không có heading nào ra anchor "${anchor}" — đổi tên mục thì sửa rules.json`)
    }
    assert.equal(new Set(r.must_read).size, r.must_read.length, `${r.id}: must_read trùng dòng`)
  }
  // tiền đề của chính test này: hàm slug dựng lại đúng anchor của § đang dùng
  assert.ok(headings("contracts/shared-conventions.md").has("viết-code--luật-ứng-xử-của-agent"))
})

test("gate_levels — số khai, chỉ nhận mức máy hiểu", () => {
  // prereq-gate ra mắt ở mức cảnh báo (#3 §9 / #11); dec-gate đã bỏ (QĐ-11).
  assert.ok(["block", "warn", "off"].includes(GATE_LEVELS.prereq), `prereq lạ: ${GATE_LEVELS.prereq}`)
  assert.equal(GATE_LEVELS.dec, undefined, "khoá gate \"dec\" đã bỏ (QĐ-11)")

  assert.equal(gateLevel("prereq"), GATE_LEVELS.prereq)
  assert.equal(gateLevel("gate-khong-ton-tai"), "off")
  assert.equal(gateLevel(undefined), "off")
})

test("requiresForIntent — đúng danh sách requires khai trong rules.json", () => {
  assert.deepEqual(requiresForIntent("implement"), ["06", "07", "08", "11", "12", "19"])
  assert.deepEqual(requiresForIntent("test"), ["06", "07", "16"])
  assert.deepEqual(requiresForIntent("prototype"), ["04"])
  assert.deepEqual(requiresForIntent("intent-khong-ton-tai"), [])
})

test("approval_source_kinds (QĐ-12) — đúng 3 loại tách rời", () => {
  assert.deepEqual(APPROVAL_SOURCE_KINDS, ["docs", "tasks", "code"])
})

test("project_surfaces (ADR-038) — docs mặc định, code opt-in, path = id", () => {
  assert.deepEqual(
    PROJECT_SURFACES.map((s) => s.id),
    ["docs", "backend", "frontend", "mobile", "autotest", "design", "data", "ops"],
  )
  assert.equal(PROJECT_SURFACES.find((s) => s.id === "docs").default, true)
  for (const s of PROJECT_SURFACES) {
    assert.equal(s.path, s.id, s.id)
    if (s.id !== "docs") assert.equal(s.default, false, s.id)
    assert.ok(s.role && s.label)
  }
})

test("profile_providers (ADR-033) — enum bốn mặt", () => {
  assert.deepEqual(PROFILE_PROVIDERS.docs, ["local", "outline"])
  assert.deepEqual(PROFILE_PROVIDERS.tasks, ["openproject", "lark", "github", "none"])
  assert.deepEqual(PROFILE_PROVIDERS.chat, ["slack", "lark", "none"])
  assert.deepEqual(PROFILE_PROVIDERS.code, ["gitlab", "local"])
})

test("install_exclude_prefixes (ADR-047 đợt 2) — tiền tố lá install không cài: toolbox + work", () => {
  // khoá có chủ đích: chủ repo chốt đúng hai tiền tố này tới đợt 4 — đổi là đổi hành vi cài
  assert.deepEqual(INSTALL_EXCLUDE_PREFIXES, ["minipower-toolbox-", "minipower-work-"])
  const names = listLeafSkills().map((s) => s.name)
  for (const p of INSTALL_EXCLUDE_PREFIXES) {
    assert.match(p, /^minipower-[a-z0-9]+-$/, `${p}: tiền tố phải dạng minipower-<loại>-`)
    assert.ok(names.some((n) => n.startsWith(p)), `${p}: không lá nào mang tiền tố này — khoá chết`)
  }
  assert.ok(!INSTALL_EXCLUDE_PREFIXES.some((p) => "minipower-router".startsWith(p)), "dispatcher luôn được cài")
})
