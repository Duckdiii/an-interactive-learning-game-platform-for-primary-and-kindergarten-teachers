import type { ReactNode } from 'react'
import type { StudentImageOption } from '../../types/game-student.types'
import { wordCardText } from '../common/optionVisual'
import CompactOptionImage from './CompactOptionImage'

interface Props {
  game: 'audio-visual-match' | 'odd-one-out'
  title: string
  options: StudentImageOption[]
  selectedId: string | null
  correctId: string | null
  wrongId: string | null
  disabled: boolean
  onSelect: (id: string) => void
  onListen?: () => void
  error?: ReactNode
}

export default function CompactImageChoices({
  game, title, options, selectedId, correctId, wrongId, disabled, onSelect, onListen, error,
}: Props) {
  return (
    <section data-game-landscape={game} className="mx-auto grid h-full min-h-0 w-full max-w-5xl grid-rows-[auto_minmax(0,1fr)_auto] gap-2 px-1 py-1">
      <div className="landscape-paper mx-auto flex min-w-0 items-center gap-2 rounded-2xl px-3 py-1">
        <p className="text-center text-lg leading-tight font-black">{title}</p>
        {onListen && <button type="button" className="landscape-tile min-h-11 shrink-0 px-2 text-sm font-bold" onClick={onListen}>Nghe lại</button>}
      </div>
      {options.length ? (
        <div className="grid min-h-0 w-full items-stretch gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
          {options.map(({ id, imageUrl, visualPrompt }) => (
            <button key={id}
              type="button"
              disabled={disabled}
              aria-pressed={selectedId === id}
              className={`landscape-tile grid min-h-16 min-w-16 place-items-center px-1 py-1
                ${id === correctId ? 'landscape-correct landscape-pop' : id === wrongId ? 'landscape-wrong landscape-shake' : ''}`}
              onClick={() => onSelect(id)}
            >
              <CompactOptionImage src={imageUrl} label={(!imageUrl && wordCardText(visualPrompt)) || visualPrompt}
                className="h-[min(26dvh,7.5rem)] w-full object-contain drop-shadow-sm" />
            </button>
          ))}
        </div>
      ) : <p role="status" className="landscape-paper m-auto rounded-xl px-3 py-2 text-center font-bold">Câu hỏi chưa sẵn sàng</p>}
      {error}
    </section>
  )
}
