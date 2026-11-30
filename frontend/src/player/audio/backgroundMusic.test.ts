import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBackgroundMusic } from './backgroundMusic'

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

function fakeAudioContext() {
  const oscillators: { start: ReturnType<typeof vi.fn> }[] = []
  const close = vi.fn(() => Promise.resolve())
  class Ctx {
    currentTime = 0
    destination = {}
    resume = vi.fn(() => Promise.resolve())
    close = close
    createGain() { return { gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: (n: unknown) => n } }
    createOscillator() {
      const o = { type: '', frequency: { value: 0 }, start: vi.fn(), stop: vi.fn(), connect: (n: unknown) => n }
      oscillators.push(o)
      return o
    }
  }
  vi.stubGlobal('AudioContext', Ctx)
  return { oscillators, close }
}

describe('createBackgroundMusic', () => {
  it('start phát nốt đầu ngay rồi mỗi 0,6 giây một nốt; start lần hai không nhân đôi', () => {
    vi.useFakeTimers()
    const { oscillators } = fakeAudioContext()
    const music = createBackgroundMusic()

    music.start()
    music.start()
    expect(oscillators).toHaveLength(1)
    vi.advanceTimersByTime(1200)
    expect(oscillators).toHaveLength(3)
    music.stop()
  })

  it('stop dừng hẳn và đóng AudioContext', () => {
    vi.useFakeTimers()
    const { oscillators, close } = fakeAudioContext()
    const music = createBackgroundMusic()

    music.start()
    music.stop()
    vi.advanceTimersByTime(3000)
    expect(oscillators).toHaveLength(1)
    expect(close).toHaveBeenCalled()
  })

  it('trình duyệt không có Web Audio thì start im lặng', () => {
    vi.stubGlobal('AudioContext', undefined)
    expect(() => createBackgroundMusic().start()).not.toThrow()
  })
})
