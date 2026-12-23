import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { checkMediaFile, formatFileSize } from '../../utils/mediaFile'

export const MAX_FEEDBACK_IMAGES = 3

interface Props {
  files: File[]
  onChange: (files: File[]) => void
}

export default function FeedbackImagePicker({ files, onChange }: Props) {
  const [error, setError] = useState('')
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files])
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews])

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? [])
    event.target.value = ''
    const checks = await Promise.all(picked.map((file) => checkMediaFile(file, 'image')))
    const valid = picked.filter((_, index) => checks[index].ok)
    const next = [...files, ...valid]
    setError(
      valid.length < picked.length
        ? 'Chỉ nhận ảnh PNG, JPG hoặc WebP dưới 5MB.'
        : next.length > MAX_FEEDBACK_IMAGES ? `Chỉ đính kèm được tối đa ${MAX_FEEDBACK_IMAGES} ảnh.` : '',
    )
    onChange(next.slice(0, MAX_FEEDBACK_IMAGES))
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-extrabold text-ink">
        Ảnh minh họa <span className="font-semibold text-ink-soft">(tùy chọn, tối đa {MAX_FEEDBACK_IMAGES} ảnh)</span>
      </p>
      <p className="text-xs font-semibold text-ink-soft">Ảnh chụp màn hình giúp tìm lỗi nhanh hơn. Vui lòng che tên và mặt học sinh trước khi gửi.</p>
      <ul className="flex flex-wrap items-start gap-3">
        {files.map((file, index) => (
          <li key={previews[index]} className="w-28 space-y-1">
            <img src={encodeURI(previews[index])} alt={`Ảnh đính kèm ${index + 1}: ${file.name}`} className="h-20 w-28 rounded-xl border-2 border-line object-cover" />
            <p className="text-xs font-semibold text-ink-soft">{formatFileSize(file.size)}</p>
            <button
              type="button"
              aria-label={`Bỏ ảnh ${index + 1}`}
              onClick={() => { setError(''); onChange(files.filter((_, at) => at !== index)) }}
              className="min-h-9 text-xs font-extrabold text-ink-soft underline underline-offset-4 hover:text-ink"
            >
              Bỏ ảnh
            </button>
          </li>
        ))}
        {files.length < MAX_FEEDBACK_IMAGES ? (
          <li>
            <label className="grid h-20 w-28 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-line bg-paper/70 text-sm font-extrabold text-brand-strong transition hover:border-brand/50 hover:bg-brand-soft/40 focus-within:outline-2 focus-within:outline-brand-strong">
              + Thêm ảnh
              <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="sr-only" onChange={(event) => void pick(event)} />
            </label>
          </li>
        ) : null}
      </ul>
      {error ? <p role="alert" className="text-sm font-bold text-rose-700">{error}</p> : null}
    </div>
  )
}
