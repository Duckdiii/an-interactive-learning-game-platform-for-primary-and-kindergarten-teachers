import { postUnderstandGame } from '../api/gamesApi'
import type { GameUnderstandingResponse, UnderstandGameRequest } from '../types/understanding.types'

/** Phân tích yêu cầu trong khung chat tạo game. Gọi `POST /games/understand`. */
export function understandGame(request: UnderstandGameRequest, options: { signal?: AbortSignal } = {}): Promise<GameUnderstandingResponse> {
  return postUnderstandGame(request, options)
}
