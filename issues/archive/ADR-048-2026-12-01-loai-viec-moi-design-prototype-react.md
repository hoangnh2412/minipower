# Mở loại việc `design` — skill đầu tiên `minipower-design-prototype-react`

| | |
|---|---|
| **Ngày** | 2026-12-01 |
| **Trạng thái** | Chốt 2026-12-01 — quyết định qua phiên trao đổi trực tiếp với chủ repo (câu hỏi/trả lời ở §6 diễn ra trong chat, không qua form riêng); thi hành §7 cùng ngày. Còn T3 (smoke trên Platform thật) — chủ repo tự chạy |
| **Phạm vi** | Skill đầu tiên `src/skills/minipower-design-prototype-react/`; đăng ký loại việc `design` (role `designer` trong `rules.json`, `AGENTS.md`, README gốc); mô tả lại surface `design/` (`project_surfaces`, `surface-skeleton/design/README.md`) |
| **Ngoài phạm vi** | Đổi tên vật lý folder `design/` → `prototypes/` (cân nhắc, bị loại — xem §4 O3); sửa kit `@platform/core`; hub mới (skill thuộc vai `designer`, không cần hub) |
| **Nối tiếp** | [ADR-047](ADR-047-2026-11-29-trai-phang-skill-theo-loai-viec-agent-theo-vai.md) đợt 4 (mở vai `designer` làm agent khung, `writes: design/**`, `skills_planned: minipower-design-prototype`) · [ADR-040](ADR-040-2026-10-03-mo-module-frontend-kit-platform-core.md) Điều chỉnh 2026-10-03 QĐ-10 (mock ≠ prototype, DOC-19) · khuôn mở loại việc mới [minipower-toolbox-skill-author/workflows/new-skill.md § Loại việc mới](../../src/skills/minipower-toolbox-skill-author/workflows/new-skill.md#loại-việc-mới) |
| **Mục đích** | Ghi lại vì sao `minipower-design-prototype` khai sẵn trong ADR-047 lại đổi stack (React, không phải HTML/CSS/JS) và vị trí ghi (variant song song, không đụng code thật), cộng lý do không gộp vào `minipower-frontend-architecture-react` |
| **Ảnh hưởng** | `src/skills/minipower-design-prototype-react/**` · `rules.json` (`roles[designer]`, `project_surfaces[design]`) · `src/core/surface-skeleton/design/README.md` · `src/agents/minipower-agent-designer/{AGENT.md,README.md,CHANGELOG.md}` · [README.md](../../README.md) gốc · [AGENTS.md](../../AGENTS.md) |

---

## §1. Bối cảnh

ADR-047 đợt 4 đã mở vai `designer` làm **agent khung**: `rules.json → roles[designer]` khai sẵn `writes: ["design/**", "assets/links/**", "workflows/*/??-design-ui.md"]`, `skills_planned: ["minipower-design-prototype"]`, và `project_surfaces` có sẵn entry `design` (`path: "design"`, role "Prototype HTML/CSS/JS theo design system frontend"). Riêng DOC-19 (`doc_paths["19"] = "design/{module}/"`) đã là hạ tầng sống từ trước — `prereq-gate`, `auto-routing`, `surface-skeleton/design/`, và ~8 file test đều neo chuỗi `design/{module}/` — chỉ chưa có skill thật nào hiện thực nó.

Khi bắt tay viết skill, đối chiếu với dự án đích thật (Platform, `D:\Working\LLA\platform`) lộ ra ba điểm giả định cũ sai:

1. `@platform/core` (`frameworks/frontend`) không phải CSS thuần — là UI kit **React 19 + PrimeReact 11 + Tailwind preset**, build `dist/`. Không có đường nào "chỉ mượn `theme.css`/`kit.css`" mà ra đúng component thật — `theme.css`/`kit.css` là token (màu/spacing), không phải markup/CSS của từng component PrimeReact.
2. Platform tự khai luật riêng dự án: *"Code — chưa chốt thì không sửa... không sửa `frameworks/`, `modules/`, `Sample/`, `UnitTest/`, `autotest/`... cho đến khi người xác nhận hướng xử lý."* Prototype theo định nghĩa tồn tại **trước khi** hướng được chốt — dựng thẳng trong code thật đã tích hợp (kể cả dùng React + mock) vi phạm đúng luật này.
3. BA cần trình **nhiều phương án** (2-3 lựa chọn) cho khách — một feature code thật chỉ có một cấu trúc, không có chỗ cho các phương án song song.

## §2. Vấn đề

| # | Vấn đề | Hệ quả |
|---|---|---|
| P1 | Mô tả cũ "prototype HTML/CSS/JS" không tái tạo được component PrimeReact thật (class nội bộ do thư viện render runtime, không phải thứ chép tay giữ nguyên được) | Không đạt yêu cầu "giống 100% với frontend"; lệch ngay khi kit nâng version |
| P2 | Dựng thẳng vào vị trí code thật (kể cả mock-first) vi phạm luật "code chưa chốt thì không sửa" của Platform | Prototype không được phép tồn tại ở đâu khác ngoài một sandbox tách biệt |
| P3 | Một feature folder thật chỉ có một cấu trúc | Không trình được nhiều phương án song song cho khách chọn |
| P4 | Chưa có skill thật — `designer` vẫn là agent khung | Vai không dùng được, chỉ làm theo lời AGENT.md |

## §3. Ràng buộc

| # | Ràng buộc |
|---|---|
| C1 | ADR-022 QĐ-7 luật 2 — chỉ mở skill khi có nội dung thật, không tạo thư mục lá rỗng |
| C2 | Giữ nguyên path `design/{module}/` — đã là DOC-19 (`rules.json → doc_paths["19"]`), có skeleton + test neo cứng; đổi tên vật lý là việc khác, ngoài phạm vi ADR này (chủ repo xác nhận giữ tên 2026-12-01) |
| C3 | `role-write-guard` phải giữ "cứng bằng máy" — `designer` và `frontend-developer` không ghi chồng path |
| C4 | Prototype không gọi API thật (luật cũ của vai `designer`, giữ nguyên) |

## §4. Phương án

| # | Phương án | | Lý do |
|---|---|---|---|
| O1 | HTML/CSS/JS tĩnh, mượn token `theme.css`/`kit.css` | ❌ | Không tái tạo được component PrimeReact thật (P1) — chỉ "gần giống", không "giống 100%" |
| O2 | ReactJS + component thật `@platform/core`, dựng **thẳng** vào vị trí feature thật trong code frontend (mock-first, sau đó frontend-developer wire API thật tại chỗ) | ❌ | Không duplicate code, nhưng vi phạm luật Platform "code chưa chốt thì không sửa" (P2) và không hỗ trợ nhiều phương án song song (P3) |
| O3 | ReactJS + component thật, sandbox riêng tại `design/{module}/{feature}/{variant}/`, bàn giao bằng **copy** script | ✅ chọn | Giải cả ba vấn đề — tách biệt code thật (P2), hỗ trợ N variant (P3), giống 100% vì dùng đúng component (P1). Đổi lại: không triệt tiêu hết duplicate effort, chỉ giảm bằng bước copy một lần |
| O4 | Gộp năng lực vào `minipower-frontend-architecture-react` (thêm workflow, không mở skill/loại việc mới) | ❌ | Chỉ hợp khi chấp nhận O2 (ghi vào vị trí thật) — bị loại cùng lý do P2/P3; đối tượng dùng (`designer`, trước khi FR đông cứng) khác hẳn đối tượng dùng skill đó (`frontend-developer`, sau H4) |
| O5 | Đổi tên vật lý `design/` → `prototypes/` | ❌ | `design/{module}/` đã là DOC-19 sống (C2) — tốn sửa ~8 test + 2 doc chỉ để đổi chữ, không đổi cấu trúc; không có lý do nội dung |

## §5. Quyết định

| # | Quyết định | Chi tiết |
|---|---|---|
| **QĐ-1** | **Mở loại việc `design`** chính thức (đoạn mở đầu `AGENTS.md`) | Lọc 3 câu hỏi [skill-author § Bước 0](../../src/skills/minipower-toolbox-skill-author/SKILL.md#bước-0--việc-này-có-đáng-một-skill-riêng-không): câu 1 không, câu 2 **có** — vòng đời khác hẳn dev (draft/variant trước FR đông cứng, không tích hợp API thật, không phải "chỉ một năng lực" của skill frontend đã có — xem O4 bị loại) |
| **QĐ-2** | Skill đầu tiên **`minipower-design-prototype-react`** — ReactJS thật + component `@platform/core` thật, không phải HTML/CSS/JS tĩnh | Trả lời P1; hậu tố `-react` vì giờ stack-bound thật |
| **QĐ-3** | Giữ nguyên path `design/{module}/{feature}/`, thêm cấp **`{variant}/`** | C2 + trả lời P3 (nhiều phương án song song, mỗi phương án một variant, không variant nào bị xoá) |
| **QĐ-4** | **Tuyệt đối không ghi vào code thật đã tích hợp** (`frontend/**`, `modules/*/frontend/**`, `Sample/**` hay tương đương của dự án đích) — designer chỉ đọc tham khảo | Trả lời P2; giữ `role-write-guard` cứng (C3) vì `designer` chỉ ghi `design/**`, không chồng `frontend/**` của `frontend-developer` |
| **QĐ-5** | Bàn giao qua workflow + script **`tools/promote.mjs`** — **copy** (không move/xoá) variant đã chốt sang vị trí feature thật theo khuôn `minipower-frontend-architecture-react`; mọi variant trong `design/` giữ nguyên làm hồ sơ | Giảm (không triệt tiêu hết) duplicate effort đã nêu ở O3; giữ được lịch sử các phương án không chọn để so sánh lại khi khách đổi ý |
| **QĐ-6** | Không hub mới — dòng bảng skill vào `src/agents/minipower-agent-designer/README.md` (skill thuộc vai) | Đúng checklist "Loại việc mới" của skill-author — hub chỉ cần khi skill không thuộc vai nào |
| **QĐ-7** | Không thêm luật riêng vào `leaf-types.test.js` cho loại việc `design` | Chỉ có 1 lá, không có điều kiện FAIL-bằng-máy nào ngoài những gì `minipower-catalog.test.js` đã canh chung (tên ≡ thư mục, `description`, version, CHANGELOG, hub/README row) — không viết "bắt buộc" khi không trả lời được "cái gì FAIL bằng máy" |

## §6. Confirm

| # | Câu hỏi | Trả lời |
|---|---|---|
| Q1 | Công nghệ prototype? | ReactJS thật + component `@platform/core` (không phải HTML/CSS/JS tĩnh) — vì yêu cầu "giống 100% với frontend" loại trừ phương án tĩnh |
| Q2 | Ghi thẳng vào code thật đã tích hợp hay sandbox riêng? | Sandbox riêng — code đã tích hợp không được sửa khi hướng chưa chốt (luật Platform), và cần hỗ trợ nhiều phương án song song |
| Q3 | Giữ tên folder `design/` hay đổi `prototypes/`? | Giữ `design/` — đã là DOC-19 sống, đổi tên tốn 8 test + 2 doc chỉ vì chữ |
| Q4 | Khi bàn giao, xoá variant không chọn hay giữ lại? | Giữ lại tất cả — bàn giao bằng **script copy**, không move/xoá |
| Q5 | Gộp vào `minipower-frontend-architecture-react` hay mở skill/loại việc riêng? | Mở riêng — đối tượng dùng và thời điểm dùng khác hẳn (trước FR đông cứng, không đụng code thật) |

## §7. Việc triển khai

| Bước | Việc | Done khi | Phụ thuộc |
|---|---|---|---|
| 1 | `src/skills/minipower-design-prototype-react/` — `SKILL.md` · `README.md` · `CHANGELOG.md` · `workflows/{scaffold-host,new-screen,promote}.md` · `templates/screen/{Screen.tsx,mock.ts}` · `tools/promote.mjs` | File tồn tại, đúng khuôn skill-author | Q1–Q5 |
| 2 | `rules.json`: `roles[designer]` (`title`, `skills`, `skills_planned`) + `project_surfaces[design].role` | `npm run gen` chạy không lỗi | Bước 1 |
| 3 | `src/core/surface-skeleton/design/README.md` — nội dung React + variant | Khớp mô tả mới | — |
| 4 | `src/agents/minipower-agent-designer/{AGENT.md,README.md,CHANGELOG.md}` | Bảng Skill không còn "chưa có"; version bump `1.1.0` | Bước 2 |
| 5 | README gốc (§Minipower có gì + §Danh mục skill) · `AGENTS.md` (work-type `design`) | Dòng mới xuất hiện, link đúng | Bước 1 |
| 6 | `npm run gen` → `npm test` → `npm run gen:check` → `npm run link:check` | Cả bốn xanh | Bước 2–5 |

## §8. Xác minh

| # | Loại | Case | Expect | Trạng thái |
|---|---|---|---|---|
| T1 | Regression | `npm test` + `gen:check` + `link:check` (0 gãy mới) | xanh | 🟢 |
| T2 | Smoke | `npm run gen` sau khi sửa `rules.json` — bảng Phần cứng của `AGENT.md` designer tự cập nhật (`title`, `Skill`, bỏ "Skill dự kiến") | đúng, không cần sửa tay | 🟢 |
| T3 | Smoke | Dùng skill dựng 1 màn hình thật trên Platform (`npm run dev` trong `design/`, component `@platform/core` thật, 4 trạng thái, không lỗi console) | chạy được | 🔴 chủ repo tự chạy (ngoài repo minipower, trên Platform) |

Icon: 🟢 xong · 🔴 chưa có — **T3 không chặn 🟢 Done của phần hạ tầng minipower** (T1/T2 đã đủ cho repo này); T3 là smoke trên dự án đích, chủ repo tự chạy khi dùng skill lần đầu.

## §9. Hệ quả

| Hướng | Hệ quả |
|---|---|
| Tốt | Vai `designer` hết là agent khung; prototype giống 100% frontend thật vì dùng đúng component; nhiều phương án so sánh được; code thật đã tích hợp không bao giờ bị sửa thử |
| Xấu / chi phí | Bước promote vẫn tốn một lần copy + nối API (không triệt tiêu hết duplicate effort như gộp thẳng vào code thật — đánh đổi có ý thức, xem O2/O3 §4); designer giờ cần biết JSX/TSX cơ bản, không còn "không cần biết React" như mô tả cũ |
| Trung lập | `design/` sống như một mini Vite app riêng, không chia sẻ MSW/mock với Sample — mock của prototype và mock-nhánh-tạm của code thật (ADR-040 QĐ-10/11) là hai cơ chế tách biệt, không trộn |
