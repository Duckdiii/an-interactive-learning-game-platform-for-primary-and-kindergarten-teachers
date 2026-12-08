import { useEffect, useState } from 'react'
import { classroomArt } from './textures'

function WallClock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const wide = window.matchMedia?.('(min-width: 1700px)')
    if (!wide) return

    let nextTick: number | undefined
    const isVisible = () => wide.matches && !document.hidden
    const scheduleTick = () => window.setTimeout(syncTime, 1000 - Date.now() % 1000)
    const syncTime = () => {
      window.clearTimeout(nextTick)
      if (!isVisible()) return
      setNow(new Date())
      nextTick = scheduleTick()
    }

    if (isVisible()) nextTick = scheduleTick()
    wide.addEventListener('change', syncTime)
    document.addEventListener('visibilitychange', syncTime)
    return () => {
      window.clearTimeout(nextTick)
      wide.removeEventListener('change', syncTime)
      document.removeEventListener('visibilitychange', syncTime)
    }
  }, [])

  const minute = now.getMinutes()
  const hour = now.getHours() % 12 + minute / 60

  return (
    <svg viewBox="0 0 128 128" className="classroom-clock shadow-object block w-full">
      <use href={`${classroomArt('clock')}#clock-face`} />
      <path d="M64 64V37" stroke="#2B2118" strokeWidth="6" strokeLinecap="round" transform={`rotate(${hour * 30} 64 64)`} />
      <path d="M64 64V31" stroke="#2B2118" strokeWidth="5" strokeLinecap="round" transform={`rotate(${minute * 6} 64 64)`} />
      <path className="motion-reduce:hidden" d="M64 73V25" stroke="#C65444" strokeWidth="2.5" strokeLinecap="round" transform={`rotate(${now.getSeconds() * 6} 64 64)`} />
      <circle cx="64" cy="64" r="4" fill="#E4604E" />
    </svg>
  )
}

// Đồ trang trí phòng học: chỉ để nhìn (aria-hidden, không nhận chuột). Muốn đổi chủ đề thì thay hình ở đây.
// Đồng hồ, cửa sổ, chậu cây cần một dải tường trống nên chỉ hiện trên màn thật rộng.
export function WallDecor({ paused }: { paused: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 hidden w-24 flex-col items-center min-[1700px]:flex">
      <span className="mr-2 block aspect-square w-14 self-end">{paused ? null : <WallClock />}</span>
      <img src={classroomArt('window')} alt="" className="shadow-object mt-6 w-24" />
      <span className="shadow-ground mt-auto mr-3 block w-16">
        <svg viewBox="0 0 160 216" className="shadow-object block w-full">
          <g className="classroom-plant-leaves">
            <use href={`${classroomArt('plant')}#plant-leaves`} />
          </g>
          <use href={`${classroomArt('plant')}#plant-pot`} />
        </svg>
      </span>
    </div>
  )
}

// Chân tường và sàn gỗ, đặt theo đáy bục giảng nên bục luôn "đứng" trên sàn.
export function RoomFloor() {
  return <div aria-hidden="true" className="classroom-floor pointer-events-none hidden xl:block" />
}
