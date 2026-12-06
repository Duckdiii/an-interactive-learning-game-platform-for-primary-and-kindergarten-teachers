import type { GameSummary } from '../types/game-summary.types'

export type ShelfSort = 'updated' | 'played' | 'title'
export type AgeGroup = 'week' | 'month' | 'older'
// Ba tầng kệ không trùng nhau: bản nháp, đã đăng nhưng chưa lớp nào chơi, lớp đã chơi.
export type ShelfKey = 'DRAFT' | 'PUBLISHED' | 'PLAYED'

const DAY = 24 * 60 * 60 * 1000

export function shelfOf(game: GameSummary): ShelfKey {
  if (game.status !== 'PUBLISHED') return 'DRAFT'

  return (game.playCount ?? 0) > 0 ? 'PLAYED' : 'PUBLISHED'
}

// Mốc thời gian mà cách sắp đang dùng: lần sửa cuối, hoặc lần lớp chơi gần nhất.
export const sortDate = (game: GameSummary, sort: ShelfSort) =>
  Date.parse((sort === 'played' ? game.lastPlayedAt : game.updatedAt) ?? '')

export function sortGames(games: ReadonlyArray<GameSummary>, sort: ShelfSort) {
  return sort === 'title'
    ? [...games].sort((a, b) => a.title.localeCompare(b.title, 'vi'))
    // Không đọc được ngày thì xuống cuối.
    : [...games].sort((a, b) => (sortDate(b, sort) || 0) - (sortDate(a, sort) || 0))
}

// Chia danh sách (đã sắp theo cùng mốc) theo tuổi của mốc thời gian, bỏ nhóm rỗng; không đọc được ngày thì vào "Cũ hơn".
export function groupByAge(games: ReadonlyArray<GameSummary>, sort: ShelfSort = 'updated', now: number = Date.now()) {
  const groups: Record<AgeGroup, GameSummary[]> = { week: [], month: [], older: [] }

  for (const game of games) {
    const age = now - sortDate(game, sort)
    groups[age < 7 * DAY ? 'week' : age < 30 * DAY ? 'month' : 'older'].push(game)
  }

  return (['week', 'month', 'older'] as const)
    .filter((key) => groups[key].length > 0)
    .map((key) => ({ key, games: groups[key] }))
}
