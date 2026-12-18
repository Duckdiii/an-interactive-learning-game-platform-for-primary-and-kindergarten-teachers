import type { ReactNode } from 'react'
import { corkStyle, frameStyle } from './textures'

// Bảng ghim khung gỗ; giấy nhớ (StickyNote) ghim lên trong `children`.
export default function CorkBoard({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  return (
    <section aria-labelledby={labelledBy} className="classroom-cork-surface min-w-0 rounded-[1.25rem] p-4 text-ink shadow-card" style={{ ...corkStyle, ...frameStyle }}>
      {children}
    </section>
  )
}
