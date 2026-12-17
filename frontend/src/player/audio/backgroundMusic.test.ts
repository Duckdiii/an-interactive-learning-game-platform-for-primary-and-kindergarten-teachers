import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBackgroundMusic } from './backgroundMusic'
import { howlNarration } from '../../games/common/narrationActivity'

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

function fakeAudioContext() {
  const oscillators: { start: ReturnType<typeof vi.fn> }[] = []
  const close = vi.fn(() => Promise.resolve())
  const setTargetAtTime = vi.fn()
  class Ctx {
    currentTime = 0
    destination = {}
    resume = vi.fn(() => Promise.resolve())
    close = close
    createGain() { return { gain: { setTargetAtTime, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: (n: unknown) => n } }
    createOscillator() {
      const o = { type: '', frequency: { value: 0 }, start: vi.fn(), stop: vi.fn(), connect: (n: unknown) => n }
      oscillators.push(o)
      return o
    }
  }
  vi.stubGlobal('AudioContext', Ctx)
  return { oscillators, close, setTargetAtTime }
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

  it('giữ nhạc nhỏ khi đọc chồng và trả lại âm lượng cả khi clip lỗi hoặc bị dọn', () => {
    const { setTargetAtTime } = fakeAudioContext()
    const music = createBackgroundMusic()
    const prompt = howlNarration()
    const feedback = howlNarration()
    try {
      music.start()
      prompt.events.onplay(1)
      expect(setTargetAtTime).toHaveBeenLastCalledWith(0.125, 0, 0.025)
      feedback.events.onplay(2)
      prompt.events.onend(1)
      expect(setTargetAtTime).toHaveBeenCalledTimes(2)
      feedback.events.onplayerror(2)
      expect(setTargetAtTime).toHaveBeenLastCalledWith(1, 0, 0.12)
      feedback.events.onplay(3)
      feedback.dispose()
      expect(setTargetAtTime).toHaveBeenLastCalledWith(1, 0, 0.12)
      feedback.events.onplay(4)
      expect(setTargetAtTime).toHaveBeenCalledTimes(5)
    } finally {
      prompt.dispose()
      feedback.dispose()
      music.stop()
    }
  })
})
