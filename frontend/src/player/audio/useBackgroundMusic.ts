import { useEffect, useRef, useState } from 'react'
import { createBackgroundMusic } from './backgroundMusic'

/** Trạng thái nhạc nền của cả phiên chơi (nằm ở PlayController nên không tắt khi sang câu mới). Mặc định tắt. */
export function useBackgroundMusic(enabled = true) {
  const [on, setOn] = useState(false)
  const music = useRef(createBackgroundMusic())

  useEffect(() => {
    const current = music.current
    if (on && enabled) current.start()
    else current.stop()

    return () => current.stop()
  }, [enabled, on])

  return { on, toggle: () => setOn((value) => !value) }
}
