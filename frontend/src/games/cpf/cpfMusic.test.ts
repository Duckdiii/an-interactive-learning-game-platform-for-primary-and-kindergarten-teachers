import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CPF_MUSIC_DUCKED_VOLUME, CPF_MUSIC_VOLUME, useCpfMusic } from './cpfMusic'

const { howls, FakeHowl } = vi.hoisted(() => {
  const howls: InstanceType<typeof FakeHowl>[] = []
  class FakeHowl {
  options: Record<string, unknown>
  isPlaying = false
  handlers: Record<string, () => void> = {}
  play = vi.fn(() => { this.isPlaying = true })
  pause = vi.fn(() => { this.isPlaying = false })
  playing = () => this.isPlaying
  volume = vi.fn()
  unload = vi.fn()
  on = vi.fn((event: string, fn: () => void) => { this.handlers[event] = fn })
  once = vi.fn((event: string, fn: () => void) => { this.handlers[event] = fn })
  constructor(options: Record<string, unknown>) {
    this.options = options
    howls.push(this)
  }
  }
  return { howls, FakeHowl }
})
vi.mock('howler', () => ({ Howl: FakeHowl }))

beforeEach(() => {
  howls.length = 0
})

describe('useCpfMusic', () => {
  it('phát lặp, âm lượng nhỏ khi bật sẵn; dọn khi đóng', () => {
    const { unmount } = renderHook(() => useCpfMusic('/assets/music/music-cute.ogg', true))
    expect(howls).toHaveLength(1)
    expect(howls[0].options).toMatchObject({ loop: true, volume: CPF_MUSIC_VOLUME })
    expect(howls[0].play).toHaveBeenCalledTimes(1)
    unmount()
    expect(howls[0].unload).toHaveBeenCalled()
  })

  it('tắt sẵn thì không phát cho tới khi bấm nút; bấm lần nữa thì dừng', () => {
    const { result } = renderHook(() => useCpfMusic('/m.ogg', false))
    expect(howls[0].play).not.toHaveBeenCalled()
    act(() => result.current.toggle())
    expect(result.current.on).toBe(true)
    expect(howls[0].play).toHaveBeenCalledTimes(1)
    act(() => result.current.toggle())
    expect(howls[0].pause).toHaveBeenCalled()
  })

  it('nhỏ nhạc khi đang đọc đề rồi trả lại', () => {
    const { result } = renderHook(() => useCpfMusic('/m.ogg', true))
    result.current.duck(true)
    result.current.duck(false)
    expect(howls[0].volume.mock.calls).toEqual([[CPF_MUSIC_DUCKED_VOLUME], [CPF_MUSIC_VOLUME]])
  })

  it('trình duyệt chặn tự phát thì phát lại ở lần mở khóa âm thanh', () => {
    renderHook(() => useCpfMusic('/m.ogg', true))
    const howl = howls[0]
    howl.isPlaying = false
    act(() => howl.handlers.playerror())
    act(() => howl.handlers.unlock())
    expect(howl.play).toHaveBeenCalledTimes(2)
  })

  it('tắt nhạc trước khi trình duyệt mở khóa thì không phát lúc mở khóa', () => {
    const { result } = renderHook(() => useCpfMusic('/m.ogg', true))
    const howl = howls[0]
    howl.isPlaying = false
    act(() => howl.handlers.playerror())
    act(() => result.current.toggle())
    act(() => howl.handlers.unlock())
    expect(howl.play).toHaveBeenCalledTimes(1)
    expect(howl.isPlaying).toBe(false)
  })

  it('không có url thì không tạo nhạc', () => {
    const { result } = renderHook(() => useCpfMusic(undefined, true))
    expect(howls).toHaveLength(0)
    expect(result.current.available).toBe(false)
    expect(() => result.current.duck(true)).not.toThrow()
  })
})
