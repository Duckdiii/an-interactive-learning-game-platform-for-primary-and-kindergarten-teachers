import type { ReactNode } from 'react'
import type { GameSummary } from '../../types/game-summary.types'
import GameCard from '../GameCard'
import Shelf from '../classroom/Shelf'

interface GameShelfProps {
  id: string
  title: string
  note?: string
  games: ReadonlyArray<GameSummary>
  // Nút "Xem tất cả" hay ô trống... nằm cùng hàng tiêu đề, bên phải.
  action?: ReactNode
  // Thẻ thêm ở cuối hàng (ví dụ ô "+ Tạo game mới").
  trailing?: ReactNode
  headingLevel?: 'h2' | 'h3'
  // Có thì mỗi thẻ có ô đánh dấu (chế độ chọn nhiều để xóa).
  selection?: { isSelected: (gameId: string) => boolean; toggle: (gameId: string) => void }
}

// Một tầng kệ gỗ: tiêu đề, rồi các thẻ game đứng trên tấm ván.
export default function GameShelf({ id, title, note, games, action, trailing, headingLevel = 'h2', selection }: GameShelfProps) {
  const Heading = headingLevel

  return (
    <Shelf labelledBy={id}>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Heading id={id} className="font-display text-2xl font-extrabold text-ink">
          {title}
        </Heading>
        {note ? <span className="text-sm font-semibold text-ink-soft">{note}</span> : null}
        {action ? <span className="ml-auto">{action}</span> : null}
      </div>
      <div className="grid gap-4 px-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {games.map((game) => (
          <GameCard
            key={game.gameId}
            game={game}
            selection={selection ? { selected: selection.isSelected(game.gameId), onToggle: () => selection.toggle(game.gameId) } : undefined}
          />
        ))}
        {trailing}
      </div>
    </Shelf>
  )
}
