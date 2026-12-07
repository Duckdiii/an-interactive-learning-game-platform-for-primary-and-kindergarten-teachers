import { useEffect, useState } from 'react'

/**
 * Bật gợi ý một lần sau `delayMs` kể từ lúc `waiting` (chưa trả lời) bắt đầu. `delayMs = null` là không bao giờ gợi ý.
 * `waiting` về false thì gợi ý tắt và đếm lại từ đầu lần sau. Dùng với `key` theo câu hỏi.
 * `activity` tăng mỗi lần trẻ chạm vào màn chơi: đang thao tác thì gợi ý tắt và đếm lại (bé vừa đặt đúng một vật
 * mà chưa bấm "Xong rồi" không nên bị nhắc "thử một lần nhé").
 */
export function useHint(delayMs: number | null, waiting: boolean, activity = 0) {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    if (delayMs === null || !waiting) return

    const id = setTimeout(() => setShown(true), delayMs)

    return () => {
      clearTimeout(id)
      setShown(false)
    }
  }, [delayMs, waiting, activity])

  return shown && waiting
}
