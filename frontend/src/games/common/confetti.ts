import confetti from 'canvas-confetti'

// Nơi duy nhất được import canvas-confetti (depcruise chặn): pháo giấy luôn tắt khi người dùng bật giảm chuyển động.
export const fireConfetti = (options: confetti.Options) => confetti({ ...options, disableForReducedMotion: true })

export const createConfetti = (canvas: HTMLCanvasElement) => {
  const burst = confetti.create(canvas, { resize: true, disableForReducedMotion: true })
  return Object.assign((options: confetti.Options) => burst({ ...options, disableForReducedMotion: true }), { reset: () => burst.reset() })
}
