import { useState } from 'react'

interface Props {
  src?: string | null
  label: string
  className?: string
}

/** A missing asset leaves its prompt visible, including text-only options. */
export default function CompactOptionImage({ src, label, className = '' }: Props) {
  const [failedSource, setFailedSource] = useState<string | null>(null)
  return src && failedSource !== src
    ? <img src={src} alt={label} className={className} draggable={false} onError={() => setFailedSource(src)} />
    : <span className="line-clamp-3 text-sm leading-tight font-extrabold [overflow-wrap:anywhere]">{label}</span>
}
