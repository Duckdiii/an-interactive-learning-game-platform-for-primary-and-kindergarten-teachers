import { useAddressed } from '../../hooks/useAddressed'
import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { viText } from '../../constants/viText'

interface AssistantDrawerProps {
  open: boolean
  onClose: () => void
  // Nút mở ngăn: đóng xong trả tiêu điểm về đây (không dựa vào phần tử đang giữ tiêu điểm lúc mở, Safari không đặt tiêu điểm khi bấm nút).
  returnFocusId: string
  children: ReactNode
}

const sectionText = viText.editor.assistant

/**
 * Ngăn trợ lý trượt từ phải (bản vẽ "F6 – Ngăn trợ lý"). Không chặn trang (không modal) để cô vừa nhắn vừa nhìn câu đang soạn.
 * Luôn nằm trong trang, đóng thì chỉ ẩn, để cuộc trò chuyện không mất. Mở: tiêu điểm vào tiêu đề; Esc hoặc nút Đóng: trả tiêu điểm về nút đã mở.
 */
export default function AssistantDrawer({ open, onClose, returnFocusId, children }: AssistantDrawerProps) {
  const text = useAddressed(sectionText)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!open) return

    headingRef.current?.focus()

    return () => document.getElementById(returnFocusId)?.focus()
  }, [open, returnFocusId])

  return (
    <aside
      aria-labelledby="assistant-drawer-title"
      hidden={!open}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
          event.stopPropagation()
          onClose()
        }
      }}
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l-2 border-line bg-surface shadow-xl"
    >
      <div className="flex items-center gap-3 border-b-2 border-line px-5 py-4">
        <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-lg text-white">
          ✦
        </span>
        <div className="min-w-0 flex-1">
          <h2 ref={headingRef} id="assistant-drawer-title" tabIndex={-1} className="font-display text-xl font-extrabold focus:outline-none">
            {text.title}
          </h2>
          <p className="text-sm text-ink-soft">{text.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={text.close}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-line text-xl font-bold text-ink hover:border-brand/50"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
    </aside>
  )
}

/** Thẻ ở cuối cột phải để mở ngăn trợ lý. */
export function AssistantLauncher({ id, open, onOpen }: { id: string; open: boolean; onOpen: () => void }) {
  const text = useAddressed(sectionText)
  return (
    <button
      id={id}
      type="button"
      aria-expanded={open}
      onClick={onOpen}
      className="flex w-full items-center gap-3 rounded-card bg-brand-soft p-4 text-left transition hover:ring-2 hover:ring-brand/40"
    >
      <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-lg text-white">
        ✦
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg font-extrabold text-brand-strong">{text.title}</span>
        <span className="block text-sm text-ink-soft">{text.launcherHint}</span>
      </span>
      <span aria-hidden="true" className="text-xl font-bold text-brand-strong">→</span>
    </button>
  )
}
