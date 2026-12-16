import { useState } from 'react'
import { viText } from '../../constants/viText'
import CpfRenderer from '../../games/cpf/CpfRenderer'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import type { CpfGame } from '../../types/cpf-game.types'
import Button from '../Button'
import Dialog from '../ui/Dialog'

// Xem thử đúng câu đang sửa, như Preview của 10 loại game.
const onlyRound = (game: CpfGame, index: number): CpfGame => ({
  ...game,
  content: { ...game.content, rounds: [game.content.rounds[index]] },
  answerKey: { rounds: [game.answerKey.rounds[index]] },
})

/** Cột "Bé sẽ thấy" của trò chơi tự do: ảnh xem trước câu đang sửa, bấm để chơi thử trong hộp thoại (như PreviewLauncher). */
export default function CpfPreviewCard({ game, index }: { game: CpfGame; index: number }) {
  // Bản chụp lúc bấm Preview (null là đang đóng), để tự lưu không dựng lại màn đang chơi.
  const [preview, setPreview] = useState<CpfGame | null>(null)
  const open = preview !== null
  const desktop = useIsDesktop()
  const title = `${viText.editor.seeTab} · Câu ${index + 1}`
  return (
    <section aria-labelledby="preview-launcher-title" className="space-y-3 rounded-card bg-surface p-4 shadow-card">
      <h2 id="preview-launcher-title" className="font-display text-lg font-extrabold">{title}</h2>
      <div className="relative min-h-24 overflow-hidden rounded-xl bg-brand-soft">
        {/* Chế độ review chỉ đọc số màn lúc dựng, nên đổi câu phải dựng lại (key). */}
        <div inert aria-hidden="true" className="pointer-events-none">
          {open ? null : <CpfRenderer key={index} mode="review" game={game} roundIndex={index} />}
        </div>
        <button type="button" aria-haspopup="dialog" aria-label={`Preview: Câu ${index + 1}`}
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true })
            setPreview(onlyRound(game, index))
          }}
          className="group absolute inset-0 size-full rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand">
          <span className="absolute inset-0 grid place-items-center bg-black/35 opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-visible:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none">
            <span className="rounded-xl bg-brand px-3 py-2 text-sm font-bold text-white">Preview</span>
          </span>
        </button>
      </div>
      {preview ? (
        <Dialog title={title} wide fullScreen={!desktop} preserveScroll onEscape={() => setPreview(null)}>
          <Button type="button" variant="secondary" className="my-2 self-end" onClick={() => setPreview(null)}>Đóng</Button>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <CpfRenderer mode="preview" game={preview} />
          </div>
        </Dialog>
      ) : null}
    </section>
  )
}
