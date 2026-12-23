import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { classroomArt } from './textures'

type AimMode = 'idle' | 'cursor' | 'focus'

// Cây chỉ bảng: đứng trong ống ở góc dưới, di chuột ở bất kỳ đâu trong màn hình Dashboard
// hoặc Tab tới link/nút nào thì đầu que lia theo; rời khỏi Dashboard thì quay về ống.
// Chỉ trang trí (aria-hidden, không nhận chuột) và chỉ có trên màn hình rộng.
export default function PointerArea({
  scopeRef,
  enabled = true,
  children,
}: {
  scopeRef?: RefObject<HTMLElement | null>
  /** Cho phép giáo viên tắt cây chỉ bảng lia theo chuột trong Cài đặt. */
  enabled?: boolean
  children: ReactNode
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const pointerRef = useRef<HTMLImageElement>(null)
  const [mode, setMode] = useState<AimMode>('idle')

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    if (!enabled) {
      const pointer = pointerRef.current
      if (pointer) {
        pointer.style.left = ''
        pointer.style.top = ''
        pointer.style.rotate = ''
      }
      return
    }
    const fallbackScope = scopeRef?.current ?? host
    // Trong AppLayout, <main> bọc toàn bộ nền phòng học Dashboard nên lắng nghe trên <main>
    // giúp cây gậy lia theo cả vùng tường/sàn xung quanh lẫn cột phải; khi render độc lập trong test thì dùng scopeRef.
    const scope = fallbackScope.closest('main') ?? fallbackScope

    let mouseInside = false
    let rafId = 0
    let pendingPoint: { x: number; y: number } | null = null

    const applyTip = (x: number, y: number) => {
      const pointer = pointerRef.current
      if (!pointer) return
      const hostWidth = host.getBoundingClientRect().width || 1
      const angle = Math.max(15, Math.min(42, 18 + (x / hostWidth) * 24))
      pointer.style.left = `${x}px`
      pointer.style.top = `${y}px`
      pointer.style.rotate = `${angle.toFixed(1)}deg`
    }

    const cancelFrame = () => {
      if (!rafId) return
      window.cancelAnimationFrame(rafId)
      rafId = 0
      pendingPoint = null
    }

    const resetToCup = () => {
      cancelFrame()
      const pointer = pointerRef.current
      if (pointer) {
        pointer.style.left = ''
        pointer.style.top = ''
        pointer.style.rotate = ''
      }
      setMode('idle')
    }

    const aimAtElement = (target: Element | null | undefined) => {
      if (!target || !scope.contains(target)) {
        resetToCup()
        return
      }
      cancelFrame()
      const hostRect = host.getBoundingClientRect()
      const box = target.getBoundingClientRect()
      applyTip(box.left - hostRect.left + 10, box.top - hostRect.top + box.height * 0.7)
      setMode('focus')
    }

    const focusedControl = () => {
      const active = document.activeElement?.closest('a, button')
      return active && scope.contains(active) ? active : null
    }

    const flushCursor = () => {
      rafId = 0
      if (!pendingPoint) return
      applyTip(pendingPoint.x, pendingPoint.y)
      pendingPoint = null
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      if ((event.target as Element | null)?.closest('[role="dialog"]')) {
        mouseInside = false
        resetToCup()
        return
      }
      mouseInside = true
      const hostRect = host.getBoundingClientRect()
      pendingPoint = {
        x: event.clientX - hostRect.left,
        y: event.clientY - hostRect.top,
      }
      if (!rafId) {
        rafId = window.requestAnimationFrame(flushCursor)
      }
      setMode('cursor')
    }

    const onMouseLeave = () => {
      mouseInside = false
      cancelFrame()
      const focused = focusedControl()
      if (focused) {
        aimAtElement(focused)
      } else {
        resetToCup()
      }
    }

    const onFocusIn = (event: FocusEvent) => {
      const target = (event.target as Element | null)?.closest('a, button')
      if (target && scope.contains(target)) {
        aimAtElement(target)
      }
    }

    const onFocusOut = (event: FocusEvent) => {
      if (mouseInside) return
      const next = event.relatedTarget as Element | null
      if (!next || !scope.contains(next)) {
        resetToCup()
      }
    }

    scope.addEventListener('pointermove', onPointerMove)
    scope.addEventListener('mouseleave', onMouseLeave)
    scope.addEventListener('focusin', onFocusIn)
    scope.addEventListener('focusout', onFocusOut)

    return () => {
      cancelFrame()
      scope.removeEventListener('pointermove', onPointerMove)
      scope.removeEventListener('mouseleave', onMouseLeave)
      scope.removeEventListener('focusin', onFocusIn)
      scope.removeEventListener('focusout', onFocusOut)
    }
  }, [scopeRef, enabled])

  const aiming = enabled && mode !== 'idle'

  return (
    <div ref={hostRef} className="relative min-w-0 xl:pl-11 2xl:pl-14">
      {children}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden xl:block">
        <img
          ref={pointerRef}
          src={classroomArt('pointer')}
          alt=""
          data-testid="pointer"
          data-aiming={aiming}
          className={[
            'absolute left-[1.25rem] top-[calc(100%-15rem)] h-56 w-auto -translate-x-1/2 origin-top rotate-0 transition-[left,top,rotate] ease-out motion-reduce:transition-none',
            aiming ? 'z-30' : 'z-10',
            mode === 'cursor' ? 'duration-100' : 'duration-300',
          ].join(' ')}
        />
        <img src={classroomArt('pointer-cup')} alt="" className="absolute bottom-0 left-0 z-20 w-10" />
      </div>
    </div>
  )
}
