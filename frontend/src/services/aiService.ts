import { postRegenerateQuestion } from '../api/gamesApi'
import type { GameType, QuestionDsl } from '../types/game-dsl.types'
import type { RegeneratedQuestion } from '../types/regenerate.types'
import type { VoiceGender } from './mediaService'

export interface RegenerateQuestionRequest {
  gameId: string
  questionId: string
  gameType: GameType
  current: QuestionDsl
  feedback: string
  voice: VoiceGender
}

/**
 * Yêu cầu AI làm lại MỘT câu (UC-06). Gọi `POST .../regenerate`.
 *
 * - Kết quả chưa được lưu: nơi gọi tự ghép vào bản đang soạn.
 * - Không tự thử lại: Backend đã gọi lại dịch vụ AI tối đa 2 lần trước khi báo lỗi (xem `REGENERATE_QUESTION_TIMEOUT_MS`).
 * - Backend nhận giọng đọc và tự đọc nội dung câu hiện tại từ bản đã lưu.
 */
export function regenerateQuestion(request: RegenerateQuestionRequest, options: { signal?: AbortSignal } = {}): Promise<RegeneratedQuestion> {
  const { current, gameType, gameId, questionId, feedback } = request
  const withImageReview =
    (gameType === 'VISUAL_CLOZE' && 'sceneImageUrl' in current) ||
    (gameType === 'ODD_ONE_OUT' && 'items' in current && current.items.some((item) => 'assetId' in item)) ||
    gameType === 'AUDIO_VISUAL_MATCH'
  return postRegenerateQuestion(gameId, questionId, {
    feedback,
    voice: request.voice,
    signal: options.signal,
    ...(withImageReview ? { withImageReview } : {}),
  })
}
