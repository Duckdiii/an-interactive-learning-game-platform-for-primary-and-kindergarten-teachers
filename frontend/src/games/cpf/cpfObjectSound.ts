import { Howl } from 'howler'
import { audioSource } from '../../services/pipeline/audioSource'

/** To hơn nhạc nền (0.25) để trẻ nghe rõ tiếng vật. */
export const OBJECT_SOUND_VOLUME = 0.7
/** Một số bản ghi dài (sư tử 9 giây, cá voi 30 giây): chỉ phát đoạn đầu rồi nhỏ dần. */
export const OBJECT_SOUND_MAX_MS = 2500
const FADE_MS = 300
/** Trẻ chạm liên tục vào cùng một vật thì không phát chồng lại. */
export const OBJECT_SOUND_REPEAT_GAP_MS = 1500

const cache = new Map<string, Howl>()
let current: { howl: Howl; id: number; timer: ReturnType<typeof setTimeout> } | null = null
let last: { url: string; at: number } | null = null

/** Dừng tiếng vật đang phát (renderer gọi khi gỡ). */
export function stopObjectSound() {
  stopCurrent()
}

function stopCurrent() {
  if (!current) return
  clearTimeout(current.timer)
  current.howl.stop(current.id)
  current = null
}

/** Phát tiếng vật thật; trả về true nếu có phát (để phản hồi đúng/sai đi sau tiếng vật). */
export function playObjectSound(url: string | null): boolean {
  if (!url) return false
  const now = Date.now()
  if (last && last.url === url && now - last.at < OBJECT_SOUND_REPEAT_GAP_MS) return false
  last = { url, at: now }
  stopCurrent()
  let howl = cache.get(url)
  if (!howl) {
    howl = new Howl({ src: [audioSource(url)], volume: OBJECT_SOUND_VOLUME })
    cache.set(url, howl)
  }
  const h = howl
  const id = h.play()
  const fade = setTimeout(() => {
    h.fade(OBJECT_SOUND_VOLUME, 0, FADE_MS, id)
    if (current) current.timer = setTimeout(stopCurrent, FADE_MS)
  }, OBJECT_SOUND_MAX_MS - FADE_MS)
  current = { howl: h, id, timer: fade }
  return true
}

/** Chỉ dùng trong test: xoá trạng thái giữa các ca. */
export function resetObjectSoundForTest() {
  stopCurrent()
  cache.clear()
  last = null
}
