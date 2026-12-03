import { useEffect, useState } from 'react'

/** Font tròn của app (`@font-face` trong index.css). Canvas không kế thừa font CSS nên phải gọi đúng tên family này. */
export const CANVAS_FONT_FAMILY = '"Nunito Variable", system-ui, sans-serif'
export const CANVAS_FALLBACK_FONT_FAMILY = 'system-ui, sans-serif'
// Có chữ tiếng Việt để trình duyệt tải cả tệp vietnamese (index.css tách tệp theo unicode-range).
const SAMPLE_TEXT = 'Aa ăâđêôơư ạảấ'
const FONT_QUERY = 'bold 34px "Nunito Variable"'

function isFontLoaded(): boolean {
  try {
    return typeof document !== 'undefined' && typeof document.fonts?.check === 'function' && document.fonts.check(FONT_QUERY, SAMPLE_TEXT)
  } catch {
    return false
  }
}

/**
 * Konva đo và ngắt dòng chữ lúc đặt thuộc tính, không vẽ lại khi webfont tải xong. Hook trả font dự phòng cho tới
 * khi Nunito tải xong rồi mới trả Nunito: `fontFamily` đổi giá trị thì Konva đo lại chữ.
 */
export function useCanvasFont(): string {
  // Font đã tải (renderer mở sau, câu kế tiếp) thì dùng Nunito ngay, không vẽ font dự phòng một nhịp rồi đổi.
  const [ready, setReady] = useState(() => isFontLoaded())
  useEffect(() => {
    if (ready || typeof document === 'undefined' || !document.fonts) return
    let alive = true
    document.fonts
      .load(FONT_QUERY, SAMPLE_TEXT)
      .then((faces) => {
        if (alive && faces.length > 0) setReady(true)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [ready])
  return ready ? CANVAS_FONT_FAMILY : CANVAS_FALLBACK_FONT_FAMILY
}
