import { afterEach, describe, expect, it, vi } from 'vitest'

vi.unmock('./backgroundMusic')

const howls = vi.hoisted(() => [] as { opts: { src: string[]; loop: boolean }; play: () => void; unload: () => void; volume: (v: number) => void; on: () => void; once: () => void; playing: () => boolean }[])
vi.mock('howler', () => ({
  Howl: class {
    play = vi.fn(); unload = vi.fn(); volume = vi.fn(); on = vi.fn(); once = vi.fn(); playing = vi.fn(() => false)
    opts: { src: string[]; loop: boolean }
    constructor(opts: { src: string[]; loop: boolean }) { this.opts = opts; howls.push(this) }
  },
}))

import { createBackgroundMusic, musicUrlForTheme } from './backgroundMusic'
import { howlNarration } from '../../games/common/narrationActivity'

afterEach(() => { howls.length = 0 })

describe('musicUrlForTheme', () => {
  it('chọn nhạc theo chủ đề và dùng bản vui tươi cho chủ đề lạ hoặc không có', () => {
    expect(musicUrlForTheme('traffic')).toBe('/assets/music/music-energetic.ogg')
    expect(musicUrlForTheme('owl')).toBe('/assets/music/music-happy.mp3')
    expect(musicUrlForTheme(undefined)).toBe('/assets/music/music-happy.mp3')
  })
})

describe('createBackgroundMusic', () => {
  it('start phát bản nhạc lặp, start lần hai không nhân đôi, stop giải phóng', () => {
    const music = createBackgroundMusic('/assets/music/music-calm.ogg')

    music.start()
    music.start()
    expect(howls).toHaveLength(1)
    expect(howls[0].opts.loop).toBe(true)
    expect(howls[0].play).toHaveBeenCalledTimes(1)
    music.stop()
    expect(howls[0].unload).toHaveBeenCalled()
  })

  it('không có đường dẫn thì im lặng', () => {
    createBackgroundMusic('').start()
    expect(howls).toHaveLength(0)
  })

  it('hạ nhỏ nhạc khi đang đọc và trả lại khi đọc xong', () => {
    const music = createBackgroundMusic('/assets/music/music-calm.ogg')
    const prompt = howlNarration()
    try {
      music.start()
      prompt.events.onplay(1)
      expect(howls[0].volume).toHaveBeenLastCalledWith(0.08)
      prompt.events.onend(1)
      expect(howls[0].volume).toHaveBeenLastCalledWith(0.25)
    } finally {
      prompt.dispose()
      music.stop()
    }
  })
})
