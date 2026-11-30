# own-frontend-code — diff frontend TypeScript / React

Vai chủ `frontend-developer` · artifact: `frontend/**` (feature, host, test) — diff của bước.

## Phạm vi

1. Mặc định `git diff <base>...HEAD` (base theo workflow hoặc người chỉ định, mặc định `main`). Người chỉ định file / path → review các file đó, vẫn đọc call chain trực tiếp khi cần hiểu impact.
2. Đọc toàn bộ hunk; mở file đầy đủ khi hunk cắt ngữ cảnh (effect, dependency array, handler); theo call chain một cấp khi thay đổi chạm `call*`, `handleAction`, props hợp đồng page (`callback` / `content` / controlled), route, quyền.
3. Không lấy được diff → hỏi base / danh sách file trong một lượt, không đoán phạm vi.

## Tiêu chí

| Tiêu chí | Soát gì | Cách kiểm / lệnh | Mức mặc định |
|---|---|---|---|
| `hooks-effect-async` | Hooks, effect, bất đồng bộ — [reference/react-checklist.md § Hooks & effect · § Bất đồng bộ](../reference/react-checklist.md#hooks--effect) | đối chiếu mục với diff; chỉ ghi mục diff chạm, có đường thực thi | nên sửa |
| `checklist-react` | Dữ liệu & hiển thị · form · bảo mật · hiệu năng (cần bằng chứng) · accessibility · test — các mục còn lại của [reference/react-checklist.md](../reference/react-checklist.md) | như trên | nên sửa |
| `luật-kit-platform-core` | Dùng kit đúng cách: HTTP & lỗi · mock (nhánh tạm) · thao tác ghi qua `handleAction` · hợp đồng page · điều hướng & quyền · UI PrimeReact v11 / Tailwind · dependency — [reference/kit-checklist.md](../reference/kit-checklist.md) | `npm run lint` (R1–R7, M1 khi `CI=true`) gác phần máy · soát phần còn lại trên diff | nên sửa |
| `dùng-platform-trước` | Kit đã có thì dùng, không tự viết (`ConfirmDialog`, `FeatureDialog`, `notify`, `ListPagination`, page danh sách / form của kit); có slot / callback / controlled thì mở rộng, không sửa source page của kit (fork); tự viết thì có comment `shortcut: <giới hạn>, <khi nào nâng>` + một mục `memory/agents/frontend-developer/platform-gaps.md` | tìm component tự viết trùng kit · mỗi `shortcut:` trong diff ↔ một mục platform-gaps | nên sửa |

Nâng lên **phải sửa** khi vi phạm có kịch bản hỏng production: lỗ hổng bảo mật · mất / ghi sai dữ liệu · race tái hiện được · logic sai trên luồng chính · phá contract mà nơi khác phụ thuộc (API, props page, route). Thứ tự ưu tiên: Security → dữ liệu → race / state sai → logic → breaking contract → performance → maintainability. Một vi phạm một dòng, ghi theo tiêu chí khớp nhất.

## Nguyên tắc

- Mỗi góp ý: failure scenario cụ thể · impact thật · file / hàm · đề xuất sửa ngắn (code mẫu nếu cần). Thiếu ngữ cảnh để kết luận → nói rõ cần gì trong `Góp ý`, không bịa.
- Không nitpick style / format / đặt tên — `tsc` + ESLint gác ([minipower-frontend-convention-react](../../minipower-frontend-convention-react/README.md)); import sai chiều có lint R1–R7, page còn gọi mock có M1 ([minipower-frontend-architecture-react](../../minipower-frontend-architecture-react/README.md)). Repo chưa có hai lớp đó → một góp ý *ghi chú* đề xuất dựng **một lần**, không lặp mỗi PR.
- Không giải thích best practice chung chung; không đề xuất refactor lớn nếu không cần.
- Code ổn thì không cố tìm lỗi nhỏ: bảng trống + đề xuất `đạt`.
