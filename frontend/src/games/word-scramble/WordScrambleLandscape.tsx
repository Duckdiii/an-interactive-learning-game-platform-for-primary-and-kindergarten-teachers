import { viText } from '../../constants/viText'
import type { WordScrambleState } from './wordScrambleReducer'
import { canSubmit } from './wordScrambleReducer'
import type { LetterTile } from './wordScrambleTypes'

interface WordScrambleLandscapeProps {
  prompt: string
  imageUrl?: string
  onReplay?: () => void
  tiles: LetterTile[]
  wordStarts: ReadonlySet<number>
  state: WordScrambleState
  disabled: boolean
  onTile: (tile: string) => void
  onPlace: (tile: string, index: number) => void
  onSlot: (index: number) => void
  onSubmit: () => void
}

export default function WordScrambleLandscape({
  prompt, imageUrl, onReplay, tiles, wordStarts, state, disabled, onTile, onPlace, onSlot, onSubmit,
}: WordScrambleLandscapeProps) {
  const dense = tiles.length > 6
  const locked = state.locked || state.submitting || disabled
  const hint = state.result
    ? state.result.isCorrect ? viText.player.wordScramble.allCorrect
      : state.result.correctWord ? viText.player.wordScramble.correctWordLabel(state.result.correctWord) : viText.player.wordScramble.tryAgain
    : state.submitFailed ? viText.player.wordScramble.submitFailed
      : state.selectedTileId ? 'Chạm vào một ô để đặt chữ.' : undefined
  // Một tiếng không bị ngắt hàng, nếu không trẻ đếm sai số tiếng.
  const starts = [0, ...wordStarts, tiles.length]
  const longestWord = wordStarts.size ? Math.max(...starts.slice(1).map((end, word) => end - starts[word])) : 0
  const columns = Math.max(longestWord, dense ? Math.ceil(tiles.length / 2) : tiles.length)
  const grid = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }

  return (
    <div data-landscape-game="word-scramble" className={`grid w-full min-w-0 items-center gap-2 px-2 py-1 ${dense ? '' : 'grid-cols-[minmax(115px,23%)_minmax(0,1fr)]'}`}>
      <div className={`landscape-paper flex min-w-0 items-center gap-2 rounded-xl p-2 ${dense ? 'justify-between' : 'flex-col text-center'}`}>
        {imageUrl && <img className={`max-w-full object-contain ${dense ? 'h-8 w-8 shrink-0' : 'h-16'}`} src={imageUrl} alt="" />}
        <div className="min-w-0">
          <p className="text-sm font-black leading-tight">{prompt}</p>
          <p role="status" className="text-xs font-bold leading-tight">{hint}</p>
        </div>
        {onReplay && <button type="button" className="landscape-tile min-h-11 shrink-0 rounded-lg px-2 text-xs font-bold"
          onClick={onReplay}>{viText.player.questionAudioReplay}</button>}
        {!state.locked && <button type="button" className="landscape-tile min-h-11 shrink-0 rounded-lg px-2 text-sm font-black disabled:opacity-60"
          disabled={locked || !canSubmit(state.slots)} onClick={onSubmit}>
          {state.submitting ? 'Đang chấm…' : 'Xong rồi!'}
        </button>}
      </div>
      <div className={`grid min-w-0 gap-2 ${dense ? 'grid-cols-2' : ''}`}>
        <div role="group" aria-label="Ô xếp chữ" className="grid min-w-0 gap-1" style={grid}>
          {state.slots.map((tileId, index) => {
            const tile = tiles.find((candidate) => candidate.tileId === tileId)
            return (
              <button type="button" key={index} data-letter-slot={index} aria-label={`Ô ${index + 1}${tile ? `: ${tile.character}` : ''}`}
                className={`landscape-tile min-h-16 min-w-16 rounded-xl border-2 text-2xl font-black ${!tile ? 'border-dashed opacity-80' : !state.result ? 'landscape-pop' : state.result.isCorrect ? 'landscape-correct' : 'landscape-wrong'}`}
                // Tiếng mới bắt đầu ở hàng mới.
                style={wordStarts.has(index) ? { gridColumnStart: 1 } : undefined}
                disabled={locked} onClick={() => onSlot(index)}>
                {tile?.character ?? <span aria-hidden="true">·</span>}
              </button>
            )
          })}
        </div>
        <div role="group" aria-label="Khay chữ cái" className="grid min-w-0 gap-1" style={grid}>
          {tiles.map((tile) => (
            <button type="button" key={tile.tileId} data-letter-tile={tile.tileId} aria-pressed={state.selectedTileId === tile.tileId}
              // Kéo chữ thả vào ô (chuột hoặc ngón tay); chạm chữ rồi chạm ô vẫn dùng được.
              onPointerUp={(event) => {
                const slot = document.elementFromPoint?.(event.clientX, event.clientY)?.closest<HTMLElement>('[data-letter-slot]')
                if (slot && !locked) onPlace(tile.tileId, Number(slot.dataset.letterSlot))
              }}
              onPointerDown={(event) => event.currentTarget.setPointerCapture?.(event.pointerId)}
              className={`landscape-tile touch-none min-h-16 min-w-16 rounded-xl border-2 text-2xl font-black ${state.selectedTileId === tile.tileId ? 'ring-2 ring-amber-300' : ''} ${state.slots.includes(tile.tileId) ? 'invisible' : ''}`}
              disabled={locked || state.slots.includes(tile.tileId)} onClick={() => onTile(tile.tileId)}>
              {tile.character}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
