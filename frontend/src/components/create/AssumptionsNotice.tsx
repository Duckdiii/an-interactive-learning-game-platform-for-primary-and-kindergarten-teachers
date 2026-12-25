import { useAddressed } from '../../hooks/useAddressed'
import { viText } from '../../constants/viText'

const sectionText = viText.chat.card

/** Thông báo nhỏ cạnh nút "Sửa mô tả": những điều AI tự đoán thêm để cô xem lại. Bấm để mở, không chiếm chỗ của thẻ. */
export default function AssumptionsNotice({ assumptions }: { assumptions: string[] }) {
  const text = useAddressed(sectionText)
  if (assumptions.length === 0) return null

  return (
    <details className="group relative">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border-2 border-eng-mark/30 bg-eng-soft/70 px-4 text-sm font-extrabold text-eng-ink transition hover:bg-eng-soft [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="size-2.5 rounded-full bg-eng-mark" />
        {text.guessNote}
        <span className="rounded-full bg-surface px-2 py-0.5 text-xs">{assumptions.length}</span>
      </summary>
      <div role="status" className="absolute right-0 top-full z-20 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-eng-mark/25 bg-surface p-3.5 text-eng-ink shadow-lg">
        <p className="text-sm font-bold text-ink">{text.assumptions}</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm font-semibold text-ink">
          {assumptions.map((item, index) => (
            <li key={`${index}-${item}`}>{item}</li>
          ))}
        </ul>
      </div>
    </details>
  )
}
