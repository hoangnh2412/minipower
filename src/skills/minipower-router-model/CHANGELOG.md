# Changelog — minipower-router-model

## 0.3.0 · 2026-12-31

- **Thay bảng 3 dòng bằng phiếu chấm (#70).** Bảng cũ xếp theo *tên nhóm việc* nên không dùng được trong luồng plan: không có cách xếp một bước cụ thể vào đúng dòng. Nay dùng bốn câu của `minipower-router` + câu thứ năm riêng cho hạng model (`sources` — số nguồn phải đối chiếu, hệ số ×2), điểm model 0–16, mốc `cheap ≤8 · mid 9–13 · top ≥14`. Mọi con số là SSOT ở `rules.json → complexity`.
- **Tách sàn và trần thành hai nhóm**, nói rõ dòng nào nâng dòng nào hạ — bảng cũ gộp cả hai dưới một cái tên "luật sàn", trong đó có đúng một dòng thực ra là trần. Khai **thứ tự áp: điểm → sàn → trần** (trần áp sau sàn, trần thắng).
- Thêm § *Hạng, không phải tên model*: `workflow.yaml` khai `model_tier: cheap | mid | top`; tên model tra lúc chạy từ `model_tiers` của profile (mặc định `memory/profile.json`, ghi đè `memory/profile.user.json`, **gộp theo từng khoá**). `rules.json` không chứa tên model nào.
- Ghi rõ **phần thi hành chưa chốt** (đọc hạng rồi truyền cờ model cho agent vai) và hai bậc `cheap` / `micro` chưa có dữ liệu kiểm.

## 0.2.0 · 2026-12-01

- `description` rút gọn theo ngân sách mô tả (A17), từ kích hoạt giữ nguyên: bỏ vế cuối lặp ý "chọn model đắt phải nêu lý do".

## 0.1.3 · 2026-11-30

- README: link hub router (đã gộp) → [src/agents/README.md § Skill dùng chung](../../agents/README.md#skill-dùng-chung-agent-chính).
- SKILL: dòng `**Pack:**` → `**Loại việc:**`. "≥ 2 pack" → "≥ 2 loại việc".

## 0.1.2 · 2026-11-30

- Dời sang `src/skills/` (ADR-047 đợt 2 — cây phẳng); sửa link tương đối theo đường dẫn mới, nội dung không đổi.

## 0.1.1 · 2026-11-30

- Gỡ baseline theo ADR-047 QĐ-11: tiêu chí chọn model mạnh chỉ còn «ảnh hưởng nhiều module/pack».

## 0.1.0 · 2026-11-07

- Phiên bản ban đầu.
