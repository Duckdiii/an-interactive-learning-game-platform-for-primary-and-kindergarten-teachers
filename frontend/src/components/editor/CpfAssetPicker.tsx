import { useRef, useState } from 'react'
import { assetUrl } from '../../games/cpf/cpfAssets'
import { CPF_ASSET_NAMES } from './cpfAssetNames'

const nameOf = (id: string | undefined, empty: string) => (id ? (CPF_ASSET_NAMES[id] ?? id) : empty)

function Thumb({ id }: { id: string | undefined }) {
  const url = assetUrl(id)
  return url ? <img src={url} alt="" loading="lazy" className="h-10 w-10 object-contain" /> : null
}

/** Chọn hình bằng ảnh nhỏ. `empty` có chữ thì cho bỏ chọn (mascot, hình riêng của đáp án). */
export default function CpfAssetPicker({ label, value, ids, empty, onChange }: {
  label: string
  value: string | undefined
  ids: readonly string[]
  empty?: string
  onChange: (id: string | undefined) => void
}) {
  const details = useRef<HTMLDetailsElement>(null)
  const [open, setOpen] = useState(false)
  const options = empty ? [undefined, ...ids] : ids
  return (
    <details ref={details} onToggle={(event) => setOpen(event.currentTarget.open)} className="rounded-2xl border-2 border-ink/10 px-3 py-1">
      <summary className="flex min-h-12 cursor-pointer items-center gap-3 text-base font-bold">
        <Thumb id={value} />
        <span>{label}: <span className="font-semibold text-ink-soft">{nameOf(value, empty ?? '')}</span></span>
      </summary>
      <div role="group" aria-label={label} className="flex max-h-64 flex-wrap gap-2 overflow-y-auto py-2">
        {/* Chỉ dựng hàng trăm nút hình khi ô đang mở, kẻo mỗi phím gõ trong form đều vẽ lại hết. */}
        {open && options.map((id) => (
          <button key={id ?? ''} type="button" aria-pressed={id === value} aria-label={nameOf(id, empty ?? '')} title={nameOf(id, empty ?? '')}
            className="grid min-h-14 min-w-14 place-items-center rounded-xl border-2 border-ink/10 p-1 text-sm font-bold aria-pressed:border-brand aria-pressed:bg-brand-soft"
            onClick={() => {
              onChange(id)
              details.current?.removeAttribute('open')
              details.current?.querySelector('summary')?.focus()
            }}>
            {id ? <Thumb id={id} /> : empty}
          </button>
        ))}
      </div>
    </details>
  )
}
