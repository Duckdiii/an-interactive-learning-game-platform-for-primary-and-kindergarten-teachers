import { fireEvent, render, renderHook, screen, act } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn() }))
vi.mock('./backgroundMusic', () => ({ createBackgroundMusic: () => ({ start: mocks.start, stop: mocks.stop }), musicUrlForTheme: () => '/x.ogg' }))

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
