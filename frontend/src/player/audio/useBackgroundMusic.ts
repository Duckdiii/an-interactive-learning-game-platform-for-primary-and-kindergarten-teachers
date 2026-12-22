import { useEffect, useMemo, useState } from 'react'
import { createBackgroundMusic, musicUrlForTheme } from './backgroundMusic'

/**
 * Trạng thái nhạc nền của cả phiên chơi (nằm ở màn bao ngoài nên không tắt khi sang câu mới). Mặc định bật: trình duyệt chặn
 * phát khi chưa có thao tác nên nhạc bắt đầu ở lần chạm đầu, và nút Nhạc nền để tắt.
 */
export function useBackgroundMusic(enabled = true, themeId?: string, chosen?: string | null) {
  const available = chosen !== 'none'
  const [on, setOn] = useState(true)
  const music = useMemo(() => createBackgroundMusic(musicUrlForTheme(themeId, chosen)), [themeId, chosen])

  useEffect(() => {
    if (on && enabled && available) music.start()
    else music.stop()

    return () => music.stop()
  }, [enabled, on, available, music])

  return { on, available, toggle: () => setOn((value) => !value) }
}
