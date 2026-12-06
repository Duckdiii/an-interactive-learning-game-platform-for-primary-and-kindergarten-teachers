import { describe, expect, it } from 'vitest'
import { makeGame } from '../test/renderWithApp'
import { groupByAge, shelfOf, sortGames } from './gameShelves'

const NOW = Date.parse('2026-12-05T12:00:00Z')
const daysAgo = (days: number) => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString()

describe('gameShelves', () => {
  it('chia theo tuần này / tháng này / cũ hơn, bỏ nhóm rỗng', () => {
    const games = [
      makeGame(1, { updatedAt: daysAgo(1) }),
      makeGame(2, { updatedAt: daysAgo(40) }),
      makeGame(3, { updatedAt: 'không phải ngày' }),
    ]

    expect(groupByAge(games, 'updated', NOW).map((group) => [group.key, group.games.map((game) => game.gameId)])).toEqual([
      ['week', [games[0].gameId]],
      ['older', [games[1].gameId, games[2].gameId]],
    ])
  })

  it('sắp theo tên dùng thứ tự tiếng Việt, mặc định mới sửa trước', () => {
    const games = [
      makeGame(1, { title: 'Đếm số', updatedAt: daysAgo(3) }),
      makeGame(2, { title: 'Con vật', updatedAt: daysAgo(1) }),
      makeGame(3, { title: 'Dấu thanh', updatedAt: daysAgo(2) }),
    ]

    expect(sortGames(games, 'title').map((game) => game.title)).toEqual(['Con vật', 'Dấu thanh', 'Đếm số'])
    expect(sortGames(games, 'updated').map((game) => game.title)).toEqual(['Con vật', 'Dấu thanh', 'Đếm số'])
    // Sắp mặc định theo mã ký tự sẽ đẩy "Ảnh" ra sau "Bé".
    const accented = [makeGame(4, { title: 'Bé' }), makeGame(5, { title: 'Ảnh' })]
    expect(sortGames(accented, 'title').map((game) => game.title)).toEqual(['Ảnh', 'Bé'])
  })

  it('ba tầng kệ không trùng: nháp, đã đăng chưa chơi, lớp đã chơi (kể cả khi Backend cũ không trả playCount)', () => {
    expect(shelfOf(makeGame(1, { status: 'DRAFT', playCount: 2 }))).toBe('DRAFT')
    expect(shelfOf(makeGame(2, { status: 'PUBLISHED', playCount: 0 }))).toBe('PUBLISHED')
    expect(shelfOf(makeGame(3, { status: 'PUBLISHED' }))).toBe('PUBLISHED')
    expect(shelfOf(makeGame(4, { status: 'PUBLISHED', playCount: 1 }))).toBe('PLAYED')
  })

  it('"mới chơi trước" sắp và chia nhóm theo lần chơi gần nhất, không theo lần sửa', () => {
    const games = [
      makeGame(1, { title: 'Sửa gần, chơi lâu', updatedAt: daysAgo(0), lastPlayedAt: daysAgo(45) }),
      makeGame(2, { title: 'Sửa lâu, chơi gần', updatedAt: daysAgo(60), lastPlayedAt: daysAgo(2) }),
    ]

    const sorted = sortGames(games, 'played')
    expect(sorted.map((game) => game.title)).toEqual(['Sửa lâu, chơi gần', 'Sửa gần, chơi lâu'])
    expect(groupByAge(sorted, 'played', NOW).map((group) => group.key)).toEqual(['week', 'older'])
  })
})
