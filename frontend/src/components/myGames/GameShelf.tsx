import type { ReactNode } from 'react'
import type { GameSummary } from '../../types/game-summary.types'
import GameCard from '../GameCard'
import type { GameCardActions } from '../GameCard'
import Shelf from '../classroom/Shelf'

interface GameShelfProps {
  id: string
  title: string
  note?: string
  games: ReadonlyArray<GameSummary>
  action?: ReactNode
  empty?: string
  headingLevel?: 'h2' | 'h3'
  // Có thì mỗi thẻ có ô đánh dấu (chế độ chọn nhiều để xóa).
  selection?: { isSelected: (gameId: string) => boolean; toggle: (gameId: string) => void }
  actions?: GameCardActions
}

// Một tầng kệ gỗ: tiêu đề, rồi các thẻ game đứng trên tấm ván.
export default function GameShelf({ id, title, note, games, action, empty, headingLevel = 'h2', selection, actions }: GameShelfProps) {
  const Heading = headingLevel

  return (
    <section
      aria-labelledby={id}
      className={games.length === 0 ? 'rounded-card border border-line bg-surface/75 px-4 py-3' : undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <Heading id={id} className={`font-display font-extrabold text-ink ${games.length ? 'text-2xl' : 'text-lg'}`}>
            {title}
          </Heading>
          {games.length > 0 && note ? <span className="text-sm font-semibold text-ink-soft">{note}</span> : null}
        </div>
        {action ? <div className="flex flex-wrap gap-x-4">{action}</div> : null}
      </div>
      {games.length > 0 ? (
        <div className="mt-3 grid gap-x-4 gap-y-5 px-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {games.map((game) => (
            <Shelf key={game.gameId}>
              <GameCard
                game={game}
                selection={selection ? { selected: selection.isSelected(game.gameId), onToggle: () => selection.toggle(game.gameId) } : undefined}
                actions={actions}
              />
            </Shelf>
          ))}
        </div>
      ) : (
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{empty}</p>
      )}
    </section>
  )
}
