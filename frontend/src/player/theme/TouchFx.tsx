import { useEffect, useRef } from 'react'

const BUBBLES = 6

/** Chạm vào thẻ hay khung vẽ trong vùng chơi: thẻ nảy, bong bóng nổ tại đầu ngón tay. Một chỗ cho mọi trò, renderer không phải biết. */
export default function TouchFx({ answered = false }: { answered?: boolean }) {
  const anchor = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const board = anchor.current?.parentElement
    if (!board || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const live = new Set<HTMLElement>()
    const timers = new Set<number>()

    const react = (event: PointerEvent) => {
      const target = (event.target as Element).closest<HTMLElement>('button, [role="button"], canvas')
      if (!target || target.matches(':disabled, [aria-disabled="true"]')) return
      // Khung vẽ không tự báo đã khóa.
      if (target.tagName === 'CANVAS' && anchor.current?.dataset.answered === 'true') return
      if (target.tagName !== 'CANVAS') {
        target.classList.remove('touch-bounce')
        void target.offsetWidth // chạm liên tiếp thì nảy lại từ đầu
        target.classList.add('touch-bounce')
      }
      // Gắn vào body để khung cắt tràn (overflow hidden) không xén mất bong bóng.
      const burst = document.createElement('span')
      burst.className = 'touch-burst'
      burst.setAttribute('aria-hidden', 'true')
      // Xem thử của cô đặt màu trên khung con, bong bóng nằm ở body nên phải mang màu theo.
      for (const name of ['--play-primary', '--play-surface']) burst.style.setProperty(name, getComputedStyle(board).getPropertyValue(name))
      burst.style.left = `${event.clientX}px`
      burst.style.top = `${event.clientY}px`
      for (let index = 0; index < BUBBLES; index++) {
        const bubble = document.createElement('i')
        bubble.style.setProperty('--angle', `${(360 / BUBBLES) * index}deg`)
        burst.append(bubble)
      }
      document.body.append(burst)
      live.add(burst)
      const timer = window.setTimeout(() => {
        burst.remove()
        live.delete(burst)
        timers.delete(timer)
      }, 500)
      timers.add(timer)
    }

    board.addEventListener('pointerdown', react, true)
    return () => {
      board.removeEventListener('pointerdown', react, true)
      timers.forEach((timer) => window.clearTimeout(timer))
      live.forEach((burst) => burst.remove())
    }
  }, [])

  return <span ref={anchor} hidden data-answered={answered} />
}
