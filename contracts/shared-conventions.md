# Shared conventions — quy ước dùng chung (QUY ƯỚC)

**Trạng thái:** 🟡 Đang sống trong `src/core/` (memory · decision-log · versioning · ownership); phần mở rộng prefix DEC theo vai (`DEC-BE-`…) **chưa áp dụng** — bật cùng skill code cắm vào spine.

Mọi skill và agent — bất kể repo — "nói cùng ngôn ngữ". Đây là phần khiến agent vai A hiểu output của vai B mà không cần đọc lại từ đầu.

| Primitive | Nguồn (đã có) | Chuẩn chung |
|-----------|---------------|-------------|
| `memory/memory.md` | [project-skeleton](../src/core/project-skeleton/README.md) | Đọc **đầu phiên** (cá nhân, gitignore); DEC/open-Q phẳng cạnh đó |
| `decision-log.md` | [schema](../src/core/docs/decision-log.md) | Prefix ID mở rộng theo vai trò: `DEC-BE-`, `DEC-FE-`, `DEC-QA-`, `DEC-OPS-` (bên cạnh `DEC-DIS/REQ/ARC/PLN/DLV/CHG`) |
| Versioning | [doc-versioning](../src/core/docs-skeleton/_governance/doc-versioning.md) | `version` ở frontmatter, tăng mỗi lần đổi nội dung (sửa tại chỗ); duyệt → `status: approved` + `approved_by` / `approved_at` — áp cho mọi artifact cần duyệt |
| Ownership | [parallel-work.md](../src/core/docs/parallel-work.md) | Một module — một owner; một boundary — một producer |
| Anatomy skill | mọi lá `src/skills/` | `SKILL.md` (agent) + `README.md` (người) + `workflows/` + `templates/` |

## decision-log — schema chung

```text
### DEC-{ROLE|PHASE}-NNN — <tiêu đề> · [YYYY-MM-DD]
- Status: proposed | accepted | superseded-by DEC-xxx
- Context / Options / Decision / Why (loại B,C vì) / Consequences
- Trace: DOC-XX · {MOD}-FR-xxx · ADR-xxx · {MOD}-CMP-xxx
- Confidence: cao | vừa | thấp
```

Quyết định kiến trúc nặng → nâng lên ADR (DOC-09). Decision-log là bản nhẹ cho **mọi** vai.

## Bảo mật artifact — luật ứng xử của agent

Áp cho mọi skill, mọi kênh (ADR-041 QĐ-6). Đây là *cách làm* của agent khi tạo hoặc đẩy artifact — không thay convention bảo mật của từng bề mặt code (dự án giữ trong `docs/_governance/`), không thay pentest.

| # | Luật | Chi tiết |
|---|------|----------|
| 1 | **Secret không vào artifact** | Token, mật khẩu, connection string, khoá API, nội dung `.env` không ghi vào `docs/`, `workflows/`, `AGENTS.md`, MR, commit message, chat. Ví dụ cấu hình: tên biến + placeholder (`<REDACTED>`, `VITE_API_BASE_URL`) |
| 2 | **Dữ liệu máy không commit** | `memory/memory.md`, `memory/profile.user.json`, `memory/docgraph.db`, SQLite trong `.minipower/` — chỉ local (đã gitignore trong skeleton) |
| 3 | **Dữ liệu giả trong artifact** | Log mẫu, screenshot, JSON / dòng ERD minh hoạ: synthetic. Không dùng dữ liệu khách thật; tên người trong ví dụ là `{Author}` / `Nguyễn Văn A (mẫu)` trừ khi đã đồng ý công bố |
| 4 | **Nguồn ngoài có kiểm soát** | Không copy danh bạ, chat, ticket từ MCP (L1) vào DOC khi người chưa chỉ đúng bản ghi và phạm vi |
| 5 | **L3 có chủ đích** | Push git, Outline, Lark, OpenProject, GitLab: một bảng L2 + người OK ([cổng L1–L3](../src/core/rules/l1-l2-l3-tasks.md)). Không đẩy secret hay PII thật ra ngoài máy |
| 6 | **Phát hiện secret trong repo** | Báo **vị trí** (file, dòng) — không paste giá trị vào chat / log; gợi ý rotate nếu đã lộ. Thấy secret trong diff → dừng, báo người |

Secret scan là việc CI của repo đích (gitleaks hoặc tương đương) — minipower không thêm hook; cả sáu luật là lời, người soát.

## Viết code — luật ứng xử của agent

Áp cho mọi skill sinh hoặc sửa code — backend · frontend · mobile · script ops · hook của chính minipower — mọi stack. Rút từ [Ponytail](https://github.com/DietrichGebert/ponytail) (MIT, "lazy senior dev") và yêu cầu chủ repo 2026-10-29: giữ phần *cách làm*, **không** nhập cấp độ `lite/full/ultra` (minipower đã có phân tầng micro / light / full và Premise gate), **không** nhập số liệu benchmark. Toàn bộ là **lời**: không hook nào gác; lá `minipower-review-*` theo vai soát, người quyết.

**Trước khi viết.** Đọc task và code nó chạm. Liệt kê mọi chỗ thay đổi phải với tới (caller, test, fixture, config, export) và cái nó có thể phá (dữ liệu mất hay lộ, caller ngừng chạy). Đó là phạm vi — tính năng thêm không phải.

**Thang chọn giải pháp — lấy bậc đầu tiên chạy trọn:**

| Bậc | Câu hỏi | Nếu có |
|---|---|---|
| 1 | Có cần tồn tại không? | Bỏ tính năng / tuỳ chọn / độ linh hoạt không ai yêu cầu, **nêu tên trong một dòng** để người quyết. Yêu cầu mơ hồ ⇒ bản nhỏ nhất làm được việc lõi |
| 2 | Codebase đã có chưa (helper, component, service, pattern)? | Dùng theo cách code xung quanh đang dùng |
| 3 | Thư viện chuẩn / tính năng nền tảng? | Dùng — trừ khi dự án có bản riêng (component của kit thắng widget native) |
| 4 | Dependency đã cài? | Dùng; **không** thêm dependency cho vài dòng |
| 5 | Một dòng đọc là hiểu? | Một dòng — một dòng phải giải mã thì không phải ngắn |
| 6 | Còn lại | Code tối thiểu chạy được |

| # | Luật | Chi tiết |
|---|------|----------|
| 1 | **Không tự thêm fallback** | Không viết logic dự phòng khi người **chưa đồng ý**: giá trị mặc định im lặng, `catch` rồi đi tiếp, rẽ sang nguồn / provider / đường khác khi đường chính hỏng, hardcode thay cho cấu hình thiếu, retry tự chế. Thiếu điều kiện ⇒ **fail rõ** (lỗi có mã, log, trả lỗi) và đưa vào **lượt hỏi trọn gói**. Người OK ⇒ fallback thành quyết định có ghi (DEC hoặc comment `shortcut:`). Fallback đã nằm trong convention / thiết kế đã chốt (ví dụ câu thông báo dự phòng của `getErrorMessage`) là đã có đồng ý |
| 2 | **Lười giải pháp, không lười thay đổi** | Làm trọn mọi phần task cần: caller, test, fixture mà thay đổi làm vỡ. Sửa bug: grep mọi caller trước, sửa gốc **một lần** ở code dùng chung |
| 3 | **Không "để sau"** | Không abstraction, wrapper, chuyển kiểu, option, config, boilerplate không ai yêu cầu. Giữ giá trị ở dạng nền tảng đưa. Xoá thắng thêm. Giữ layer / interface / convention codebase đang có |
| 4 | **Code chuyển đi giữ nguyên kiểm tra** | Code move / merge giữ error handling và validation. Hai phương án bằng nhau ⇒ chọn bản đúng ở biên |
| 5 | **Logic mới có kiểm chứng** | Nhánh, vòng lặp, parser, tiền, bảo mật, script / app mới ⇒ để lại **một test nhỏ** hoặc assert tự kiểm. Đổi tầm thường thì không |
| 6 | **Đường tắt có nhãn** | Giới hạn đã biết ⇒ comment đúng dạng `shortcut: <giới hạn>, <khi nào nâng>` — `grep -rn "shortcut:"` là sổ nợ kỹ thuật có địa chỉ |
| 7 | **Kết thúc lượt bằng nợ và rủi ro** | Một–hai dòng: đã bỏ qua / chưa kiểm gì, rủi ro người phải biết |

**Không bao giờ cắt:** validation ở biên tin cậy, error handling chống mất dữ liệu, bảo mật, accessibility, hiệu chuẩn mà phần cứng thật cần, và bất cứ gì người đã yêu cầu. Comment chỉ nêu *tại sao* mà code không tự nói được, một dòng — comment còn đúng được bao lâu là việc của § *Thông tin có hạn sử dụng* bên dưới.

## Viết tài liệu — luật ứng xử của agent

Áp cho mọi skill sinh hoặc sửa tài liệu trong `docs/` của dự án đích — nghiệp vụ, kỹ thuật, điều hướng. Dự án **vẫn** được giữ `docs/_governance/docs-convention.md` riêng, nhưng đó là **lớp áp thêm** lên mục này, không phải viết lại từ đầu. Vai viết từng file đọc ở `rules.json → roles[].writes`; mục này nói *viết thế nào*, không nói *ai viết*.

**Trạng thái — cứng ở đâu, mềm ở đâu.** Máy hiện chỉ gác được bốn thứ: ID khai trùng · file không index được (`docgraph:check`, FAIL) · UC chưa có FR, FR chưa có AC, AC chưa có TC (`docgraph:check`, WARN) · link gãy (`link:check`) · `_index.md` lệch bảng tổng (`docgraph:registry --check`). Mọi điều còn lại ở mục này là **khuyến nghị**, không phải bắt buộc: "người đọc là ai", "mức chi tiết đủ để implement", giọng văn — không phép thử máy nào FAIL được khi người viết làm sai. Lá `minipower-review-*` theo vai soát, người quyết.

| Nhóm | Khuyến nghị khi viết |
|---|---|
| **Chung** — mọi file trong `docs/` | Có khuôn thì điền khuôn, không tự chế mục: số mục và thứ tự mục theo `_template/` tương ứng · chi tiết sống **một chỗ**, chỗ khác chỉ trỏ ID (không chép nội dung FR sang file khác) · không đưa thông tin có hạn sử dụng vào thân tài liệu (§ dưới) · mục chưa tới lượt thì giữ nguyên heading, điền `_(điền)_` và ghi nợ `memory/doc-debt.md` — không xoá heading |
| **Nghiệp vụ** — `br` · `uc` · `fr` · `ac`, BRD | Gạch đầu dòng, mỗi mục đọc độc lập được · viết theo use case · không tên class / bảng / endpoint / mã lỗi · thuật ngữ lấy từ glossary của dự án, không đặt tên mới trong từng file · người đọc giả định là người dùng nghiệp vụ, không phải engineer |
| **Kỹ thuật** — `sad` · `db` · `api` · `nfr` | Người đọc giả định là engineer; mức chi tiết đủ để implement mà không phải hỏi lại · mỗi ràng buộc kèm **vì sao** · lý do kiến trúc sống ở ADR — tài liệu kỹ thuật **trỏ ADR** thay vì chép lại lý do · khuôn mục theo DOC của minipower — `DOC-08` (SAD) · `DOC-11` (data model) · `DOC-12` (API) · `DOC-13` (NFR); file module-level và file feature-level dùng cùng khuôn, khác phạm vi |
| **Điều hướng** — `README.md` của module, `_index.md` | Chỉ chỉ mục + một dòng ý nghĩa cho mỗi file · **không** chép nội dung file khác vào (README phình sang nội dung SAD / BRD là ca đã đo trên dự án thật) · đổi cấu trúc thư mục thì sửa chỉ mục cùng lượt |

## Thông tin có hạn sử dụng — luật ứng xử của agent

Áp cho **comment trong mã nguồn** và **câu trong tài liệu**, mọi stack, mọi vai. Chiều phân loại ở đây là **hạn sử dụng** — thông tin còn đúng được bao lâu — chứ không phải *chất lượng diễn đạt* (thừa / dài / bù cho code xấu). Hai chiều độc lập: một comment ngắn gọn, viết hay, vẫn hết hạn sau một sprint. Thứ hết hạn âm thầm là nguồn ảo giác đắt nhất: agent đọc rồi coi là trạng thái hiện tại của hệ thống.

**Không cấm comment.** Luật là cấm bốn nhóm bên dưới, không cấm comment nói chung. Đo trên một repo thật: comment lặp lại code ngay dưới nó — loại "thừa" mà luật cấm-comment nhắm tới — chỉ chiếm 0,6% trong 4.127 khối, trong khi 70,4% là hợp đồng API đang nuôi tài liệu sinh tự động và gợi ý IDE. Cấm comment diệt nhầm phần tài sản.

**Trạng thái — cứng ở đâu, mềm ở đâu.** Toàn bộ là **lời** ở tầng minipower: không hook nào quét comment. Bốn nhóm cấm là **pattern cụ thể** nên dự án đích *kiểm được bằng máy nếu muốn* (lint rule hoặc một script trong CI của repo đó) — minipower không ép, không khai luật này vào hook nào. Lá `minipower-review-*` theo vai soát, người quyết.

**ĐƯỢC viết** — thứ không hết hạn: hợp đồng (tham số nghĩa gì, trả về gì, `null` nghĩa là gì, điều kiện biên) · bất biến kỹ thuật (định dạng, thuật toán, thứ tự bắt buộc) · cạm bẫy vĩnh viễn (*"không dùng gói X vì chỉ hợp bản 10 của kit"*).

| # | Cấm viết — có hạn sử dụng | Ví dụ |
|---|---|---|
| C1 | **Trạng thái tiến độ** | *"chưa enforce"*, *"sẽ làm sau"*, *"tạm thời fix cứng"*, `TODO` / `FIXME` trần |
| C2 | **Mốc thời gian, lịch sử** | ngày tháng, số bước kế hoạch, số sprint, mã commit |
| C3 | **Tham chiếu tài liệu bằng chữ** | *"theo BR-012"* viết trong câu — dùng cơ chế máy kiểm được ID còn sống (attribute / annotation / test đối chiếu `docs/`) |
| C4 | **So sánh với quá khứ** | *"trước đây dùng X"*, *"thay cho Y cũ"* |

**Nâng cảnh báo thành rào chắn** — chỗ đắt giá nhất của mục này: phần lớn comment hết hạn vốn là một luật đang cố tự thi hành bằng lời.

| Thay vì comment | Dùng | Hơn ở chỗ |
|---|---|---|
| *"đừng import X"* | lint rule cấm import / analyzer cấm API | Chặn ở mọi file, kể cả file người chưa đọc |
| *"an toàn với race vì…"* | một test đặt tên nói đúng điều đó | Tài liệu **chạy được** |
| *"chưa triển khai"* | cơ chế đánh dấu lỗi thời của ngôn ngữ | Trình biên dịch / linter cảnh báo tại **mọi** nơi gọi |
| *"xem lớp Y"* | tham chiếu symbol mà build kiểm được | Đổi tên Y thì build đỏ |

**Hai nhãn là ngoại lệ của C1** — vì mỗi nhãn là một sổ nợ có địa chỉ, `grep -rn "shortcut:\|security-debt:"` ra đủ danh sách; `TODO` / `FIXME` trần vẫn cấm vì không nói được nợ gì và gỡ khi nào:

| Nhãn | Dạng | Dùng khi | Gỡ khi |
|---|---|---|---|
| `shortcut:` | `shortcut: <giới hạn>, <khi nào nâng>` | Đường tắt có giới hạn đã biết (§ Viết code, luật 6) | Code hết giới hạn đó |
| `security-debt:` | `security-debt: <lỗ hổng đang tồn tại>, <điều kiện gỡ>` | Cảnh báo một lỗ hổng **đang tồn tại** trong code | Code đã sửa — **không** sớm hơn |

**Không xoá cảnh báo mà không sửa code.** Agent áp C1 một cách máy móc sẽ xoá đúng cái cảnh báo quan trọng nhất: dòng mô tả một lỗ hổng đang mở. Xoá nó là giấu lỗi, không phải dọn dẹp. Gặp comment cảnh báo lỗ hổng mà chưa có nhãn ⇒ đổi thành `security-debt:` rồi báo người trong phần nợ và rủi ro cuối lượt, **không** xoá.

---

*Liên quan:* [trace-spine.md](trace-spine.md) (ID) · [pack-manifest.md](pack-manifest.md) (đã bỏ — ADR-047)
