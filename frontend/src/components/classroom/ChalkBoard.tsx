import type { ReactNode } from 'react'
import { chalkStyle, classroomArt, frameStyle } from './textures'

// Bảng phấn khung gỗ, có khay phấn ở đáy. Chữ bên trong dùng màu phấn (text-chalk).
export default function ChalkBoard({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  return (
    <section aria-labelledby={labelledBy} className="classroom-board">
      <div className="classroom-board-surface rounded-[1.25rem] shadow-wall p-5 text-chalk sm:p-6" style={{ ...chalkStyle, ...frameStyle }}>
        {children}
      </div>
      <div aria-hidden="true" className="classroom-chalk-tray relative -mt-1">
        <img src={classroomArt('chalk-tray')} alt="" className="block max-h-5 w-full object-fill" />
        <span className="classroom-chalk pointer-events-none absolute left-[7.5%] top-[10%] h-[30%] w-[5.333%] rounded-full bg-white" />
      </div>
    </section>
  )
}
