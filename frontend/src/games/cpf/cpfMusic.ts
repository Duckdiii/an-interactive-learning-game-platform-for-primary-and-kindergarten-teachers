import { useCallback, useEffect, useRef, useState } from 'react'
import { Howl } from 'howler'
import { audioSource } from '../../services/pipeline/audioSource'

/** Nhạc nền nhỏ để không lấn giọng đọc đề; khi đang đọc đề thì nhỏ hơn nữa. */
export const CPF_MUSIC_VOLUME = 0.25
export const CPF_MUSIC_DUCKED_VOLUME = 0.08

/**
 * Nhạc nền lặp của CPF. `url` rỗng thì không phát. Trình duyệt chặn tự phát khi chưa có thao tác của người dùng:
 * Howler báo `playerror`, đợi sự kiện `unlock` (lần chạm đầu) rồi phát lại.
 */
export function useCpfMusic(url: string | undefined, initiallyOn: boolean) {
  const [on, setOn] = useState(initiallyOn)
  const howlRef = useRef<Howl | null>(null)
  const onRef = useRef(on)

  useEffect(() => {
    if (!url) return
    const howl = new Howl({ src: [audioSource(url)], loop: true, html5: true, volume: CPF_MUSIC_VOLUME })
    // Trẻ có thể đã tắt nhạc trước lúc mở khóa (chính lần chạm đầu là nút nhạc).
    howl.on('playerror', () => howl.once('unlock', () => {
      if (onRef.current && !howl.playing()) howl.play()
    }))
    howlRef.current = howl
    return () => {
      howlRef.current = null
      howl.unload()
    }
  }, [url])

  useEffect(() => {
    onRef.current = on
    const howl = howlRef.current
    if (!howl) return
    if (on && !howl.playing()) howl.play()
    if (!on) howl.pause()
  }, [on, url])

  const duck = useCallback((speaking: boolean) => {
    howlRef.current?.volume(speaking ? CPF_MUSIC_DUCKED_VOLUME : CPF_MUSIC_VOLUME)
  }, [])
  const toggle = useCallback(() => setOn((v) => !v), [])

  return { on, toggle, duck, available: Boolean(url) }
}
