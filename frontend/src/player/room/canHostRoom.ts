import { isCpfGameResponse, type AnyGameResponse, type GameResponse } from '../../types/game-response.types'
import { getPlayableRenderer } from '../renderers'

/** Game này mở được phòng cho học sinh vào bằng máy riêng không. */
export function canHostRoom(game: AnyGameResponse): game is GameResponse {
  if (isCpfGameResponse(game) || !getPlayableRenderer(game.gameType)) return false
  return game.gameType !== 'ODD_ONE_OUT' || game.mode === 'IMAGE'
}
