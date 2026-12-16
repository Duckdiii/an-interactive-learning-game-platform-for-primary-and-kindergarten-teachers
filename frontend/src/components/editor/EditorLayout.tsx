import type { KeyboardEvent, ReactNode } from 'react'
import { viText } from '../../constants/viText'
import { useIsDesktop } from '../../hooks/useIsDesktop'

export type EditorPane = 'preview' | 'see'

interface EditorLayoutProps {
  pane: EditorPane
  onPaneChange: (pane: EditorPane) => void
  preview: ReactNode
  // Cột phải "Bé sẽ thấy": xem trước, khối sẵn sàng xuất bản và lối mở trợ lý.
  see: ReactNode
}

const PANES: ReadonlyArray<{ id: EditorPane; label: string }> = [
  { id: 'preview', label: viText.editor.previewTab },
  { id: 'see', label: viText.editor.seeTab },
]

// Hai phần dưới dải phim câu hỏi: sửa câu | "Bé sẽ thấy". Máy tính (lg trở lên) hiện cả hai cạnh nhau, không có tab.
// Điện thoại: hai tab theo mẫu WAI-ARIA (mũi tên Trái/Phải, Home, End), mỗi lúc một phần.
export default function EditorLayout({ pane, onPaneChange, preview, see }: EditorLayoutProps) {
  const text = viText.editor
  const isDesktop = useIsDesktop()

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = PANES.findIndex((item) => item.id === pane)
    const target =
      event.key === 'ArrowRight' ? (current + 1) % PANES.length
        : event.key === 'ArrowLeft' ? (current - 1 + PANES.length) % PANES.length
          : event.key === 'Home' ? 0
            : event.key === 'End' ? PANES.length - 1
              : -1

    if (target < 0) return

    event.preventDefault()
    onPaneChange(PANES[target].id)
    requestAnimationFrame(() => document.getElementById(`editor-tab-${PANES[target].id}`)?.focus())
  }

  // Trên máy tính cả hai khung đều hiện và không có tablist, nên không gắn vai trò tab (trình đọc màn hình không thấy tabpanel mồ côi).
  const panelProps = (id: EditorPane, label: string) =>
    isDesktop
      ? { 'aria-label': label }
      : { role: 'tabpanel' as const, 'aria-labelledby': `editor-tab-${id}` }

  return (
    <div>
      <div role="tablist" aria-label={text.panesLabel} onKeyDown={handleKeyDown} className="mb-4 grid grid-cols-2 gap-2 lg:hidden">
        {PANES.map((item) => {
          const selected = pane === item.id

          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`editor-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`editor-pane-${item.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onPaneChange(item.id)}
              className={[
                'min-h-12 rounded-xl border-2 px-4 text-base font-bold transition',
                selected
                  ? 'border-brand bg-brand text-white'
                  : 'border-ink/10 bg-white text-ink hover:border-brand/40',
              ].join(' ')}
            >
              {item.label}
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_minmax(16rem,22%)]">
        <section
          id="editor-pane-preview"
          tabIndex={-1}
          {...panelProps('preview', text.previewTab)}
          className={`${pane === 'preview' ? 'block' : 'hidden lg:block'} min-w-0 scroll-mt-20 focus-visible:outline-2 focus-visible:outline-brand lg:scroll-mt-4`}
        >
          {preview}
        </section>
        <section
          id="editor-pane-see"
          tabIndex={-1}
          {...panelProps('see', text.seeTab)}
          className={`${pane === 'see' ? 'block' : 'hidden lg:block'} min-w-0 focus:outline-none lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:self-start lg:overflow-y-auto`}
        >
          {see}
        </section>
      </div>
    </div>
  )
}
