import { useState } from 'react'
import { useCancellableOperation } from '../../../hooks/useCancellableOperation'
import { uploadSeedClozeMedia } from '../../../services/seedToFruitMedia'
import type { SeedClozeMedia } from '../../../utils/seedToFruit'
import Button from '../../Button'
import Dialog from '../../ui/Dialog'
import { usePendingEdits } from './PendingEditsContext'

type Props = { title?: string } & (
  { onApply: () => void; onImages?: never }
  | { onApply?: never; onImages: (media: SeedClozeMedia) => void; imagesOnly?: boolean; sourceMedia?: SeedClozeMedia }
)

export default function SeedToFruitTemplate(props: Props) {
  const [open, setOpen] = useState(false)
  const operation = useCancellableOperation()
  const { pending } = usePendingEdits()
  const imagesOnly = 'imagesOnly' in props && props.imagesOnly
  const title = props.title ?? 'Từ hạt đến quả'

  const close = () => { operation.cancel(); setOpen(false) }
  const apply = async () => {
    if (props.onImages) {
      const { sourceMedia } = props
      const images = await operation.run(({ signal }) => sourceMedia
        ? uploadSeedClozeMedia(signal, sourceMedia)
        : uploadSeedClozeMedia(signal), {
        describeError: () => 'Chưa tải được bộ tranh lên kho ảnh HTTPS. Bạn có thể thử lại.',
      })
      if (!images) return
      props.onImages(images)
    } else {
      props.onApply()
    }
    setOpen(false)
  }

  return (
    <>
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>Dùng mẫu {title}</Button>
      {open && (
        <Dialog title={title} onEscape={close}>
          <p className="text-sm text-ink-soft">{imagesOnly
            ? 'Dùng tranh cảnh và ba tranh lựa chọn của bộ mẫu thay cho các ảnh đang nhập.'
            : 'Thay nội dung của câu đang soạn bằng câu mẫu đã có lời đọc và tranh.'}</p>
          {operation.busy && <p role="status" className="mt-3 font-semibold">Đang tải tranh…</p>}
          {operation.state.status === 'error' && <p role="alert" className="mt-3 text-rose-800">{operation.state.message}</p>}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={close}>Hủy</Button>
            <Button type="button" disabled={pending || operation.busy} onClick={() => void apply()}>
              {imagesOnly ? 'Dùng bộ tranh' : 'Thay bằng câu mẫu'}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  )
}
