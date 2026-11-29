# Trải phẳng skill theo loại việc, agent theo vai được tự giao việc trong kế hoạch đã duyệt

| | |
|---|---|
| **Ngày** | 2026-11-29 |
| **Trạng thái** | 🟡 Doing — chốt hướng qua trao đổi với chủ repo 2026-11-29 ([issue #1](https://github.com/hoangnh2412/minipower/issues/1)), chốt toàn bộ 2026-11-30; thi hành từ 2026-11-30 theo [kế hoạch](../../staging/plan-adr-047.md) |
| **Phạm vi** | Cách tổ chức skill (bỏ pack nghề, nhóm theo loại việc) · agent theo vai · đơn vị cài · review theo vai · nới triết lý "không agent tự bàn giao" |
| **Ngoài phạm vi** | Viết skill mới cho vai chưa có skill (Designer, Mobile, DA, DBA, phần Security/SRE) — làm theo từng ADR/issue riêng · đổi kênh `docs`/`tasks`/`chat`/`vcs` |
| **Nối tiếp** | **Sửa** [ADR-002](../done/ADR-002-2026-07-20-dinh-huong-minipower-ai-ho-tro-ra-quyet-dinh.md) (AI chỉ hỗ trợ, người bàn giao từng bước) · **Sửa** [ADR-022](../done/ADR-022-2026-08-24-minipower-nen-tang-cong-cu-ai-toan-cong-ty.md) QĐ-2/QĐ-4 (tầng tên `{module}` đổi nghĩa thành loại việc) · **Mở rộng** [ADR-043](../done/ADR-043-2026-10-28-router-triage-plan-nhieu-task-review-cuoi.md) (kế hoạch người OK một lần) · **Gặp** [ADR-045](../todo/ADR-045-2026-11-07-be-fe-breakdown-input-cho-pm-plan.md) (chia việc PM ≠ chia việc dev) |
| **Mục đích** | Ghi lại vì sao skill không còn thuộc về vai, vai trở thành agent, và agent được tự chạy khi người đã duyệt kế hoạch |
| **Ảnh hưởng (khi accepted)** | Xem [Kỹ thuật] §6 |

---

## §1. Bối cảnh

Skill đang xếp vào pack nghề (`pm`, `qa`, `presales`…), nhưng các pack trộn ba trục: nghề, giai đoạn (`discovery`) và stack (`backend`, `frontend`). Nhiều skill không rõ thuộc vai nào. Repo có ba bộ từ vựng vai lệch nhau (bảng vai trong `rules.json`, nhãn trong registry, vai khai trong `PACK.md`).

Hai vai có thể làm việc trùng tên nhưng khác sản phẩm: PM chia việc để điều phối người và tiến độ, dev chia việc tới mức hàm, dòng code.

Triết lý hiện tại bắt người bàn giao từng bước giữa các mảnh việc. Khi kế hoạch, đầu vào và tiêu chí nghiệm thu đã được người duyệt, việc người đứng giữa từng lần chuyển giao chỉ làm chậm, không thêm kiểm soát.

Ngân sách mô tả skill đã chạm ngưỡng cắt của một số client — cài trọn catalog không còn khả thi.

## §2. Quyết định

| QĐ | Nội dung |
|---|---|
| **QĐ-1** | **Skill trải phẳng vật lý, nhóm theo loại việc.** Tên `minipower-{loại-việc}-{capability}[-{stack}]`. Skill không thuộc vai nào. Khác đầu vào hoặc đầu ra ⇒ hai skill, đặt tên theo sản phẩm đầu ra; chỉ khác góc nhìn ⇒ một skill. Output của skill **không đổi theo agent gọi nó**. Skill hiện có được tách khi cần để agent ghép cho gọn. |
| **QĐ-2** | **Vai = agent, là subagent thật:** context riêng, memory riêng, danh sách skill tham chiếu theo tên, kèm nguyên tắc của vai (hỏi gì, dừng ở đâu, gate mức nào). Agent là **trợ lý cho người giữ vai**, không thay người: một người có thể solo mọi vai lúc dự án mới bắt đầu, nhiều người mỗi người nhiều vai, hoặc vai chuyển từ người này sang người khác khi đội thay đổi. Mọi thứ gắn theo **vai** (bước kế hoạch, vùng ghi, memory, review), người chỉ khai ở danh sách nhân sự — đổi người giữ vai không làm mất memory hay làm gãy kế hoạch đang chạy. Mỗi agent chỉ ghi trong vùng của vai mình, máy chặn ghi ngoài vùng. Memory của agent chỉ giữ cách làm của vai ở dự án đích; dữ liệu nghiệp vụ vẫn ở công cụ ngoài. |
| **QĐ-3** | **Bộ 12 vai** — một từ vựng duy nhất cho cả repo, kể cả danh sách nhân sự của đội: Presales · BA (gồm Product Owner) · Designer (HTML/CSS/JS theo design system có sẵn của frontend) · PM (gồm Scrum Master; nắm đầu mục toàn bộ tài liệu dự án — tài liệu nào, mục nào, ai viết — nội dung do người giữ vai viết; bàn giao) · SA (gồm thiết kế dữ liệu: ERD, index, partition, sharding, retention) · DEV backend · DEV frontend · DEV mobile · DA (data engineer) · QC (chỉ kiểm thử tự động) · DevSecOps (gồm DevOps, Security, SRE và thực thi CSDL theo chiến lược của SA) · Support. Vai chưa có skill chuyên môn **vẫn tạo agent khung**, skill bổ sung sau. Mọi skill và agent mang tiền tố `minipower-` để không nhầm với thứ dựng sẵn của harness; tên agent viết đầy đủ, không viết tắt (`minipower-agent-business-analyst`). |
| **QĐ-4** | **Agent được tự chạy và giao việc cho nhau** khi người đã duyệt ba thứ: kế hoạch, yêu cầu đầu vào, tiêu chí nghiệm thu. Kế hoạch là một workflow của dự án; agent chính điều phối các agent vai đi theo nó. Agent vai không gọi agent khác — tắt ở client nào cho phép — để mọi bước chuyển đi qua một chỗ kiểm người duyệt và vùng ghi. Giao việc chỉ trong phạm vi kế hoạch; ra ngoài phạm vi, hết số lần thử, hoặc tiêu chí không đo được ⇒ dừng và hỏi người. **Người duyệt ba chỗ:** kế hoạch, bước review, bước bàn giao — mỗi chỗ chỉ cần một người bất kỳ trong dự án duyệt, không cố định theo vai; bản ghi duyệt tối thiểu có người duyệt, thời gian và nội dung duyệt; máy không cho chạy tiếp khi thiếu người duyệt hoặc thời gian duyệt. Sau này nối hệ thống phê duyệt bên ngoài để ghi danh sách người phê duyệt. **Triển khai production luôn cần người duyệt.** |
| **QĐ-5** | **Đơn vị cài là agent.** Cài một agent kéo theo các skill nó tham chiếu; skill dùng chung nhiều agent chỉ cài một bản. Mỗi agent có **một nguồn duy nhất** ở thư mục chung trong dự án; các client chỉ trỏ tới nguồn đó, phần riêng của từng client do máy sinh, không viết tay. |
| **QĐ-6** | **Review tách theo vai.** Mỗi vai một skill review (`minipower-review-{vai}`), mỗi loại artifact là một workflow trong đó. Một artifact được soát bởi **vai chủ** (chất lượng nội tại) và các **vai tiêu thụ** (đủ để làm tiếp chưa — chính là input tối thiểu của handoff H1–H6). Mỗi tiêu chí có đúng một vai chủ. Chạy một subagent cho mỗi vai, agent chính gộp finding trùng. Light chỉ chạy vai chủ; Full chạy thêm vai tiêu thụ. PASS / BLOCK do người ký. |
| **QĐ-7** | **Bài học sống ở vai cho tới khi vào skill.** Retro phân loại mỗi bài học: của một vai, của cả dự án, hay lỗi của skill minipower. Bài học của vai được agent đọc trước mỗi việc, và thôi đọc khi skill đã sửa có chứa nó. |
| **QĐ-8** | **Vai kỹ thuật dùng platform trước, tự viết sau.** Platform có thì dùng, có điểm mở rộng thì mở rộng, không có thì tự viết và ghi lại khoảng trống. Retro gom các khoảng trống để người quyết có đề xuất đưa vào platform hay không. |
| **QĐ-9** | **Link online của khách là tài liệu đầu vào có sổ riêng.** Mỗi link được ghi lại (nguồn, bên giữ, team đang dùng, quyền, lần kiểm gần nhất); tài liệu lấy nội dung từ link thì truy vết về link đó, để link đổi thì biết tài liệu nào bị kéo theo. |
| **QĐ-10** | **Giữ ngân sách mô tả theo agent bằng hai cách, theo thứ tự.** (1) **Gộp skill theo sản phẩm đầu ra:** nhiều việc nhỏ cùng ra một loại sản phẩm thì thành một skill nhiều workflow, chi tiết chỉ đọc khi chạy đúng việc. Gộp theo **mức độ cần dùng**, không chỉ theo chủ đề: phần dự án nào cũng cần ở một skill, phần nâng cao chỉ dự án lớn mới cần tách skill riêng — để sau này bật / tắt được mà không phải tách lại. (2) **Skill tuỳ chọn theo dự án:** vai khai skill nào là tuỳ chọn, chỉ cài khi dự án cần. Áp ngay cho skill theo nhà cung cấp (công cụ task, chat, tài liệu, quản lý mã) vì dự án đã khai sẵn dùng nhà cung cấp nào; mở rộng sang skill nâng cao khi có skill thật. Không giữ lại vai DBA, không tách một vai thành nhiều agent chỉ vì số lượng skill. |
| **QĐ-11** | **Việc ký nằm ngoài minipower — bỏ khái niệm baseline.** Bỏ snapshot đã ký cùng mọi hook, test, cây thư mục, tài liệu xoay quanh nó. Minipower chỉ ghi lại ai duyệt và lúc nào (QĐ-4); khi nối hệ thống phê duyệt bên ngoài thì việc ký thuộc hệ thống đó. Gỡ luôn phần khoá tài liệu hệ cũ (`_legacy`) đi cùng hook đó. |

## §3. Lý do

- Chọn skill theo loại việc khớp cách các client lớn (Claude Code, Codex, Copilot, Cursor) và BMAD-METHOD đang làm: skill phẳng, vai là lớp mỏng gồm persona, bộ tool và tập con skill.
- Góc nhìn sống ở agent, sản phẩm sống ở skill ⇒ skill test được, vai thay đổi không làm vỡ skill.
- Người vẫn giữ quyền ở hai đầu — duyệt trước khi chạy, ký khi nghiệm thu — nên nới bàn giao giữa chừng không mất kiểm soát, chỉ bỏ các bước chờ vô ích.
- Cài theo agent giải quyết ngân sách mô tả: mỗi máy chỉ nạp skill của vai mình dùng. Đo thực tế 2026-11-30, vai nặng nhất (DEV backend) đã gần ngưỡng cắt của một số client, nên cần thêm QĐ-10 chứ không chỉ dựa vào cài theo agent.
- Review theo vai tiêu thụ biến handoff thành thứ được kiểm thật, thay vì chỉ là bảng trong `contracts/`.

## §4. Hệ quả

- **Được:** hết câu hỏi "skill này thuộc vai nào"; một từ vựng vai; agent chạy liền mạch khi kế hoạch đã rõ; catalog cài vừa ngân sách.
- **Trả giá:**
  - Đổi tên và dời thư mục gần như toàn bộ skill — thay đổi phá vỡ: mọi lá đổi tên bump major, người dùng đã cài phải cài lại, link và test canh pack phải viết lại.
  - Triết lý bất biến trong AGENTS.md ("không xây đội agent tự chạy / tự bàn giao") phải viết lại theo QĐ-4.
  - Cần cơ chế dừng tin cậy cho agent tự chạy (giới hạn lần thử, phạm vi kế hoạch) — nếu chỉ là lời trong markdown thì trái phép thử "cứng bằng máy, mềm bằng lời".
  - Review nhiều vai tốn lượt hơn với việc Full.
  - Gỡ một điều kiện cứng (`baseline-guard`) — số điều kiện cứng giảm; dự án đang dựa vào khoá baseline mất lớp chặn đó.
  - QC bỏ kiểm thử thủ công ⇒ skill test case hiện có phải soát lại.
- **Trung lập:** gate premise / execution / QC vẫn mềm; kênh `docs`/`tasks`/`chat`/`vcs` giữ nguyên; trace UC→FR→AC→Test giữ nguyên.

## §5. Các điểm đã chốt trong trao đổi

Đã chốt 2026-11-29: tên đổi tối thiểu (chỉ skill mang tên vai), phần cứng của vai nằm trong rules-as-data, tài liệu gom về một nơi theo cấu trúc doc-graph. Nội dung 12 vai đang ở nháp [`staging/agents-12-vai-draft.md`](../../staging/agents-12-vai-draft.md).

Cũng đã chốt: NFR chia hai — NFR theo chức năng thuộc BA, NFR xuyên hệ thống thuộc SA. Biên bản họp có một skill dùng chung kèm khuôn mẫu, vai nào cũng dùng được. Platform của mobile, data, DevSecOps, QC làm sau. Bỏ vai DBA: thiết kế dữ liệu về SA, thực thi (cấu hình, script, pipeline) về DevSecOps. Luật "sửa tại chỗ, CR chỉ khi người yêu cầu" áp cho mọi vai. Tài liệu dùng chung không thuộc vai nào: PM nắm đầu mục, các vai viết nội dung; mỗi tài liệu chia thành file nhỏ theo mục để máy kiểm vùng ghi tới từng mục. Bỏ `brainstorm/`: kết quả cân nhắc "có đáng làm không" ghi vào workflow. Bỏ baseline và `_legacy` (QĐ-11). Cả bốn client đều đã có subagent thật (research 2026-11-30); vùng ghi kiểm hai lớp — chặn trước ở client cho phép, kiểm sau mỗi bước ở mọi client.

Chốt cuối 2026-11-30: máy kiểm agent chỉ chạy bước có trong kế hoạch đã duyệt và đúng vai của bước, cộng kiểm vùng ghi sau mỗi bước. Thi hành theo sáu đợt, đợt nào xanh test mới sang đợt sau: (1) gỡ baseline · (2) đổi tên skill, 12 vai, router, gộp skill · (3) cây dự án mới, init / install, lệnh chuyển dự án cũ · (4) agent và các lớp kiểm · (5) review theo vai · (6) skill mới và skill tuỳ chọn.

Không còn mục mở. Chi tiết thi hành viết thành kế hoạch riêng khi chủ repo yêu cầu thi hành.

---

## §6. [Kỹ thuật] Ảnh hưởng

- `src/*/skills/**` — dời và đổi tên theo QĐ-1; `PACK.md` từng module
- `src/router/hooks/lib/rules.json` — bảng `roles` theo QĐ-3; `npm run gen`
- Agent theo vai (mới) + test canh tên skill agent tham chiếu tồn tại
- `cli/minipower.mjs` — `init` hỏi 12 vai, cây tài liệu doc-graph, lệnh chuyển dự án cũ (nháp §16); sinh file agent cho từng client từ một nguồn (nháp §17); cài theo agent (QĐ-5); cài skill tuỳ chọn theo provider / cấu hình dự án (QĐ-10)
- Gỡ `baseline-guard` (lib, bin, test, fragment ba client), phần baseline trong `token-guard*`, dòng trong `hard_conditions`, cây `02-baseline`, các đoạn nói baseline theo nghĩa snapshot đã ký (QĐ-11)
- `rules.json` bảng `roles` — thêm danh sách skill tuỳ chọn kèm điều kiện (QĐ-10)
- `docs-skeleton` → cây doc-graph; tài liệu dùng chung mỗi tài liệu một folder có `_index.md`
- `minipower-router-deliberation` ghi kết quả vào workflow; bỏ `brainstorm/` khỏi `project-skeleton`, `SAMPLE-agents.md`, `pipeline.md`, `shared-conventions.md`
- Lá `minipower-backend-*` — gộp theo sản phẩm đầu ra (QĐ-10), làm cùng đợt đổi tên
- Các lá `*-review` → `minipower-review-{vai}` (QĐ-6)
- `AGENTS.md` (triết lý, hệ tên) · `contracts/handoff.md` · `contracts/pack-manifest.md`
- Test canh pack (`*-pack.test.js`), `link-check.baseline.txt`
- `ADRs/README.md` — dòng index ADR-047

Chi tiết từng file thuộc kế hoạch thi hành ([minipower-router-plan](../../src/router/skills/minipower-router-plan/SKILL.md)), lập sau khi §5 chốt.
