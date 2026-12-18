import type { ReactNode } from 'react'

export type NoteTone = 'yellow' | 'pink' | 'mint' | 'lilac'

// Mỗi trang tự gán ý nghĩa cho màu (trang chủ: vàng = đang chơi; trang tạo game: vàng = AI hiểu); nhãn chữ luôn hiện để
// không chỉ dựa vào màu. Chuỗi class viết đủ để Tailwind quét được. Nghiêng tối đa 2°, tắt khi người dùng chọn giảm chuyển động.
const TONE: Record<NoteTone, { note: string; tilt: string; pin: string }> = {
  yellow: { note: 'bg-note-yellow text-note-yellow-ink', tilt: '-rotate-[1.5deg]', pin: 'text-pin-red' },
  pink: { note: 'bg-note-pink text-note-pink-ink', tilt: 'rotate-[1.5deg]', pin: 'text-pin-blue' },
  mint: { note: 'bg-note-mint text-note-mint-ink', tilt: '-rotate-1', pin: 'text-pin-green' },
  lilac: { note: 'bg-note-lilac text-note-lilac-ink', tilt: 'rotate-1', pin: 'text-pin-amber' },
}

function Pin({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`absolute -top-3 left-1/2 h-6 w-6 -translate-x-1/2 xl:-top-2.5 xl:h-5 xl:w-5 ${className}`}>
      <ellipse cx="14" cy="19" rx="7" ry="3" fill="#331F0A" fillOpacity="0.25" />
      <circle cx="12" cy="10" r="8" fill="currentColor" />
      <ellipse cx="10.5" cy="7" rx="2.5" ry="2" fill="white" fillOpacity="0.55" />
    </svg>
  )
}

export default function StickyNote({
  tone,
  label,
  title,
  tilt = true,
  children,
}: {
  tone: NoteTone
  label: string
  title?: string
  /** Tắt nghiêng cho giấy có ô nhập, để chữ đang gõ không bị xéo. */
  tilt?: boolean
  children?: ReactNode
}) {
  const style = TONE[tone]

  return (
    <li
      data-tone={tone}
      className={`classroom-sticky-note relative flex flex-col gap-2 rounded-md p-4 pt-5 shadow-[0_6px_14px_rgba(51,31,10,0.25)] motion-reduce:rotate-0 xl:gap-1 ${style.note} ${tilt ? style.tilt : ''}`}
    >
      <Pin className={style.pin} />
      <p className="text-xs font-extrabold uppercase tracking-wide xl:text-[11px]">{label}</p>
      {title ? <p className="classroom-sticky-title font-display text-lg font-extrabold leading-snug xl:leading-tight">{title}</p> : null}
      {children}
    </li>
  )
}
