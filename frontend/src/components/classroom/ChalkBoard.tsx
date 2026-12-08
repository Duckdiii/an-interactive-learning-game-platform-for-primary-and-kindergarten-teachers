import type { ReactNode } from 'react'
import { chalkStyle, classroomArt, frameStyle } from './textures'

// Bảng phấn khung gỗ, có khay phấn ở đáy. Chữ bên trong dùng màu phấn (text-chalk).
export default function ChalkBoard({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  return (
    <section aria-labelledby={labelledBy}>
      <div className="rounded-[1.25rem] p-5 text-chalk shadow-card sm:p-7" style={{ ...chalkStyle, ...frameStyle }}>
        {children}
      </div>
      <img src={classroomArt('chalk-tray')} alt="" className="-mt-1 w-full" />
    </section>
  )
}
