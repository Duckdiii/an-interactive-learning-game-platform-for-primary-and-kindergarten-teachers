import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAnimationTime } from './useAnimationTime'

const mockMatchMedia = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce'), media: query }))

describe('useAnimationTime', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('chạy theo thời gian khi được bật', async () => {
    mockMatchMedia(false)
    vi.useFakeTimers()
    const { result } = renderHook(() => useAnimationTime(true))
    await act(async () => {
      vi.advanceTimersByTime(500)
    })
    expect(result.current).toBeGreaterThan(0)
  })

  it('dừng khi keepRunning trả false và chạy tiếp liền mạch khi đổi wake', async () => {
    mockMatchMedia(false)
    vi.useFakeTimers()
    let until = 0.3
    const { result, rerender } = renderHook(({ wake }) => useAnimationTime(true, (t) => t < until, wake), { initialProps: { wake: 0 } })
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    const stopped = result.current
    expect(stopped).toBeGreaterThanOrEqual(0.3)
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(result.current).toBe(stopped)
    until = stopped + 0.3
    rerender({ wake: 1 })
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(result.current).toBeGreaterThan(stopped)
    expect(result.current).toBeLessThan(stopped + 0.6)
  })

  it('đứng ở 0 khi máy bật "giảm chuyển động" hoặc khi tắt', async () => {
    mockMatchMedia(true)
    vi.useFakeTimers()
    const reduced = renderHook(() => useAnimationTime(true))
    mockMatchMedia(false)
    const disabled = renderHook(() => useAnimationTime(false))
    await act(async () => {
      vi.advanceTimersByTime(500)
    })
    expect(reduced.result.current).toBe(0)
    expect(disabled.result.current).toBe(0)
  })

  it('dừng và chạy lại đồng hồ khi đổi tùy chọn giữa lượt chơi', async () => {
    vi.useFakeTimers()
    let onChange: ((event: { matches: boolean }) => void) | undefined
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: (_event: string, handler: typeof onChange) => { onChange = handler },
      removeEventListener: vi.fn(),
    }))
    const { result } = renderHook(() => useAnimationTime())
    await act(async () => { vi.advanceTimersByTime(100) })
    expect(result.current).toBeGreaterThan(0)
    act(() => onChange?.({ matches: true }))
    expect(result.current).toBe(0)
    act(() => onChange?.({ matches: false }))
    await act(async () => { vi.advanceTimersByTime(100) })
    expect(result.current).toBeGreaterThan(0)
  })
})
