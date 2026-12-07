import type { ReactNode } from 'react'
import { chalkStyle, woodStyle } from './textures'

// Bảng phấn khung gỗ, có máng phấn ở đáy. Chữ bên trong dùng màu phấn (text-chalk).
export default function ChalkBoard({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  return (
    <section aria-labelledby={labelledBy} className="rounded-card-lg p-3 shadow-card" style={woodStyle}>
      <div className="rounded-2xl p-6 text-chalk sm:p-8" style={chalkStyle}>
        {children}
      </div>
      <div aria-hidden="true" className="mx-10 mt-2 h-2 rounded-full bg-wood-dark" />
    </section>
  )
}
