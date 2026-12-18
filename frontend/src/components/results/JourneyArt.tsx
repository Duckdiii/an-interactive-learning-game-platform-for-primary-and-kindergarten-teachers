// Hình trang trí của bản đồ hành trình, chép từ bộ chi tiết "Journey/*" trong Figma (trang "F8 Kết quả – Hành trình").
// Mỗi hình đặt theo góc trên trái (x, y) như trong Figma; màu minh họa cố định, không theo token.

interface At {
  x: number
  y: number
}

const at = ({ x, y }: At) => `translate(${x} ${y})`

export function RoundTree(props: At) {
  return (
    <g transform={at(props)}>
      <ellipse cx="30" cy="76" rx="17" ry="3.5" fill="#000" fillOpacity=".12" />
      <rect x="26" y="48" width="8" height="28" rx="3" fill="#8a5a2b" />
      <g className="journey-tree-sway">
        <circle cx="30" cy="32" r="24" fill="#4f9a3a" />
        <circle cx="21" cy="25" r="14" fill="#6bb54f" />
        <circle cx="39" cy="39" r="12" fill="#3f8530" />
        <circle cx="18" cy="21" r="4" fill="#8fcf6a" />
      </g>
    </g>
  )
}

export function Pine(props: At) {
  return (
    <g transform={at(props)}>
      <ellipse cx="22" cy="80" rx="14" ry="3" fill="#000" fillOpacity=".12" />
      <rect x="18" y="60" width="8" height="20" rx="2" fill="#7a4e26" />
      <g className="journey-tree-sway">
        <polygon points="22,22 42,62 2,62" fill="#2f7a44" />
        <polygon points="22,4 38,40 6,40" fill="#3b8f50" />
        <polygon points="22,4 30,22 22,20" fill="#5aae6a" />
      </g>
    </g>
  )
}

export function Bush(props: At) {
  return (
    <g transform={at(props)}>
      <ellipse cx="28" cy="29" rx="24" ry="3" fill="#000" fillOpacity=".1" />
      <circle cx="16" cy="18" r="11" fill="#4f9a3a" />
      <circle cx="30" cy="13" r="13" fill="#5ea845" />
      <circle cx="43" cy="19" r="10" fill="#4f9a3a" />
      <circle cx="24" cy="10" r="2.4" fill="#ed93b1" />
      <circle cx="37" cy="16" r="2.4" fill="#fff3b0" />
      <circle cx="14" cy="17" r="2.4" fill="#fff" />
    </g>
  )
}

export function Flowers(props: At) {
  return (
    <g transform={at(props)}>
      <circle cx="6" cy="9" r="4" fill="#ed93b1" />
      <circle cx="6" cy="9" r="1.6" fill="#fac775" />
      <circle cx="18" cy="5" r="4" fill="#fff" />
      <circle cx="18" cy="5" r="1.6" fill="#fac775" />
      <circle cx="30" cy="11" r="4" fill="#afa9ec" />
      <circle cx="30" cy="11" r="1.6" fill="#fff3b0" />
    </g>
  )
}

export function Rock(props: At) {
  return (
    <g transform={at(props)}>
      <path d="M3 18 Q2 8 12 5 Q20 1 27 6 Q33 10 31 18 Z" fill="#c9c2b2" />
      <path d="M10 9 Q15 5 21 7" stroke="#e8e3d6" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </g>
  )
}

export function Cloud({ x, y, variant = 'slow' }: At & { variant?: 'slow' | 'fast' }) {
  return (
    <g transform={at({ x, y })} fill="#fff">
      <g className={variant === 'fast' ? 'journey-cloud-fast' : 'journey-cloud-slow'}>
        <ellipse cx="48" cy="30" rx="44" ry="10" />
        <circle cx="34" cy="22" r="14" />
        <circle cx="56" cy="16" r="16" />
        <circle cx="72" cy="26" r="10" />
      </g>
    </g>
  )
}

export function Sun(props: At) {
  return (
    <g transform={at(props)}>
      <circle className="journey-sun-glow" cx="32" cy="32" r="30" fill="#fde7a8" />
      <circle cx="32" cy="32" r="20" fill="#f6c445" />
    </g>
  )
}

export function House(props: At) {
  return (
    <g transform={at(props)}>
      <ellipse cx="42" cy="77" rx="34" ry="3.5" fill="#000" fillOpacity=".12" />
      <rect x="14" y="34" width="56" height="42" rx="4" fill="#fbe3c0" stroke="#c98a4a" strokeWidth="2" />
      <polygon points="6,38 42,8 78,38" fill="#d85a30" />
      <polygon points="6,38 42,8 46,11 12,38" fill="#e97a4e" />
      <rect x="36" y="52" width="14" height="24" rx="6" fill="#8a5a2b" />
      <rect x="20" y="44" width="12" height="11" rx="2" fill="#b5d4f4" stroke="#c98a4a" strokeWidth="1.5" />
      <rect x="55" y="44" width="10" height="11" rx="2" fill="#b5d4f4" stroke="#c98a4a" strokeWidth="1.5" />
      <line x1="42" y1="8" x2="42" y2="-2" stroke="#7a4e26" strokeWidth="2" />
      <path className="journey-house-flag" d="M42 -2 L54 2 L42 6 Z" fill="#2f9e6e" />
    </g>
  )
}

export function Chest(props: At) {
  return (
    <g transform={at(props)}>
      <ellipse cx="44" cy="69" rx="36" ry="3.5" fill="#000" fillOpacity=".14" />
      <path d="M14 30 Q44 2 74 30 Z" fill="#c98436" stroke="#7d4a19" strokeWidth="2.5" />
      <circle cx="30" cy="26" r="6" fill="#f6c445" stroke="#c98a12" strokeWidth="1.5" />
      <circle cx="44" cy="22" r="6.5" fill="#f6c445" stroke="#c98a12" strokeWidth="1.5" />
      <circle cx="58" cy="26" r="6" fill="#f6c445" stroke="#c98a12" strokeWidth="1.5" />
      <rect x="12" y="30" width="64" height="38" rx="5" fill="#b8742a" stroke="#7d4a19" strokeWidth="2.5" />
      <rect x="12" y="38" width="64" height="6" fill="#7d4a19" />
      <rect x="38" y="36" width="12" height="14" rx="2" fill="#f6c445" stroke="#7d4a19" strokeWidth="2" />
      <path className="journey-chest-sparkle" d="M8 14 l3 -7 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 z" fill="#fff3b0" />
      <path className="journey-chest-sparkle-delay" d="M78 8 l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 z" fill="#fff3b0" />
    </g>
  )
}

export function Rabbit(props: At) {
  return (
    <g transform={at(props)}>
      <ellipse cx="20" cy="37" rx="14" ry="2.5" fill="#000" fillOpacity=".1" />
      <g className="journey-rabbit">
        <ellipse cx="22" cy="28" rx="12" ry="9" fill="#f7f4ee" />
        <circle cx="12" cy="20" r="7" fill="#f7f4ee" />
        <ellipse cx="9" cy="8" rx="2.6" ry="8" fill="#f7f4ee" />
        <ellipse cx="15" cy="8" rx="2.6" ry="8" fill="#f7f4ee" />
        <ellipse cx="9" cy="9" rx="1.2" ry="5" fill="#f4c0d1" />
        <ellipse cx="15" cy="9" rx="1.2" ry="5" fill="#f4c0d1" />
        <circle cx="10" cy="19" r="1.3" fill="#2c2c2a" />
        <circle cx="34" cy="27" r="3" fill="#fff" />
      </g>
    </g>
  )
}

/** Cầu gỗ bắc qua sông, đặt giữa tại (x, y). */
export function Bridge({ x, y }: At) {
  return (
    <g transform={`translate(${x - 28} ${y - 26})`}>
      <rect x="4" y="4" width="48" height="44" rx="3" fill="#c08a4c" />
      <path d="M4 15 H52 M4 26 H52 M4 37 H52" stroke="#8f5f2c" strokeWidth="2" />
      <rect x="0" y="0" width="5" height="52" rx="2" fill="#7d4a19" />
      <rect x="51" y="0" width="5" height="52" rx="2" fill="#7d4a19" />
    </g>
  )
}

/** Sông chảy ngang cả bản đồ, tâm dòng ở y (hình gốc vẽ với tâm 287). */
export function River({ y }: { y: number }) {
  return (
    <g transform={`translate(0 ${y - 287})`}>
      <path
        d="M0 270 Q120 258 240 274 Q380 292 520 274 Q620 262 700 278 L760 280 L760 306 Q690 304 610 292 Q500 312 380 304 Q240 296 120 306 Q60 310 0 302 Z"
        fill="var(--color-journey-river)"
      />
      <path
        className="journey-river-wave"
        d="M60 284 q14 -4 28 0 M300 290 q14 -4 28 0 M520 284 q14 -4 28 0"
        stroke="#fff"
        strokeOpacity=".7"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  )
}
