import { Howl } from 'howler'
import { watchNarration } from '../../games/common/narrationActivity'
import { audioSource } from '../../services/pipeline/audioSource'
import { soundPath } from '../../services/pipeline/soundCatalog'

/** Nhạc nền lặp lấy từ kho nhạc của hệ thống (cùng bộ với CPF), nhỏ để không lấn giọng đọc và nhỏ hơn nữa khi đang đọc. */
const VOLUME = 0.25
const DUCKED_VOLUME = 0.08
const DEFAULT_TRACK = 'music.happy'

/** Nhạc theo chủ đề của game; chủ đề không có trong bảng dùng bản vui tươi mặc định. */
const TRACK_BY_THEME: Readonly<Record<string, string>> = {
  farm: 'music.cute',
  ocean: 'music.calm',
  jungle: 'music.playful',
  space: 'music.calm',
  school: 'music.playful',
  traffic: 'music.energetic',
  market: 'music.cute',
}

export function musicUrlForTheme(themeId: string | undefined, chosen?: string | null): string {
  return soundPath('music', chosen || (themeId && TRACK_BY_THEME[themeId]) || DEFAULT_TRACK) ?? ''
}

export interface BackgroundMusic {
  start: () => void
  stop: () => void
}

export function createBackgroundMusic(url: string): BackgroundMusic {
  let howl: Howl | null = null
  let stopWatching: (() => void) | undefined

  return {
    start() {
      if (howl || !url) return
      const current = new Howl({ src: [audioSource(url)], loop: true, html5: true, volume: VOLUME })
      // Trình duyệt chặn tự phát khi chưa có thao tác: đợi lần chạm đầu rồi phát lại.
      current.on('playerror', () => current.once('unlock', () => { if (howl === current && !current.playing()) current.play() }))
      stopWatching = watchNarration((reading) => current.volume(reading ? DUCKED_VOLUME : VOLUME))
      howl = current
      current.play()
    },
    stop() {
      stopWatching?.()
      stopWatching = undefined
      howl?.unload()
      howl = null
    },
  }
}
