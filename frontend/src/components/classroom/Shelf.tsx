import type { ReactNode } from 'react'
import { woodStyle } from './textures'

// Kệ gỗ: nội dung (bản nháp) đứng trên tấm ván, có gờ và bóng đổ bên dưới.
export default function Shelf({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  return (
    <section aria-labelledby={labelledBy}>
      {children}
      <div aria-hidden="true" className="mt-1 drop-shadow-[0_6px_6px_rgba(51,31,10,0.25)]">
        <div className="h-3.5 rounded-t-sm" style={woodStyle} />
        <div className="h-1.5 rounded-b-sm bg-wood-dark" />
      </div>
    </section>
  )
}
