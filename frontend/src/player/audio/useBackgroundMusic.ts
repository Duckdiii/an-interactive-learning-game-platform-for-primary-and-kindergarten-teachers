import { useEffect, useMemo, useState } from 'react'
import { createBackgroundMusic, musicUrlForTheme } from './backgroundMusic'

/**
 * Trạng thái nhạc nền của cả phiên chơi (nằm ở màn bao ngoài nên không tắt khi sang câu mới). Mặc định bật: trình duyệt chặn
 * phát khi chưa có thao tác nên nhạc bắt đầu ở lần chạm đầu, và nút Nhạc nền để tắt.
 */
export function useBackgroundMusic(enabled = true, themeId?: string) {
  const [on, setOn] = useState(true)
  const music = useMemo(() => createBackgroundMusic(musicUrlForTheme(themeId)), [themeId])

  useEffect(() => {
    if (on && enabled) music.start()
    else music.stop()

    return () => music.stop()
  }, [enabled, on, music])

  return { on, toggle: () => setOn((value) => !value) }
}
