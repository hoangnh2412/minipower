# Excel workbook — chi tiết sheet, công thức, mode giá, đọc ngược

Tham chiếu từ [SKILL.md](../SKILL.md) § Bước 2.

## Workbook — 10 sheet, header luôn ở dòng 5

| Sheet | Việc | Ô nhập tay |
|---|---|---|
| `00-THAMSO` | **Toàn bộ 18 tham số nhập tay**, nhóm theo chủ đề | cột D |
| `01-CATALOG` | MH theo mã (công tay) | tt · pt · xn |
| `02-ADDER` | MH cộng thêm theo đặc tính | MH/đơn vị |
| `03-DONGMUC` | Dòng mục — gói theo nguồn | A..V (có `Giai đoạn`, `Vai trò`) |
| `04-NEN` | Hạng mục nền — phí khung | MH gốc |
| `05-TONGHOP` | Ba cấu phần → Σ MH → Σ MD → Σ MM → giá bán | — |
| `06-QUYDOI` | Năng lực: MD khả dụng → MD/man-month | — (dẫn xuất) |
| `07-GIAVON` | Giá vốn từ lương + bảo hiểm + overhead | — (dẫn xuất) |
| `08-VAITRO` | Hệ số đơn giá theo vai trò + MD theo chặng | hệ số (cột C) |
| `09-NGHIEMTHU` | Tiêu chí nghiệm thu theo `kind` | — (từ catalog) |

3 giai đoạn `discovery` / `design` / `delivery` (`delivery` là hỗ trợ NHẸ sau bàn giao, `kind=ho_tro`). Không có dòng buffer rủi ro, không có ROM; mode `mm` không có bước margin. Cờ rủi ro vẫn in ở cuối `05-TONGHOP` nhưng **chỉ để nêu**, không nhân vào giá.

Báo cáo nội bộ chia **5 phần**: (0) Tổng quan · (I) Chi tiết giá — cấu phần giá, đơn giá man-month/man-day, thành tiền theo giai đoạn + theo vai trò · (II) Chi tiết công việc — Hạng mục chung (nền) → 10 nhóm công việc → Báo cáo & bàn giao → Hỗ trợ triển khai · (III) Tiêu chí nghiệm thu · (IV) Rủi ro — kèm Phụ lục Cảnh báo đọc file. Sửa `WORK_GROUPS` trong `scripts/params.py` nếu muốn đổi cách gom nhóm.

## Công thức — một thứ tự duy nhất

```
MH gốc    = Σ(tt+pt+xn) × SL
MH adder  = Σ(MH/đơn vị × số lượng)        ← KHÔNG trừ auto_pct
MH        = (MH gốc × (1−reuse) × (1−auto) + MH adder) × (1+adjust)
```

`auto_pct` chỉ trừ phần sinh được bằng script. Phán xét con người (PII, CDC, grain) nằm ở adder nên không bị trừ.

## Hai cách tính giá — chọn bằng `gia_mode`

| mode | Đầu vào | Chuỗi |
|---|---|---|
| `mm` | `don_gia_mm` — đơn giá bán **bình quân** / man-month trên toàn cơ cấu vai trò (BA/DM/DA/PM) | Σ MD ÷ MD/MM → **Σ MM** × đơn giá bình quân = Giá bán |
| `gia_von` | `luong_thang` · `thang_luong` · `bao_hiem_pct` · `overhead_pct` · `margin_pct` | Σ MD × giá vốn/MD → Chi phí ÷ (1 − margin) = Giá bán |

**Ở mode `mm`, `don_gia_mm` KHÔNG phải mức nền riêng vai trò nào** (vd. riêng BA) — số nhập vào chính là đơn giá bình quân mục tiêu; `price()` trong `scripts/params.py` tự suy ngược mức nền theo hệ số vai trò (`ROLE_HESO`, weighted theo cơ cấu MD thật của dự án) để Σ Giá bán ÷ Σ MM khớp đúng số đã nhập, không lệch. Báo cáo nội bộ (I.2.1) in kèm bảng phụ suy ra mức nền từng vai trò cho ai cần xem riêng BA/DM/DA/PM.

Ở mode `mm`, đơn giá bán **đã gồm** margin và overhead → không cộng margin lần nữa.
Ở mode `gia_von`, margin là **trên giá bán**: chia `(1 − margin)`, không phải nhân `1 + margin`.

```
giá vốn/MD = (lương × số tháng × (1 + bảo hiểm)) × (1 + overhead_pct) ÷ MD bán được/năm
MD/man-month = ((MD danh nghĩa − lễ − phép) × utilization) ÷ 12
```

**Khối đối chiếu** ở cuối `05-TONGHOP` chạy ở cả hai mode khi có `luong_thang`: nó so đơn giá đang bán với giá vốn thật và in **margin thực trên giá bán**.

**Bẫy: 1 man-month không bằng 21,7 ngày.** Catalog đếm MH là giờ hữu ích, nên Σ MD là ngày hữu ích — mẫu số quy đổi phải là ngày *thực giao được* (≈15,80, không phải 260÷12).

`06-QUYDOI` và `07-GIAVON` được tính lại trong Python (`scripts/params.py`) khi đọc ngược, nên đúng số cả khi file chưa mở trong Excel.

## Đọc ngược — không tin cache Excel

`from_xlsx.py` **tính lại** mọi số từ ô nhập tay thay vì đọc kết quả công thức, nên chạy được cả khi file chưa từng mở trong Excel. Khi Excel có cache, script đối chiếu và báo lệch > 0,01 — bắt được ô công thức bị ghi đè tay.

Đọc dòng mục đến khi gặp 3 dòng trống liền nhau ở cả `Hạng mục` và `Mã`, nên thêm/xoá dòng giữa bảng không làm sai. Mã không có trong `01-CATALOG` thì bỏ qua kèm cảnh báo, không âm thầm tính 0.

## Thương mại — không commit

`DON_GIA_MM` và `LUONG_THANG` là số thương mại. `examples/` để cả hai `null`; truyền lúc chạy bằng `--set`, hoặc điền trong `00-THAMSO`. Không commit `*.xlsx` và `out/` sinh ra — chứa số thương mại.

Tên khách hàng / dự án **không hardcode** ở đâu trong `scripts/` — đọc từ `00-THAMSO` (`Khách hàng`, `Dự án`) qua `read_params()`, hoặc truyền qua `--set`/cờ CLI. `examples/estimate-vna-lakehouse.json` và `references/vi-du-vna-lakehouse.md` là ví dụ minh hoạ công thức (số test, không phải đơn giá/khách thật) — không phải cấu hình mặc định.
