// Dữ liệu giả cục bộ — không gọi API thật, không dùng MSW.
// Xoá export nào màn hình này không có trạng thái tương ứng (vd. không có khái niệm "không quyền").

export const DEFAULT = {
  items: [
    // TODO: dữ liệu mẫu khớp FR của màn hình
  ],
}

export const EMPTY = { items: [] }

export const LOADING = null // Screen.tsx tự hiện skeleton/spinner khi state === "loading"

export const ERROR = { message: "Không tải được dữ liệu" }

export const FORBIDDEN = { message: "Bạn không có quyền xem màn hình này" }
