import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readFileSync } from "node:fs"
import { join, dirname } from "node:path"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"

import {
  checkLinks, formatLinksReport, loadReviewDays,
  DEFAULT_LINK_REVIEW_DAYS, LINK_CODES, NO_ROLE,
} from "../lib/links.js"

const HERE = dirname(fileURLToPath(import.meta.url))
const BIN = join(HERE, "..", "bin", "links.js")
const TODAY = "2026-11-30"

function tmp() { return mkdtempSync(join(tmpdir(), "dg-links-")) }

function write(root, rel, text) {
  const p = join(root, ...rel.split("/"))
  mkdirSync(join(p, ".."), { recursive: true })
  writeFileSync(p, text, "utf8")
}

/** File link theo khuôn TPL-link (giữ comment cuối dòng như template). */
function linkFile(over = {}, drop = []) {
  const fm = {
    id: "LNK-001",
    kind: "link",
    title: "Quy trình duyệt hồ sơ (bản khách gửi)",
    url: "https://docs.google.com/document/d/abc",
    provider: "google-docs        # google-docs|google-sheets|drive|figma|confluence|sharepoint|notion|other",
    received_from: "email 2026-11-20, phòng nghiệp vụ khách",
    owner_external: "Phòng nghiệp vụ khách",
    teams: "[team-a, team-b]",
    access: "view                 # view|comment|edit|none",
    module: "HSO",
    feature: "duyet-ho-so",
    used_by: "[HSO-BR-001]",
    status: "active               # active|outdated|revoked|archived",
    added_by: "business-analyst",
    added_at: "2026-11-20",
    last_checked: "2026-11-25",
    ...over,
  }
  for (const k of drop) delete fm[k]
  return [
    "---",
    ...Object.entries(fm).map(([k, v]) => `${k}: ${v}`),
    "---",
    "## Nhật ký thay đổi",
    "- 2026-11-25 · ba · khách thêm bước duyệt cấp 2 → báo HSO-BR-001",
    "",
  ].join("\n")
}

function brFile({ status = "draft", derived = ["LNK-001"] } = {}) {
  return [
    "---", "id: HSO-BR-001", "kind: BR", "module: HSO", `status: ${status}`,
    "traces:", `  derived_from: [${derived.join(", ")}]`,
    "---", "# HSO-BR-001 — Duyệt hồ sơ", "",
  ].join("\n")
}

/** Dự án sạch: 1 link + 1 artifact dùng nó + README sổ link + 1 biên bản họp. */
function cleanProject(root, { link = linkFile(), br = brFile() } = {}) {
  write(root, "assets/links/README.md", "# Sổ link\n\nMỗi link một file `LNK-NNN-slug.md`.\n")
  write(root, "assets/links/LNK-001-quy-trinh.md", link)
  write(root, "docs/hso/duyet-ho-so/br.md", br)
  write(root, "assets/meeting-note/2026-11-29-requirement-duyet-ho-so.md", [
    "---", "id: MTG-2026-11-29-01", "kind: meeting", "type: requirement",
    "chair: business-analyst", "date: 2026-11-29", "status: draft", "visibility: internal",
    "---", "# Làm rõ duyệt hồ sơ", "## 7. Link và tài liệu nhắc tới", "- `LNK-001` — đã có trong sổ", "",
  ].join("\n"))
}

function run(root, opts = {}) {
  return checkLinks(root, { today: TODAY, reviewDays: 30, ...opts })
}

function withRoot(fn) {
  const root = tmp()
  try { return fn(root) } finally { rmSync(root, { recursive: true, force: true }) }
}

/** Mỗi ca: đúng 1 cảnh báo, đúng loại. */
function assertOne(r, criterion, addedBy = "business-analyst") {
  assert.equal(r.findings.length, 1, `cần đúng 1 cảnh báo, có: ${JSON.stringify(r.findings, null, 2)}`)
  const f = r.findings[0]
  assert.equal(f.criterion, criterion)
  assert.equal(f.code, LINK_CODES[criterion])
  assert.equal(r.groups.length, 1)
  assert.equal(r.groups[0].added_by, addedBy)
  return f
}

// ── Ca sạch ──────────────────────────────────────────────────────────────────

test("docgraph:links — dự án sạch: 0 cảnh báo (README trong assets/links bị bỏ qua, comment YAML bị bỏ)", () => {
  withRoot(root => {
    cleanProject(root)
    const r = run(root)
    assert.deepEqual(r.findings, [])
    assert.equal(r.stats.links, 1)
    assert.match(formatLinksReport(r), /^\[docgraph:links\] OK — 1 link, không cảnh báo/)
  })
})

test("docgraph:links — không có assets/: 0 link, 0 cảnh báo", () => {
  withRoot(root => {
    const r = run(root)
    assert.equal(r.stats.links, 0)
    assert.deepEqual(r.findings, [])
  })
})

// ── 8 tiêu chí — mỗi ca đúng 1 cảnh báo ──────────────────────────────────────

test("tiêu chí 1 — link active có last_checked cũ hơn N ngày", () => {
  withRoot(root => {
    cleanProject(root, { link: linkFile({ last_checked: "2026-10-01" }) })
    const f = assertOne(run(root), 1)
    assert.equal(f.link, "LNK-001")
    assert.match(f.message, /60 ngày/)
  })
})

test("tiêu chí 1 — đúng N ngày chưa tính là cũ; N đọc từ tham số", () => {
  withRoot(root => {
    cleanProject(root, { link: linkFile({ last_checked: "2026-10-31" }) })
    assert.equal(run(root).findings.length, 0)              // 30 ngày, N = 30
    assertOne(run(root, { reviewDays: 29 }), 1)              // 30 ngày, N = 29
  })
})

test("tiêu chí 1 — miễn cho provider file|research|survey; tiêu chí khác vẫn áp (#44 F9)", () => {
  for (const provider of ["file", "research", "survey"]) {
    withRoot(root => {
      // nguồn tĩnh: last_checked cũ 60 ngày vẫn 0 cảnh báo
      cleanProject(root, { link: linkFile({ provider, last_checked: "2026-10-01" }) })
      assert.deepEqual(run(root).findings, [], `provider ${provider} vẫn bị tiêu chí 1`)
    })
    withRoot(root => {
      // miễn đúng tiêu chí 1, không miễn cả bản ghi
      cleanProject(root, { link: linkFile({ provider, last_checked: "2026-10-01", used_by: "[]" }) })
      assertOne(run(root), 2)
    })
  }
  withRoot(root => {
    // provider online vẫn bị tiêu chí 1 — canh phạm vi miễn không nới ra mọi provider
    cleanProject(root, { link: linkFile({ provider: "notion", last_checked: "2026-10-01" }) })
    assertOne(run(root), 1)
  })
})

test("tiêu chí 2 — link active mà used_by rỗng", () => {
  withRoot(root => {
    cleanProject(root, { link: linkFile({ used_by: "[]" }) })
    assertOne(run(root), 2)
  })
})

test("tiêu chí 3 — used_by trỏ ID không có trong graph", () => {
  withRoot(root => {
    cleanProject(root, { link: linkFile({ used_by: "[HSO-BR-001, HSO-FR-999]" }) })
    const f = assertOne(run(root), 3)
    assert.match(f.message, /HSO-FR-999/)
    assert.doesNotMatch(f.message, /HSO-BR-001/)
  })
})

test("tiêu chí 4 — artifact derived_from LNK không tồn tại", () => {
  withRoot(root => {
    cleanProject(root, { br: brFile({ derived: ["LNK-001", "LNK-099"] }) })
    const f = assertOne(run(root), 4, NO_ROLE)
    assert.equal(f.link, "LNK-099")
    assert.equal(f.artifact, "HSO-BR-001")
    assert.equal(f.file, "docs/hso/duyet-ho-so/br.md")
  })
})

test("tiêu chí 5 — artifact approved có derived_from link chưa có snapshot", () => {
  withRoot(root => {
    cleanProject(root, { br: brFile({ status: "approved" }) })
    const f = assertOne(run(root), 5)
    assert.equal(f.artifact, "HSO-BR-001")
    assert.equal(f.link, "LNK-001")
  })
})

test("tiêu chí 5 — approved nhưng link đã có snapshot: 0 cảnh báo", () => {
  withRoot(root => {
    cleanProject(root, {
      br: brFile({ status: "approved" }),
      link: linkFile({ snapshot: "assets/archive/LNK-001-2026-11-28.pdf   # tuỳ chọn" }),
    })
    assert.equal(run(root).findings.length, 0)
  })
})

test("tiêu chí 6 — hai file cùng url", () => {
  withRoot(root => {
    cleanProject(root)
    write(root, "assets/links/LNK-002-quy-trinh-ban-2.md",
      linkFile({ id: "LNK-002", added_by: "solution-architect", added_at: "2026-11-22" }))
    const f = assertOne(run(root), 6, "solution-architect")   // gán cho link thêm sau
    assert.equal(f.link, "LNK-002")
    assert.match(f.message, /LNK-001/)
  })
})

test("tiêu chí 7 — status revoked mà còn artifact used_by chưa deprecated", () => {
  withRoot(root => {
    cleanProject(root, { link: linkFile({ status: "revoked" }) })
    const f = assertOne(run(root), 7)
    assert.match(f.message, /HSO-BR-001/)
  })
})

test("tiêu chí 7 — access none mà còn artifact used_by chưa deprecated", () => {
  withRoot(root => {
    cleanProject(root, { link: linkFile({ access: "none" }) })
    assertOne(run(root), 7)
  })
})

test("tiêu chí 7 — artifact dùng link đã deprecated: 0 cảnh báo", () => {
  withRoot(root => {
    cleanProject(root, { link: linkFile({ status: "revoked" }), br: brFile({ status: "deprecated" }) })
    assert.equal(run(root).findings.length, 0)
  })
})

test("tiêu chí 8 — thiếu trường bắt buộc", () => {
  withRoot(root => {
    cleanProject(root, { link: linkFile({}, ["owner_external"]) })
    const f = assertOne(run(root), 8)
    assert.match(f.message, /owner_external/)
  })
})

// ── Nhóm theo added_by ───────────────────────────────────────────────────────

test("output nhóm theo added_by; nhóm chưa rõ vai xếp cuối", () => {
  withRoot(root => {
    cleanProject(root, { br: brFile({ derived: ["LNK-001", "LNK-099"] }) })
    write(root, "assets/links/LNK-003-figma.md", linkFile({
      id: "LNK-003", url: "https://figma.com/file/x", added_by: "designer", used_by: "[]",
    }))
    const r = run(root)
    assert.deepEqual(r.groups.map(g => g.added_by), ["designer", NO_ROLE])
    const text = formatLinksReport(r)
    assert.match(text, /^designer \(1\):$/m)
    assert.match(text, /\[link-orphan\] LNK-003/)
    assert.ok(text.indexOf("designer (1):") < text.indexOf(`${NO_ROLE} (1):`))
  })
})

// ── N từ rules.json ──────────────────────────────────────────────────────────

test("loadReviewDays — đọc link_review_days; thiếu khoá/thiếu file → mặc định có nêu nguồn; sai kiểu → lỗi", () => {
  withRoot(root => {
    const p = join(root, "rules.json")
    writeFileSync(p, JSON.stringify({ link_review_days: 45 }))
    assert.deepEqual(loadReviewDays(p), { days: 45, source: "rules.json → link_review_days" })

    writeFileSync(p, JSON.stringify({ roles: [] }))
    const d = loadReviewDays(p)
    assert.equal(d.days, DEFAULT_LINK_REVIEW_DAYS)
    assert.equal(DEFAULT_LINK_REVIEW_DAYS, 30)
    assert.match(d.source, /mặc định/)

    assert.equal(loadReviewDays(join(root, "khong-co.json")).days, 30)

    writeFileSync(p, JSON.stringify({ link_review_days: "30" }))
    assert.throws(() => loadReviewDays(p), /số nguyên dương/)
  })
})

test("checkLinks dùng N từ rules.json khi không truyền reviewDays; báo cáo in N + nguồn", () => {
  withRoot(root => {
    const p = join(root, "rules.json")
    writeFileSync(p, JSON.stringify({ link_review_days: 10 }))
    cleanProject(root, { link: linkFile({ last_checked: "2026-11-15" }) })   // 15 ngày
    const r = checkLinks(root, { today: TODAY, rulesPath: p })
    assert.equal(r.stats.reviewDays, 10)
    assertOne(r, 1)
    assert.match(formatLinksReport(r), /hạn kiểm 10 ngày \(rules\.json → link_review_days\)/)
  })
})

// ── Không có lệnh mạng ───────────────────────────────────────────────────────

test("docgraph:links không có lệnh mạng nào — bin/links.js, lib/links.js và mọi import nội bộ", () => {
  const NET_SPEC = /fetch\(|require\(['"]https?|from ['"]node:https?|from ['"]node:net/
  const NET_WIDE = /\bfetch\b|https?|from ['"](node:)?(net|tls|dgram|dns|http2|child_process|undici)['"]|import\(/i
  const seen = new Set()
  const queue = [BIN]
  while (queue.length) {
    const f = queue.pop()
    if (seen.has(f)) continue
    seen.add(f)
    const src = readFileSync(f, "utf8")
    assert.equal(NET_SPEC.test(src), false, `${f}: có lệnh mạng`)
    assert.equal(NET_WIDE.test(src), false, `${f}: có dấu hiệu gọi mạng / tiến trình ngoài`)
    for (const m of src.matchAll(/from\s+["'](\.{1,2}\/[^"']+)["']/g)) queue.push(join(dirname(f), m[1]))
  }
  const names = [...seen].map(f => f.replace(/\\/g, "/").split("/").slice(-2).join("/"))
  for (const must of ["bin/links.js", "lib/links.js", "lib/parser.js", "lib/indexer.js"]) {
    assert.ok(names.includes(must), `đã soát ${must}`)
  }
})

// ── CLI ──────────────────────────────────────────────────────────────────────

test("bin/links.js — exit 0 cả khi có cảnh báo; không có assets/ → OK 0 link", () => {
  withRoot(root => {
    const empty = execFileSync("node", [BIN, root], { encoding: "utf8" })
    assert.match(empty, /\[docgraph:links\] OK — 0 link/)

    // CLI dùng ngày thật → last_checked ở tương lai để tiêu chí 1 không lẫn vào
    cleanProject(root, { link: linkFile({ used_by: "[]", last_checked: "2999-01-01" }) })
    // execFileSync ném lỗi nếu exit ≠ 0
    const out = execFileSync("node", [BIN, root], { encoding: "utf8" })
    assert.match(out, /business-analyst \(1\):/)
    assert.match(out, /\[link-orphan\]/)
  })
})
