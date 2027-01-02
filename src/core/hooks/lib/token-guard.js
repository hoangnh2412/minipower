/**
 * Minipower — token guard @ beforeSubmitPrompt.
 * SSOT. Hợp nhất từ minipower-token-guard.{sh,ps1} + token-guard.ts.
 *
 * Trả về quyết định thuần (không print/exit) để vừa test được vừa import được
 * từ shim mỗi nền tảng.
 *
 * @typedef {{action:"allow", tier?:"micro", note?:string}
 *          |{action:"warn", message:string}
 *          |{action:"block", message:string}} GuardResult
 *
 * Khác biệt có chủ đích so với các bản cũ (xem ADR §7b):
 *   [FIX-1] Động từ sửa + từ khoá độ rộng: chuẩn hoá bỏ dấu tiếng Việt trước khi
 *           match, và gộp cả Việt lẫn Anh (update|edit|write). Diệt class bug
 *           .ps1 (không dấu, thiếu chữ có dấu) vs .sh/.ts (có dấu, thiếu update).
 *   [FIX-3] hasDoc = /DOC-\d{2}/ — phủ DOC-01…DOC-18 (Q8=A). Bản cũ /DOC-0[0-9]/
 *           bỏ sót DOC-10…DOC-18 → cảnh báo sai ở 9/18 tài liệu.
 *   [FIX-4] module: không phân biệt hoa thường (đã có sẵn ở .ts).
 *   [FIX-6] @docs / @docs/_shared: tag giữa câu (không chỉ cuối prompt).
 *   [FIX-7] Cursor @ folder → path nằm trong attachments, không còn chữ
 *           "@docs/…" trong prompt. Soi cả filePaths (giống auto-routing).
 *
 * Cây docgraph (ADR-047 đợt 3): module = `docs/<module>/` (không bắt đầu bằng `_`);
 * tài liệu dùng chung = `docs/_shared/`. "Quá rộng" = @ cả `docs/` (mọi module) hoặc cả
 * `docs/_shared/` (mọi tài liệu dùng chung) mà chưa xuống file.
 */

import { shouldBypass } from "./bypass.js"
import { projectRoot } from "./profile-guard.js"
import { projectRelative, promptPaths } from "./project-paths.js"
// [R3] stripDiacritics + EDIT_VERBS/BREADTH sinh từ rules.json (SSOT) — không hardcode.
import { stripDiacritics, EDIT_VERBS, BREADTH } from "./rules.js"

const HAS_PHASE = /Phase:\s*(discovery|requirements|architecture|planning|delivery|change-control)/i

// [R2 / tầng] Micro = sửa bề mặt, KHÔNG đổi nội dung/quyết định (typo, format,
// version, wording, thêm 1 dòng đã soạn). Chỉ dùng để HẠ cảnh báo scope — không
// bỏ gate thật (agent vẫn tự phân tầng theo SKILL.md). Cố ý tight: cần tín hiệu
// micro dương; breadth / việc nặng ⇒ KHÔNG micro.
//
// [#70] ĐÃ GỠ phép đếm **độ dài prompt** (`words > 20` ⇒ không micro). Độ dài câu yêu cầu không phải
// đặc tính của công việc: một issue mô tả kỹ một lỗi 1 dòng bị đẩy lên full, còn "sửa 1 dòng trong
// contracts/handoff.md" (cam kết chung, ≥4 nơi dựa vào) lọt xuống micro. Tầng thật chấm bằng phiếu
// `lib/complexity.js` trên đặc tính việc; tín hiệu dưới đây chỉ còn là **ước lượng bề mặt**.
const MICRO_SIGNAL =
  /\b(typo|sai chinh ta|chinh ta|loi danh may|danh may|format|dinh dang|can le|can cot|thang cot|thang hang|xuong dong|dau cau|wording|van phong|doi version|cap nhat version|version \d|metadata|them 1 dong|them mot dong|1 row|1 hang)\b/
const MICRO_EXCLUDE =
  /module moi|moi module|doi kien truc|thay doi kien truc|kien truc moi|adr moi|doc moi|tai lieu moi/

/**
 * Có **tín hiệu** micro trên bề mặt prompt không — ước lượng, KHÔNG phải verdict tầng (#70).
 * Không đếm độ dài prompt; loại trừ breadth / việc nặng.
 * @param {string} norm text đã stripDiacritics + toLowerCase
 */
export function isMicroTask(norm) {
  if (BREADTH.test(norm) || MICRO_EXCLUDE.test(norm)) return false
  return MICRO_SIGNAL.test(norm)
}

/** Chuẩn hoá path attachment (absolute hoặc relative) để so khớp. */
function normPath(path) {
  return String(path || "")
    .replace(/\\/g, "/")
    .replace(/\/+$/, "")
    .toLowerCase()
}

/** Attachment là folder docs/ hoặc docs/_shared (chưa xuống file). [FIX-7] */
function isBroadDocsAttachment(path) {
  const n = normPath(path)
  return /(?:^|\/)docs$/.test(n) || /(?:^|\/)docs\/_shared$/.test(n)
}

/**
 * `docs/<module>` — segment không bắt đầu bằng '_' (loại _shared, _governance, _template), không phải file.
 * So trên đường dẫn **tương đối gốc dự án**, neo đầu chuỗi (như prereq-gate, 3.R): `https://…/docs/latest/…`
 * hay `frontend/src/docs/…` không phải module.
 */
const MODULE_SEG = /^docs\/(?!_)[A-Za-z0-9][\w-]*(?![\w.-])/
/** Tài liệu dùng chung cấp dự án — scope target thay cho module. */
const SHARED_SEG = /(?<![\w-])_shared(?![\w-])/i
/** @ (hoặc attachment) trỏ tới một file `.md` cụ thể dưới docs/. */
const AT_FILE = /@docs[/\\]\S+\.md\b/i
const DOCS_FILE = /(?:^|[/\\])docs[/\\].+\.md$/i

/**
 * @param {string|null|undefined} prompt
 * @param {string[]|null|undefined} [filePaths] paths từ Cursor attachments
 * @param {{root?:string}|null|undefined} [opts] gốc dự án để đưa attachment tuyệt đối về tương đối
 * @returns {GuardResult}
 */
export function checkTokenGuard(prompt, filePaths, opts) {
  const p = prompt || ""
  const files = (filePaths || []).filter(Boolean)
  if (!p.trim() && files.length === 0) return { action: "allow" }
  if (shouldBypass(p)) return { action: "allow" }

  const lower = p.toLowerCase()
  const norm = stripDiacritics(lower)

  const hasPhase = HAS_PHASE.test(p)

  // Nhận diện module theo 4 cách: khai "Module:", đường dẫn docs/<module> trong prompt
  // hoặc attachment, ID có prefix module. <module> KHÔNG bắt đầu bằng '_'.
  const root = projectRoot(opts?.root)
  const isModulePath = (path) => MODULE_SEG.test(projectRelative(path, root) || "")
  let hasModule = /module:\s*[a-z0-9_-]+/i.test(lower)
  if (!hasModule && promptPaths(p).some(isModulePath)) hasModule = true
  if (!hasModule && files.some(isModulePath)) hasModule = true
  if (!hasModule && /\b[A-Z][A-Z0-9]{1,5}-(FR|UC|BR|AC|NFR|ADR)-[0-9]{2,}\b/.test(p)) hasModule = true

  const hasShared = SHARED_SEG.test(p) || files.some((f) => SHARED_SEG.test(f))
  const hasDoc = /DOC-\d{2}/.test(p) || files.some((f) => /DOC-\d{2}/i.test(f)) // [FIX-3]
  const hasAtFile = AT_FILE.test(p) || files.some((f) => DOCS_FILE.test(String(f)))

  // BLOCK — @ cả thư mục (chưa trỏ vào file cụ thể). Tag có thể ở BẤT KỲ
  // vị trí trong prompt (Cursor cho @ giữa câu). Neo theo ranh giới tag:
  // sau @docs hoặc @docs/_shared chỉ còn khoảng trắng / dấu câu / hết chuỗi
  // — không phải segment path tiếp (vd. billing/, brd/…). [FIX-6]
  // Cursor @ picker: path vào attachments, prompt có thể không còn chữ "@docs". [FIX-7]
  const broadInPrompt =
    /@docs[/\\]?(?=[\s]|[,.;:!?…]|$)/.test(p) ||
    /@docs[/\\]_shared[/\\]?(?=[\s]|[,.;:!?…]|$)/.test(p)
  if (broadInPrompt || files.some(isBroadDocsAttachment)) {
    return {
      action: "block",
      message:
        "Bạn đang @ cả thư mục docs/ (hoặc docs/_shared/). Hãy @ 1 file, vd: @docs/{module}/{feature}/fr.md",
    }
  }

  // MICRO — sửa bề mặt: bỏ cảnh báo scope (nhưng block ở trên vẫn áp). Kèm
  // gợi ý MỀM để agent tự xác nhận tầng (regex có thể sai — agent quyết cuối).
  if (isMicroTask(norm)) {
    return {
      action: "allow",
      tier: "micro",
      note:
        "ƯỚC LƯỢNG từ bề mặt prompt, chốt lại sau khi có kế hoạch: có thể là micro (sửa bề mặt: typo/format/version/1 dòng). Tầng thật chấm bằng phiếu `complexity` trên đặc tính việc (chạm bao nhiêu vùng · bao nhiêu nơi dựa vào · kiểu việc mới hay có khuôn · đầu vào đủ rõ chưa), không chấm bằng câu yêu cầu. Nếu thật ra đổi nội dung/quyết định: theo tầng light/full trong SKILL.md.",
    }
  }

  // WARN — hành động sửa trên minipower nhưng thiếu scope.
  const looksLikeMinipower = lower.includes("minipower") || hasPhase
  const looksLikeEdit = EDIT_VERBS.test(norm) // [FIX-1]
  if (looksLikeMinipower && looksLikeEdit && !hasAtFile) {
    const hasScopeTarget = hasModule || hasShared
    if (!hasPhase || !hasDoc || !hasScopeTarget) {
      return {
        action: "warn",
        message:
          "Thiếu scope: thêm Phase + Module (hoặc docs/_shared) + DOC-XX, hoặc @ 1 file đích. Ví dụ: Phase: requirements — Module: {module}, DOC-06 §2",
      }
    }
  }

  // WARN — prompt quá rộng.
  if (BREADTH.test(norm)) {
    return {
      action: "warn",
      message: "Prompt quá rộng — tách theo 1 module/DOC mỗi phiên để tiết kiệm token.",
    }
  }

  return { action: "allow" }
}
