import { useState } from 'react'
import type { DragEvent } from 'react'
import { viText } from '../../constants/viText'

export interface QuestionListItem {
  summary: string
  // Trò chơi tự do không có thời gian, điểm theo câu.
  timeLimitSeconds?: number
  points?: number
  // Câu còn lỗi lưu: thẻ ghi "Cần sửa" (chữ kèm dấu, không chỉ màu).
  hasIssue?: boolean
  // Câu lưu được nhưng chưa đạt luật xuất bản: lời nhắn ngắn (đã bỏ tiền tố "Câu N: ").
  note?: string
}

interface QuestionListProps {
  items: ReadonlyArray<QuestionListItem>
  selectedIndex: number
  onSelect: (index: number) => void
  // Đổi thứ tự (kéo thả hoặc hai nút cho bàn phím); vắng thì dải phim chỉ để chọn câu.
  onMove?: (from: number, to: number) => void
}

const text = viText.editor

// Dải phim câu hỏi (bản vẽ Figma "F6 Soạn thảo – Bàn soạn bài"): mỗi câu là một thẻ nút trong danh sách nằm ngang. Câu đang chọn có
// viền đậm VÀ aria-current; trạng thái ghi bằng chữ. Kéo thẻ để đổi thứ tự; người dùng bàn phím dùng hai nút bên dưới cho câu đang chọn
// (để ngoài danh sách nên mỗi mục chỉ có đúng một nút).
export default function QuestionList({ items, selectedIndex, onSelect, onMove }: QuestionListProps) {
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dropAt, setDropAt] = useState<number | null>(null)

  if (items.length === 0) {
    return <p className="rounded-xl bg-paper px-4 py-6 text-base text-ink-soft">{text.emptyQuestions}</p>
  }

  const endDrag = () => {
    setDragFrom(null)
    setDropAt(null)
  }

  const drop = (event: DragEvent, index: number) => {
    event.preventDefault()
    if (dragFrom !== null && dragFrom !== index) onMove?.(dragFrom, index)
    endDrag()
  }

  return (
    <div className="space-y-1 sm:space-y-3">
      <ol aria-label={text.listLabel} className="flex gap-2 overflow-x-auto px-1 pb-2 pt-1 sm:gap-3">
        {items.map((item, index) => {
          const selected = index === selectedIndex
          const warn = item.hasIssue || Boolean(item.note)

          return (
            <li
              key={index}
              className={['w-36 shrink-0 rounded-2xl transition sm:w-44', dropAt === index && dragFrom !== index ? 'ring-4 ring-sun/60' : ''].join(' ')}
              draggable={Boolean(onMove)}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move'
                setDragFrom(index)
              }}
              onDragOver={(event) => {
                if (dragFrom === null) return
                event.preventDefault()
                setDropAt(index)
              }}
              onDrop={(event) => drop(event, index)}
              onDragEnd={endDrag}
            >
              <button
                type="button"
                aria-current={selected ? 'true' : undefined}
                onClick={() => onSelect(index)}
                className={[
                  'flex h-full min-h-22 w-full flex-col gap-1.5 rounded-2xl border-2 p-2 text-left transition sm:min-h-28 sm:gap-2 sm:p-3',
                  selected ? 'border-brand bg-brand-soft/40 shadow-card' : warn ? 'border-sun bg-sun-soft/40 hover:border-sun-ink/40' : 'border-line bg-surface hover:border-brand/40',
                  dragFrom === index ? 'opacity-50' : '',
                ].join(' ')}
              >
                <span className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className={[
                      'grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-extrabold',
                      selected ? 'bg-brand text-white' : 'bg-paper text-ink-soft',
                    ].join(' ')}
                  >
                    {index + 1}
                  </span>
                  <span className="sr-only">{`${text.questionLabel} ${index + 1}: `}</span>
                  <span data-summary className="line-clamp-2 min-w-0 [overflow-wrap:anywhere] text-sm font-semibold text-ink">{item.summary}</span>
                </span>
                {item.timeLimitSeconds === undefined ? null : (
                  <span className="text-xs font-bold text-ink-soft">
                    {item.timeLimitSeconds} {text.seconds} · {item.points} {text.points}
                  </span>
                )}
                <span className={`mt-auto flex items-start gap-1.5 text-xs font-bold ${warn ? 'text-warn-ink' : 'text-brand-strong'}`}>
                  <span
                    aria-hidden="true"
                    className={`grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] ${warn ? 'bg-sun text-sun-ink' : 'bg-brand text-white'}`}
                  >
                    {warn ? '!' : '✓'}
                  </span>
                  <span className="line-clamp-2">{item.hasIssue ? text.needsFix : item.note ?? text.stripReady}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>
      {onMove && items.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold text-ink-soft">{text.moveLabel(selectedIndex + 1)}</span>
          <button
            type="button"
            disabled={selectedIndex === 0}
            onClick={() => onMove(selectedIndex, selectedIndex - 1)}
            className="min-h-11 rounded-full border-2 border-line bg-surface px-3 font-bold text-ink transition hover:border-brand/50 disabled:opacity-40"
          >
            {text.moveEarlier}
          </button>
          <button
            type="button"
            disabled={selectedIndex === items.length - 1}
            onClick={() => onMove(selectedIndex, selectedIndex + 1)}
            className="min-h-11 rounded-full border-2 border-line bg-surface px-3 font-bold text-ink transition hover:border-brand/50 disabled:opacity-40"
          >
            {text.moveLater}
          </button>
        </div>
      ) : null}
    </div>
  )
}
