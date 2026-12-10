import { useCallback, useEffect, useState } from 'react'

/** Chế độ chỉ hiện game vẫn dùng được khi trình duyệt không cho ẩn thanh địa chỉ. */
export function useFullscreen() {
  const [active, setActive] = useState(false)

  useEffect(() => {
    const update = () => setActive(Boolean(document.fullscreenElement))

    document.addEventListener('fullscreenchange', update)

    return () => {
      document.removeEventListener('fullscreenchange', update)
      // Rời trang trình chiếu (Kết thúc) thì trả màn hình về bình thường.
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined)
    }
  }, [])

  const toggle = useCallback(() => {
    setActive(!active)
    try {
      const request = active
        ? document.fullscreenElement && document.exitFullscreen?.()
        : document.documentElement.requestFullscreen?.()
      void request?.catch(() => undefined)
    } catch {
      // Bố cục toàn màn hình vẫn hoạt động trong trang.
    }
  }, [active])

  const exitWithEscape = () => {
    if (!active || document.fullscreenElement) return false
    toggle()
    return true
  }

  return { active, toggle, exitWithEscape }
}

export type PresentFullscreen = ReturnType<typeof useFullscreen>
