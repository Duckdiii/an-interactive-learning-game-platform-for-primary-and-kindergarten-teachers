import { fireEvent, render, renderHook, screen, act } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), url: vi.fn(() => '/x.ogg') }))
vi.mock('./backgroundMusic', () => ({ createBackgroundMusic: () => ({ start: mocks.start, stop: mocks.stop }), musicUrlForTheme: mocks.url }))

import MusicToggle from './MusicToggle'
import { useBackgroundMusic } from './useBackgroundMusic'

beforeEach(() => vi.clearAllMocks())

describe('MusicToggle', () => {
  it('hiện trạng thái bằng aria-pressed với một nhãn cố định và gọi onToggle khi bấm', () => {
    const onToggle = vi.fn()
    const { rerender } = render(<MusicToggle on={false} onToggle={onToggle} />)

    expect(screen.getByRole('button', { name: /Nhạc nền/ })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button'))
    expect(onToggle).toHaveBeenCalledTimes(1)
    rerender(<MusicToggle on onToggle={onToggle} />)
    expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('useBackgroundMusic', () => {
  it('mặc định bật, bấm thì dừng, bấm lại thì phát, đóng màn cũng dừng', () => {
    const { result, unmount } = renderHook(() => useBackgroundMusic())

    expect(result.current.on).toBe(true)
    expect(mocks.start).toHaveBeenCalledTimes(1)
    act(() => result.current.toggle())
    expect(result.current.on).toBe(false)
    act(() => result.current.toggle())
    expect(mocks.start).toHaveBeenCalledTimes(2)
    act(() => result.current.toggle())
    mocks.stop.mockClear()
    unmount()
    expect(mocks.stop).toHaveBeenCalled()
  })
})

describe('nhạc giáo viên chọn', () => {
  it('"Không nhạc" thì không phát, chọn bản khác thì vẫn phát', () => {
    const silent = renderHook(() => useBackgroundMusic(true, 'farm', 'none'))

    expect(silent.result.current.available).toBe(false)
    expect(mocks.start).not.toHaveBeenCalled()

    const chosen = renderHook(() => useBackgroundMusic(true, 'farm', 'music.happy'))
    expect(chosen.result.current.available).toBe(true)
    expect(mocks.start).toHaveBeenCalledTimes(1)
    expect(mocks.url).toHaveBeenCalledWith('farm', 'music.happy')
  })
})
