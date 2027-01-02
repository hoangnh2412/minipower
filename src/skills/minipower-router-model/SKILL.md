---
name: minipower-router-model
description: Chọn model cho một việc/skill theo độ phức tạp để tiết kiệm token — việc đơn giản dùng model rẻ, việc ảnh hưởng nhiều/rủi ro cao dùng model mạnh, chọn model đắt phải nêu lý do. Dùng khi chọn model, tiết kiệm token, phân bổ model theo task.
metadata:
  workflow: github
  version: 0.3.0
---

# minipower-router-model

Chọn model theo việc, không theo thói quen. Verdict cuối do **người** khi chọn model đắt cho việc ảnh hưởng lớn.

**Loại việc:** router (cross-phase) · **Không** sinh DOC — sinh *gợi ý model + lý do*.

Dùng trước khi [minipower-router-implement](../minipower-router-implement/SKILL.md) thực thi một task, hoặc bất cứ lúc nào cần quyết model cho một việc cụ thể.

## Phiếu chấm → hạng model (#70)

Bảng 3 dòng cũ xếp theo **tên nhóm việc** nên không dùng được trong luồng plan: không có cách xếp một bước cụ thể vào đúng dòng, và cùng tên "sửa bug" thì ca đã rõ nguyên nhân với ca chưa rõ chênh tới 6 điểm. Nay xếp theo **đặc điểm đếm được**.

Dùng đúng bốn câu của [minipower-router § Phiếu chấm](../minipower-router/SKILL.md#phiếu-chấm--thay-phép-thử-bằng-lời-70), **cộng câu thứ năm chỉ dành cho hạng model**:

| # | Câu hỏi | Đếm gì | 0 | 1 | 2 | 3 |
|---|---|---|---|---|---|---|
| 6 | `sources` — phải đối chiếu bao nhiêu nguồn để ra kết luận | số nguồn phải mở | 1 nguồn, trả lời trực tiếp | 2–3 nguồn | ≥ 4 nguồn, hoặc phải suy ra điều không nguồn nào nói thẳng | phải dựng giả thuyết rồi tự kiểm chứng |

**Điểm model** = (bốn câu của router) + `sources` × 2 → thang 0–16. Mốc: **cheap ≤ 8 · mid 9–13 · top ≥ 14**.

Câu 6 tồn tại vì nhóm việc **chỉ-đọc** (hỏi đáp tài liệu, research — phần lớn khối lượng hàng ngày) luôn ra điểm duyệt thấp dù rất khó. Nó **chỉ** vào điểm model, **không** vào điểm duyệt: mức duyệt và hạng model không dùng chung được một bộ câu hỏi.

### Sàn (chỉ NÂNG) và trần (chỉ HẠ) — hai nhóm tách rời

| Dấu hiệu | Luật |
|---|---|
| Ghi vào mã nguồn (`.js .mjs .cjs .ts .cs`) | **sàn** `mid` — không dùng model rẻ |
| `clarity` = 3 (đầu vào mơ hồ) | **sàn** `mid` |
| `blast` = 3 **và** `novelty` ≥ 2 | **sàn** `top` |
| `sources` = 3 (phải dựng giả thuyết rồi tự kiểm chứng) | **sàn** `top` |
| `blast` = 3 **nhưng** `novelty` ≤ 1 **và** có bước kiểm máy | **trần** `mid` + kế hoạch BẮT BUỘC có bước kiểm máy |

**Thứ tự áp bắt buộc: điểm → sàn → trần.** Trần áp SAU sàn, nên trần thắng. Dính cả hai luật ngược chiều mà không khai thứ tự thì hai người hiện thực ra hai kết quả khác nhau mà không ai sai. Ca thật: chép y khuôn một luật đã có, 4 nơi dựa vào, có bộ test ghim kết quả → sàn đẩy lên `top`, trần kéo về **`mid`** — đúng bản chất việc.

### Hạng, không phải tên model

`workflow.yaml` khai `model_tier: cheap | mid | top` — **hạng, không ghi tên model**. File này commit lên git và dùng chung cả đội; tên model là lựa chọn cá nhân, không đưa vào sổ dùng chung. Tên tra lúc chạy từ bảng `model_tiers` của profile dự án: mặc định `memory/profile.json`, người ghi đè ở `memory/profile.user.json`, **gộp theo TỪNG KHOÁ** — ghi đè `top` thì `cheap` + `mid` vẫn lấy từ mặc định. Nguồn khai ở `rules.json → complexity.definitions.model_names_source`; `rules.json` **không** chứa tên model nào (minipower không phải agent runtime).

Khai lệch ≥ 2 bậc so với phiếu chấm → `workflow:check` **cảnh báo**, không chặn.

## Nêu lý do khi chọn đắt

Chọn hạng cao hơn phiếu chấm, hoặc chọn `top` cho việc nhìn tưởng đơn giản → nêu lý do một dòng để người xác nhận trước khi dùng, nếu chi phí token là mối quan tâm của dự án.

## Ranh giới

- Không tự đổi model giữa một task đang chạy nếu không có lý do mới.
- Không quyết thay người về ngân sách token tổng của dự án — chỉ gợi ý theo từng việc.
- Gate mềm: không hook nào chặn hạng model, chỉ advisory + một dòng cảnh báo khi khai lệch.
- **Phần thi hành chưa chốt:** lá này chỉ *tính hạng* và *tra bảng tên model*. Đọc hạng rồi truyền cờ model cho agent vai là việc chưa được duyệt — không tự làm.
- Hai bậc `cheap` và `micro` hiện là số đặt cho chạy được: 24 ca hiệu chỉnh chỉ có **1 ca `cheap`**, 0 ca `micro`. Ghi mỗi ca đã quyết vào sổ `memory/complexity-casebook.jsonl` kèm hạng **người** chọn — đó là dữ liệu duy nhất để hiệu chỉnh sau này.

## Anti-patterns

- Dùng model mạnh nhất cho mọi việc "để chắc ăn" — 23/24 ca của bản nháp đầu rơi vào một bậc, tức là không phân loại gì.
- Dùng model rẻ cho việc ảnh hưởng nhiều module, hoặc cho việc ghi vào mã nguồn.
- Xếp hạng theo **tên nhóm việc** thay vì theo đặc điểm đếm được.
- Ghi **tên model** vào `workflow.yaml` hoặc vào `rules.json`.

Hướng dẫn người: [README.md](README.md).
