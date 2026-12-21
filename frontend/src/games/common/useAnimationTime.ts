import { useEffect, useRef, useState } from 'react'

/** Người dùng bật "giảm chuyển động" của hệ điều hành thì không chạy hoạt ảnh (vẫn hiện trạng thái đúng/sai tĩnh). */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function useReducedMotionPreference(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = (event?: MediaQueryListEvent) => setReduced(event?.matches ?? query.matches)
    query.addEventListener?.('change', update)
    return () => query.removeEventListener?.('change', update)
  }, [])
  return reduced
}

/**
 * Đồng hồ hoạt ảnh (giây kể từ khi gắn), cập nhật mỗi khung hình. Giảm chuyển động hoặc `enabled = false` thì đứng ở 0.
 * `keepRunning(time)` trả false thì đồng hồ dừng (giữ nguyên giá trị, màn hình thôi vẽ lại); đổi `wake` để chạy tiếp
 * liền mạch từ giá trị đã dừng. Không truyền `keepRunning` thì chạy mãi.
 */
export function useAnimationTime(enabled = true, keepRunning?: (time: number) => boolean, wake = 0): number {
  const reduced = useReducedMotionPreference()
  const [time, setTime] = useState(0)
  const lastTime = useRef(0)
  const keepRunningRef = useRef(keepRunning)
  useEffect(() => {
    keepRunningRef.current = keepRunning
  }, [keepRunning])
  useEffect(() => {
    if (!enabled || reduced || typeof requestAnimationFrame !== 'function') return
    const start = performance.now() - lastTime.current * 1000
    let last = 0
    let frame = requestAnimationFrame(function tick(now) {
      // Khoảng 30 khung/giây là đủ cho nhấp nhô nhẹ, giảm một nửa số lần vẽ lại trên máy yếu của lớp học.
      if (now - last >= 33) {
        last = now
        lastTime.current = (now - start) / 1000
        setTime(lastTime.current)
        if (keepRunningRef.current && !keepRunningRef.current(lastTime.current)) return
      }
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [enabled, reduced, wake])
  return enabled && !reduced ? time : 0
}
