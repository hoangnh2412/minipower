import { useState } from "react"
// Thay bằng component thật của @platform/core cho đúng màn hình này, ví dụ:
// import { DataTable, Button, Message } from "@platform/core"
import { DEFAULT, EMPTY, LOADING, ERROR, FORBIDDEN } from "./mock"

/**
 * UC: {MOD}-UC-NNN · FR: {MOD}-FR-NNN
 * Phương án: {variant}
 */
type ScreenState = "default" | "empty" | "loading" | "error" | "forbidden"

const DATA: Record<ScreenState, unknown> = {
  default: DEFAULT,
  empty: EMPTY,
  loading: LOADING,
  error: ERROR,
  forbidden: FORBIDDEN,
}

export default function Screen() {
  const [state, setState] = useState<ScreenState>("default")

  return (
    <div>
      {/* Thanh chuyển trạng thái — chỉ để demo, bỏ khi promote sang code thật */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {(Object.keys(DATA) as ScreenState[]).map((s) => (
          <button key={s} onClick={() => setState(s)}>
            {s}
          </button>
        ))}
      </div>

      {/* TODO: render bằng component @platform/core thật, dữ liệu lấy từ DATA[state] */}
      <pre>{JSON.stringify(DATA[state], null, 2)}</pre>
    </div>
  )
}
