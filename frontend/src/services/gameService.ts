import { fetchGame, saveGame } from '../api/gamesApi'
import type { AnyGameResponse, GameEnvelopeBody, GameResponse } from '../types/game-response.types'

/** `GET /games/{gameId}`: mở một game để soạn thảo. */
export function getGame(gameId: string): Promise<AnyGameResponse> {
  return fetchGame(gameId)
}

/** `PUT /games/{gameId}`: lưu bản nháp hoặc chỉnh sửa; trả game sau khi lưu (có `updatedAt` mới). */
export function updateGame(gameId: string, body: GameEnvelopeBody): Promise<GameResponse> {
  return saveGame(gameId, body)
}
