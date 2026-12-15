import { describe, expect, it, vi } from 'vitest'
import { createConfetti, fireConfetti } from './confetti'

const mock = vi.hoisted(() => {
  const burst = Object.assign(vi.fn(), { reset: vi.fn() })
  return { burst, fire: Object.assign(vi.fn(), { create: vi.fn(() => burst) }) }
})
vi.mock('canvas-confetti', () => ({ default: mock.fire }))

describe('confetti', () => {
  it('luôn tắt khi người dùng bật giảm chuyển động, kể cả khi nơi gọi truyền false', () => {
    const off = { disableForReducedMotion: false }
    fireConfetti(off)
    createConfetti(document.createElement('canvas'))(off)
    for (const call of [mock.fire, mock.burst]) {
      expect(call).toHaveBeenCalledWith({ disableForReducedMotion: true })
    }
  })
})
