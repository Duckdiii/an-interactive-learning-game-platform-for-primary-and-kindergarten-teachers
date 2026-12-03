import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  OBJECT_SOUND_MAX_MS,
  OBJECT_SOUND_REPEAT_GAP_MS,
  OBJECT_SOUND_VOLUME,
  playObjectSound,
  resetObjectSoundForTest,
} from './cpfObjectSound'

const howl = vi.hoisted(() => ({ created: [] as string[], play: vi.fn(() => 7), stop: vi.fn(), fade: vi.fn() }))
vi.mock('howler', () => ({
  Howl: class {
    constructor({ src }: { src: string[] }) {
      howl.created.push(src[0])
    }
    play = howl.play
    stop = howl.stop
    fade = howl.fade
  },
}))

describe('playObjectSound', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    resetObjectSoundForTest()
    vi.useRealTimers()
    howl.created.length = 0
    howl.play.mockClear()
    howl.stop.mockClear()
    howl.fade.mockClear()
  })

  it('không có tiếng thì không phát', () => {
    expect(playObjectSound(null)).toBe(false)
    expect(howl.play).not.toHaveBeenCalled()
  })

  it('chạm liên tục cùng một vật chỉ phát một lần; hết khoảng chờ thì phát lại, dùng lại Howl đã tạo', () => {
    expect(playObjectSound('/a.mp3')).toBe(true)
    expect(playObjectSound('/a.mp3')).toBe(false)
    vi.advanceTimersByTime(OBJECT_SOUND_REPEAT_GAP_MS)
    expect(playObjectSound('/a.mp3')).toBe(true)
    expect(howl.play).toHaveBeenCalledTimes(2)
    expect(howl.created).toEqual(['/a.mp3'])
  })

  it('vật khác thì dừng tiếng đang phát rồi phát tiếng mới ngay', () => {
    playObjectSound('/a.mp3')
    expect(playObjectSound('/b.mp3')).toBe(true)
    expect(howl.stop).toHaveBeenCalledWith(7)
    expect(howl.created).toEqual(['/a.mp3', '/b.mp3'])
  })

  it('bản ghi dài bị cắt: nhỏ dần rồi dừng sau giới hạn', () => {
    playObjectSound('/whale.ogg')
    vi.advanceTimersByTime(OBJECT_SOUND_MAX_MS - 301)
    expect(howl.fade).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(howl.fade).toHaveBeenCalledWith(OBJECT_SOUND_VOLUME, 0, 300, 7)
    expect(howl.stop).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(howl.stop).toHaveBeenCalledWith(7)
  })
})
