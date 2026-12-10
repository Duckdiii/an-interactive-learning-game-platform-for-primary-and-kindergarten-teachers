import type { ReactNode } from 'react'
import { woodStyle } from './textures'

// Các đoạn ván chạm nhau khi thẻ nằm cùng hàng và đi theo thẻ khi lưới xuống hàng.
export default function Shelf({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      {children}
      <div aria-hidden="true" className="relative -mx-2 shadow-[0_6px_7px_-3px_rgba(51,31,10,0.35)]">
        <div className="h-3 rounded-t-sm" style={woodStyle} />
        <div className="absolute inset-x-3 top-0 h-2 bg-[radial-gradient(ellipse_at_top,rgba(51,31,10,0.65),transparent_72%)]" />
        <div className="h-1 rounded-b-sm bg-wood-dark" />
      </div>
    </div>
  )
}
