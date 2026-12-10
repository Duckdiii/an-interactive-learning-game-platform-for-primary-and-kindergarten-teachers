import { useState, type ReactNode, type SyntheticEvent } from 'react'
import { classroomArt } from './textures'

// Cây chỉ bảng: đứng trong ống ở góc dưới, rê chuột hoặc Tab tới link/nút nào thì đầu que chạm vào đó.
// Chỉ trang trí (aria-hidden, không nhận chuột) và chỉ có trên màn hình rộng.
export default function PointerArea({ children }: { children: ReactNode }) {
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null)

  const point = (area: Element, target: Element | null | undefined) => {
    if (!target || !area.contains(target)) return setTip(null)
    const host = area.getBoundingClientRect()
    const box = target.getBoundingClientRect()
    setTip({ x: box.left - host.left + 10, y: box.top - host.top + box.height * 0.7 })
  }
  // Chuột không ở trên link/nút nào thì que quay lại mục đang được focus bằng bàn phím (nếu có).
  const focused = () => document.activeElement?.closest('a, button')
  const aim = (event: SyntheticEvent<HTMLDivElement>) =>
    point(event.currentTarget, (event.target as Element).closest('a, button') ?? focused())

  return (
    <div className="relative min-w-0 xl:pl-14" onMouseOver={aim} onFocus={aim} onMouseLeave={(event) => point(event.currentTarget, focused())} onBlur={() => setTip(null)}>
      {children}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-y-clip xl:block">
        <img
          src={classroomArt('pointer')}
          alt=""
          data-testid="pointer"
          data-aiming={tip !== null}
          className="absolute z-10 h-72 w-auto origin-top transition-all duration-300 ease-out motion-reduce:transition-none"
          style={
            tip
              ? { left: `calc(${tip.x}px - 0.9rem)`, top: tip.y, rotate: '35deg' }
              : { left: '0.6rem', top: 'calc(100% - 19rem)', rotate: '0deg' }
          }
        />
        <img src={classroomArt('pointer-cup')} alt="" className="absolute bottom-0 left-0 z-20 w-12" />
      </div>
    </div>
  )
}
