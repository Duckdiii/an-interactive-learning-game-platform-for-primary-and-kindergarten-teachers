import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

// Chiều cao màn học sinh mà sân chơi được thiết kế cho.
const DESIGN_HEIGHT = 800
// Khung thấp hơn mức này (điện thoại cầm ngang) thì thu nhỏ sẽ làm nút quá bé: giữ cỡ thật.
const MIN_SCALED_HEIGHT = 400

/** Khung chơi thử thấp hơn màn học sinh: dựng sân chơi ở cỡ thật rồi thu nhỏ cho vừa, thay vì cắt đáy và bắt cuộn bên trong. */
export default function DeviceFrame({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const node = box.current
    if (!node) return
    const fit = () => setScale(node.clientHeight >= MIN_SCALED_HEIGHT ? Math.min(1, node.clientHeight / DESIGN_HEIGHT) : 1)
    const observer = new ResizeObserver(fit)
    observer.observe(node)
    fit()
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={box} className="h-full w-full overflow-hidden">
      <div style={{ width: `${100 / scale}%`, height: `${100 / scale}%`, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        {children}
      </div>
    </div>
  )
}
