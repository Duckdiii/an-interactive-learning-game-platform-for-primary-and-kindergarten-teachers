import { postPublishGame } from '../api/gamesApi'
import type { GameEnvelopeBody } from '../types/game-response.types'
import type { PublishResult } from '../types/publish.types'

/**
 * Xuất bản game (UC-07): gửi nội dung mới nhất để Backend lưu rồi xuất bản trong một thao tác. Gọi POST /games/{id}/publish. Không tự thử lại; gọi lại an toàn vì xuất bản là thao tác lặp lại được.
 */
export function publishGame(gameId: string, body: GameEnvelopeBody, options: { signal?: AbortSignal } = {}): Promise<PublishResult> {
  return postPublishGame(gameId, body, options.signal)
}
