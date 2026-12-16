import { useLayoutEffect, useRef, useState } from 'react'
import { viText } from '../../constants/viText'
import CpfRenderer from '../../games/cpf/CpfRenderer'
import type { CpfGame } from '../../types/cpf-game.types'
import Button from '../Button'

/** Màn chơi thử của trò chơi tự do (cùng chỗ với PlayTestPanel), thêm chế độ toàn màn hình để chơi ngang trên điện thoại. */
export default function CpfPlayPanel({ game: latest, onExit }: { game: CpfGame; onExit: () => void }) {
  const [game] = useState(latest)
  // Đổi key để chơi lại từ đầu mà không giữ trạng thái màn cũ.
  const [run, setRun] = useState(0)
  const [focused, setFocused] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const openFull = useRef<HTMLDivElement>(null)
  const closeFull = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => panel.current?.focus(), [])

  useLayoutEffect(() => {
    const preview = dialog.current
    const opener = openFull.current
    if (!preview) return
    if (!focused) {
      preview.setAttribute('open', '')
      return
    }
    preview.removeAttribute('open')
    if (preview.showModal) preview.showModal()
    else preview.setAttribute('open', '')
    closeFull.current?.focus()
    return () => {
      if (preview.close) preview.close()
      else preview.removeAttribute('open')
      opener?.querySelector('button')?.focus()
    }
  }, [focused])

  return (
    <section ref={panel} tabIndex={-1} aria-label={viText.editor.play.panelLabel} className="space-y-4 focus:outline-none">
      <div inert={focused} className="flex flex-wrap items-center justify-end gap-3 rounded-2xl border-2 border-ink/10 bg-white p-3 sm:p-4">
        <div ref={openFull} className="mr-auto">
          <Button type="button" variant="secondary" onClick={() => setFocused(true)}>Chơi thử toàn màn hình</Button>
        </div>
        <Button type="button" variant="secondary" onClick={() => setRun((n) => n + 1)}>Chơi lại từ đầu</Button>
        <Button type="button" variant="secondary" onClick={onExit}>{viText.editor.play.exit}</Button>
      </div>
      <dialog ref={dialog} className={focused ? 'cpf-focus' : 'relative m-0 mx-auto w-full max-w-4xl overflow-hidden rounded-card bg-surface p-2 shadow-card sm:p-4'}
        aria-label={game.metadata.title} onCancel={(event) => { event.preventDefault(); setFocused(false) }}>
        <CpfRenderer key={run} mode="preview" game={game}
          viewportControls={focused ? (
            <button ref={closeFull} type="button" className="cpf-focus-close" onClick={() => setFocused(false)}>
              Thoát chơi thử
            </button>
          ) : undefined} />
        {focused ? <p role="status" className="cpf-focus-rotate">Xoay ngang điện thoại để chơi nhé!</p> : null}
      </dialog>
    </section>
  )
}
