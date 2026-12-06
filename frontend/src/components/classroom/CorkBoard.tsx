import type { ReactNode } from 'react'
import { corkStyle, woodStyle } from './textures'

// Bảng ghim khung gỗ mỏng; giấy nhớ (StickyNote) ghim lên trong `children`.
export default function CorkBoard({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  return (
    <section aria-labelledby={labelledBy} className="min-w-0 rounded-card p-2 shadow-card" style={woodStyle}>
      <div className="rounded-2xl p-5 text-ink" style={corkStyle}>
        {children}
      </div>
    </section>
  )
}
