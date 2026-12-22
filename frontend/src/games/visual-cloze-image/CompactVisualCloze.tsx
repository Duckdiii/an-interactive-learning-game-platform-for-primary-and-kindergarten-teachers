import type { DragEvent, RefObject, TouchEvent } from 'react'
import CompactOptionImage from '../audio-visual-match/CompactOptionImage'
import type { VisualClozeImageBlank, VisualClozeImageQuestion } from './visualClozeImageTypes'
import type { StudentVisualClozeImagePlacement } from '../../types/game-student.types'

interface Props {
  question: VisualClozeImageQuestion
  sceneRef: RefObject<HTMLDivElement | null>
  filledBlanks: Record<string, string>
  rejectedPlacement: StudentVisualClozeImagePlacement | null
  selectedOptionId: string | null
  pending: boolean
  failed: boolean
  onListen?: () => void
  onBlank: (blank: VisualClozeImageBlank) => void
  onOption: (optionId: string) => void
  onDragOver: (event: DragEvent<HTMLDivElement>) => void
  onDrop: (event: DragEvent<HTMLDivElement>) => void
  onStartTouchDrag: (event: TouchEvent<HTMLButtonElement>, optionId: string) => void
  onEndTouchDrag: (event: TouchEvent<HTMLButtonElement>) => void
  onCancelTouchDrag: () => void
  onRetry?: () => void
}

export default function CompactVisualCloze({
  question, sceneRef, filledBlanks, rejectedPlacement, selectedOptionId, pending, failed, onListen,
  onBlank, onOption, onDragOver, onDrop, onStartTouchDrag, onEndTouchDrag, onCancelTouchDrag, onRetry,
}: Props) {
  const ratio = question.sceneWidth / question.sceneHeight
  const available = question.options.filter((option) => !Object.values(filledBlanks).includes(option.id))
  const complete = question.blanks.every((blank) => Boolean(filledBlanks[blank.id]))

  return (
    <section data-game-landscape="visual-cloze-image" className="mx-auto grid h-full min-h-0 w-full max-w-6xl grid-rows-[auto_minmax(0,1fr)] gap-2 px-1 py-1">
      <div className="landscape-paper mx-auto flex min-w-0 items-center gap-2 rounded-2xl px-3 py-1">
        <p className="text-center text-lg leading-tight font-black [overflow-wrap:anywhere]">{question.questionText}</p>
        {onListen && <button type="button" className="landscape-tile min-h-11 shrink-0 px-2 text-sm font-bold" onClick={onListen}>Đọc lại</button>}
      </div>
      <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_minmax(17.5rem,0.7fr)] gap-2" onDragOver={onDragOver} onDrop={onDrop}>
        <div className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_auto] gap-1.5">
        <div className="grid min-h-0 min-w-0 place-items-center [container-type:size]">
          <div
            ref={sceneRef}
            data-testid="visual-cloze-scene-drop-zone"
            className="relative min-h-16 min-w-16 rounded-xl"
            style={{ width: `min(100cqw, ${ratio * 100}cqh)`, aspectRatio: ratio, maxHeight: '100%' }}
          >
            <img className="pointer-events-none absolute inset-0 size-full rounded-xl object-fill" src={question.sceneImageUrl} alt="" draggable={false} />
            {question.blanks.map((blank, index) => {
              const placed = filledBlanks[blank.id]
              const rejected = rejectedPlacement?.blankId === blank.id ? rejectedPlacement.optionId : undefined
              const option = question.options.find((item) => item.id === (placed ?? rejected))

              return <span
                key={blank.id}
                aria-hidden="true"
                className={`pointer-events-none absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg border-2 border-dashed border-white/90 bg-black/60 text-white
                  ${placed ? 'landscape-correct landscape-pop' : rejected ? 'landscape-wrong landscape-shake' : ''}`}
                style={{
                  left: `clamp(1rem, ${100 * blank.x / question.sceneWidth}%, calc(100% - 1rem))`,
                  top: `clamp(1rem, ${100 * blank.y / question.sceneHeight}%, calc(100% - 1rem))`,
                }}
              >
                {option
                  ? <CompactOptionImage src={option.imageUrl} label="" className="size-7 object-contain" />
                  : <span className="text-sm font-black">{index + 1}</span>}
              </span>
            })}
          </div>
        </div>
        <div className="grid w-full gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(question.blanks.length, 4)}, minmax(0, 1fr))` }}>
          {question.blanks.map((blank, index) => {
            const option = question.options.find((item) => item.id === filledBlanks[blank.id])
            return (
              <button key={blank.id} type="button" data-blank-id={blank.id}
                data-testid={`visual-cloze-blank-${blank.id}`}
                aria-label={`Ô trống ${index + 1}${option ? `: ${option.visualPrompt}` : ''}`}
                disabled={Boolean(option) || pending || !selectedOptionId}
                className={`landscape-tile min-h-16 min-w-16 px-1 text-sm font-black ${option ? 'landscape-correct' : ''}`}
                onClick={() => onBlank(blank)}>
                Ô {index + 1}{option ? ' ✓' : ''}
              </button>
            )
          })}
        </div>
        </div>
        <div data-cloze-tray className="flex min-h-0 min-w-0 flex-col justify-center gap-2">
          {complete
            ? <p className="landscape-paper rounded-xl px-2 py-2 text-center font-black">Hoàn thành!</p>
            : <div className="grid min-w-0 gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(available.length, available.length > 6 ? 4 : 3)}, minmax(0,1fr))` }}>
                {available.map((option) => (
                  <button key={option.id}
                    type="button"
                    aria-label={option.visualPrompt}
                    aria-pressed={selectedOptionId === option.id}
                    disabled={pending}
                    draggable={!pending}
                    className="landscape-tile grid h-16 min-w-16 touch-none place-items-center px-1 aria-pressed:outline-2 aria-pressed:outline-offset-1 aria-pressed:outline-emerald-700"
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = 'move'
                      event.dataTransfer.setData('text/plain', option.id)
                      onOption(option.id)
                    }}
                    onTouchStart={(event) => onStartTouchDrag(event, option.id)}
                    onTouchEnd={onEndTouchDrag}
                    onTouchCancel={onCancelTouchDrag}
                    onClick={() => onOption(option.id)}
                  >
                    <CompactOptionImage src={option.imageUrl} label={option.visualPrompt} className="pointer-events-none size-14 object-contain" />
                  </button>
                ))}
              </div>}
          {failed && onRetry && <button type="button" className="landscape-tile min-h-11 self-center px-3 text-sm font-bold" onClick={onRetry}>Thử gửi lại</button>}
          <p aria-live="polite" className="sr-only">{selectedOptionId ? `Đã chọn ${question.options.find((option) => option.id === selectedOptionId)?.visualPrompt}` : ''}</p>
        </div>
      </div>
    </section>
  )
}
