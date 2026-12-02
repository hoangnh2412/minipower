// Dữ liệu giả cục bộ — CẤM gọi API, kết nối DB, WebSocket hay bất kỳ nguồn ngoài nào.
// Lưu trạng thái người dùng đang thao tác (tab, form, danh sách đã sửa) vào localStorage.
// Xoá export nào màn hình này không có trạng thái tương ứng (vd. không có khái niệm "không quyền").

const STORAGE_KEY = "{module}-{feature}-{variant}"

/** Đọc danh sách item từ localStorage, fallback về DEFAULT.items nếu chưa có. */
export function loadItems(): unknown[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : DEFAULT.items
  } catch {
    return DEFAULT.items
  }
}

/** Lưu danh sách item vào localStorage. */
export function saveItems(items: unknown[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
}

export const DEFAULT = {
  items: [
    // TODO: dữ liệu mẫu khớp FR của màn hình
  ],
}

export const EMPTY = { items: [] }

export const LOADING = null // Screen.tsx tự hiện skeleton/spinner khi state === "loading"

export const ERROR = { message: "Không tải được dữ liệu" }

export const FORBIDDEN = { message: "Bạn không có quyền xem màn hình này" }
