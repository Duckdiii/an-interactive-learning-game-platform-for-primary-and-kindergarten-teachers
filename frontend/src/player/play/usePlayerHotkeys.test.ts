import { renderHook } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { expect, it, vi } from 'vitest'
import { usePlayerHotkeys } from './usePlayerHotkeys'

it('nhận Esc ngay khi mở câu và Enter ngay khi phản hồi chấm xuất hiện', () => {
  const pause = vi.fn()
  const advance = vi.fn(() => true)
  const { rerender } = renderHook((answered: boolean) => {
    usePlayerHotkeys({
      onEnter: () => answered && advance(),
      onTogglePause: pause,
      onReplay: vi.fn(),
    })
    // Gửi đúng một phím sau khi DOM cập nhật, trước khi các effect thụ động chạy.
    useLayoutEffect(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: answered ? 'Enter' : 'Escape' }))
    }, [answered])
  }, { initialProps: false })

  rerender(true)
  expect(pause).toHaveBeenCalledTimes(1)
  expect(advance).toHaveBeenCalledTimes(1)
})
