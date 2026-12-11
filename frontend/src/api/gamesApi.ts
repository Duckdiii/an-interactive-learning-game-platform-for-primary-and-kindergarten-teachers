import { AI_ATTEMPT_TIMEOUT_MS, AI_BACKEND_ATTEMPTS, GENERATE_GAME_TIMEOUT_MS, PUBLISH_REQUEST_TIMEOUT_MS, REGENERATE_IMAGE_QUESTION_TIMEOUT_MS, REGENERATE_QUESTION_TIMEOUT_MS, UNDERSTAND_TIMEOUT_MS } from '../constants/aiLimits'
import axiosInstance from './axiosInstance'
import type { ApiSuccessResponse } from '../types/api'
import type { PublishResult } from '../types/publish.types'
import type { VoiceGender } from '../services/mediaService'
import type { RegeneratedQuestion } from '../types/regenerate.types'
import type { ChatTurn, GameUnderstandingResponse, UnderstandGameRequest } from '../types/understanding.types'
import type { GenerateGameRequest } from '../utils/generateRequest'
import type { AnyGameResponse, GameEnvelopeBody, GameResponse } from '../types/game-response.types'
import type { GameFilters, GameSummary } from '../types/game-summary.types'
import type {
  GameInsights,
  InsightsRange,
  InsightsSessionType,
  QuestionInsightDetail,
  ReviewNeeded,
} from '../services/home/HomeApi'

// Chỉ áp cho lệnh đọc danh sách: nếu máy chủ treo thì báo lỗi sau 10 giây thay vì quay vô hạn.
// Không đặt timeout chung trên axiosInstance vì các lệnh khác (ví dụ sinh game bằng AI) có thể chạy lâu hơn.
export const GAMES_REQUEST_TIMEOUT_MS = 10_000
// Mở và lưu một game: nội dung lớn hơn danh sách nên cho dài hơn một chút.
export const GAME_REQUEST_TIMEOUT_MS = 15_000
export const NARRATION_REQUEST_TIMEOUT_MS = 30_000
// A cache miss can synthesize two fixed clips sequentially (up to two provider read timeouts).
export const NARRATION_FEEDBACK_REQUEST_TIMEOUT_MS = 65_000

// Hằng số thời gian chờ của lời gọi AI nằm ở `constants/aiLimits.ts` (dùng chung với AI mô phỏng); xuất lại ở đây cho nơi dùng API.
export { AI_ATTEMPT_TIMEOUT_MS, AI_BACKEND_ATTEMPTS, GENERATE_GAME_TIMEOUT_MS, PUBLISH_REQUEST_TIMEOUT_MS, REGENERATE_QUESTION_TIMEOUT_MS }

export async function getGames(filters: GameFilters) {
  const response = await axiosInstance.get<ApiSuccessResponse<GameSummary[]>>(
    '/games',
    {
      timeout: GAMES_REQUEST_TIMEOUT_MS,
      params: {
        subject: filters.subject || undefined,
        gradeLevel: filters.gradeLevel || undefined,
        status: filters.status || undefined,
      },
    },
  )

  return response.data.data
}

/** DELETE /games/{gameId}: 409 khi game đã có phiên chơi (kết quả học sinh còn gắn với game). */
export async function deleteGame(gameId: string) {
  await axiosInstance.delete(`/games/${encodeURIComponent(gameId)}`, { timeout: GAME_REQUEST_TIMEOUT_MS })
}

/** POST /games/{gameId}/duplicate: tạo bản sao mới ở trạng thái DRAFT với hậu tố " (bản sao)", không sao chép mã chia sẻ. */
export async function postDuplicateGame(gameId: string) {
  const response = await axiosInstance.post<ApiSuccessResponse<AnyGameResponse>>(
    `/games/${encodeURIComponent(gameId)}/duplicate`,
    undefined,
    { timeout: GAME_REQUEST_TIMEOUT_MS },
  )

  return response.data.data
}

/** POST /games/{gameId}/unpublish: chuyển game PUBLISHED về DRAFT và vô hiệu hóa mã chia sẻ hiện tại (409 nếu có phiên đang chạy). */
export async function postUnpublishGame(gameId: string) {
  const response = await axiosInstance.post<ApiSuccessResponse<AnyGameResponse>>(
    `/games/${encodeURIComponent(gameId)}/unpublish`,
    undefined,
    { timeout: GAME_REQUEST_TIMEOUT_MS },
  )

  return response.data.data
}

// Chỉ gửi tham số có giá trị (tránh `?sessionType=undefined`).
function insightParams(sessionType?: InsightsSessionType, range?: InsightsRange) {
  const params = {
    ...(sessionType ? { sessionType } : {}),
    ...(range?.from ? { from: range.from } : {}),
    ...(range?.to ? { to: range.to } : {}),
    ...(range?.classroomId ? { classroomId: range.classroomId } : {}),
  }

  return Object.keys(params).length > 0 ? params : undefined
}

/** GET /games/{gameId}/insights: thống kê theo câu (UC-18); bỏ `sessionType` là tất cả loại lượt chơi. */
export async function fetchGameInsights(gameId: string, sessionType?: InsightsSessionType, range?: InsightsRange) {
  const response = await axiosInstance.get<ApiSuccessResponse<GameInsights>>(
    `/games/${encodeURIComponent(gameId)}/insights`,
    { params: insightParams(sessionType, range) },
  )

  return response.data.data
}

/** GET /games/{gameId}/questions/{questionId}/insights: chi tiết một câu (UC-18 bước 5). */
export async function fetchQuestionInsights(
  gameId: string,
  questionId: string,
  sessionType?: InsightsSessionType,
  range?: InsightsRange,
) {
  const response = await axiosInstance.get<ApiSuccessResponse<QuestionInsightDetail>>(
    `/games/${encodeURIComponent(gameId)}/questions/${encodeURIComponent(questionId)}/insights`,
    { params: insightParams(sessionType, range) },
  )

  return response.data.data
}

/** GET /insights/review-needed: các câu lớp cần ôn lại (trang chủ). */
export async function fetchReviewNeeded(limit: number) {
  const response = await axiosInstance.get<ApiSuccessResponse<ReviewNeeded[]>>('/insights/review-needed', {
    params: { limit },
  })

  return response.data.data
}

/** GET /games/{gameId}: mở một game đầy đủ (kèm câu hỏi) cho trình soạn thảo. */
export async function fetchGame(gameId: string) {
  const response = await axiosInstance.get<ApiSuccessResponse<AnyGameResponse>>(
    `/games/${encodeURIComponent(gameId)}`,
    { timeout: GAME_REQUEST_TIMEOUT_MS },
  )

  return response.data.data
}

/** PUT /games/{gameId}: lưu bản nháp hoặc chỉnh sửa; thân là phần envelope DSL. */
export async function saveGame(gameId: string, body: GameEnvelopeBody) {
  const response = await axiosInstance.put<ApiSuccessResponse<GameResponse>>(
    `/games/${encodeURIComponent(gameId)}`,
    body,
    { timeout: GAME_REQUEST_TIMEOUT_MS },
  )

  return response.data.data
}

export async function postRegenerateGame(gameId: string, feedback: string, voice: VoiceGender, signal?: AbortSignal) {
  const response = await axiosInstance.post<ApiSuccessResponse<AnyGameResponse>>(
    `/games/${encodeURIComponent(gameId)}/regenerate`,
    { feedback: feedback.trim(), voice },
    { timeout: REGENERATE_IMAGE_QUESTION_TIMEOUT_MS, signal },
  )
  return response.data.data
}

export interface RegenerateQuestionOptions {
  voice?: VoiceGender
  // Gợi ý điều chỉnh của giáo viên (tối đa 500 ký tự); trống thì không gửi thân yêu cầu.
  feedback?: string
  signal?: AbortSignal
  withImageReview?: boolean
}

/**
 * POST /games/{gameId}/questions/{questionId}/regenerate: AI làm lại MỘT câu theo bản ĐÃ LƯU trên máy chủ. Trả câu mới (giữ nguyên `id`),
 * KHÔNG tự lưu: nơi gọi ghép vào bản đang soạn. Câu chưa lưu thì máy chủ không biết mã câu và trả 404.
 */
export async function postRegenerateQuestion(gameId: string, questionId: string, options: RegenerateQuestionOptions = {}) {
  const feedback = options.feedback?.trim()
  const response = await axiosInstance.post<ApiSuccessResponse<RegeneratedQuestion>>(
    `/games/${encodeURIComponent(gameId)}/questions/${encodeURIComponent(questionId)}/regenerate`,
    feedback || options.voice ? { feedback: feedback || undefined, voice: options.voice } : undefined,
    {
      timeout: options.withImageReview ? REGENERATE_IMAGE_QUESTION_TIMEOUT_MS : REGENERATE_QUESTION_TIMEOUT_MS,
      signal: options.signal,
    },
  )

  return response.data.data
}

/** POST /games/understand: AI đọc cuộc chat, trả lời đáp, câu hỏi lại (nếu có) và thẻ hiểu yêu cầu. Không lưu gì ở máy chủ. */
export interface ReviseGameBody {
  instruction: string
  history?: ChatTurn[]
}

/** `POST /games/{gameId}/revise`: AI sửa game đang lưu theo yêu cầu chat; KHÔNG lưu, trả game đã sửa (đủ 3 lớp kiểm duyệt). */
export async function postReviseGame(gameId: string, body: ReviseGameBody, options: { signal?: AbortSignal } = {}) {
  const response = await axiosInstance.post<ApiSuccessResponse<AnyGameResponse>>(`/games/${encodeURIComponent(gameId)}/revise`, body, {
    timeout: GENERATE_GAME_TIMEOUT_MS,
    signal: options.signal,
  })

  return response.data.data
}

export async function postUnderstandGame(body: UnderstandGameRequest, options: { signal?: AbortSignal } = {}) {
  const response = await axiosInstance.post<ApiSuccessResponse<GameUnderstandingResponse>>('/games/understand', body, {
    timeout: UNDERSTAND_TIMEOUT_MS,
    signal: options.signal,
  })

  return response.data.data
}

/**
 * POST /games/generate (bản JSON đồng bộ): AI sinh MỘT game nháp theo yêu cầu. Muốn nhiều loại thì gọi nhiều lần, mỗi lần một `gameType`.
 * Không tự thử lại (Backend đã thử lại dịch vụ AI; giới hạn 10 yêu cầu mỗi phút nên thử lại tự động còn dễ chạm 429).
 */
export async function postGenerateGame(request: GenerateGameRequest, signal?: AbortSignal) {
  const response = await axiosInstance.post<ApiSuccessResponse<AnyGameResponse>>('/games/generate', request, {
    timeout: GENERATE_GAME_TIMEOUT_MS,
    signal,
  })

  return response.data.data
}

/**
 * POST /games/{gameId}/publish: LƯU nội dung mới nhất rồi xuất bản trong một thao tác (UC-07). Gọi lại khi đã xuất bản vẫn 200 và giữ nguyên mã chia sẻ.
 * Không tự thử lại: lỗi thì giáo viên bấm lại (an toàn vì thao tác lặp lại được).
 */
export async function postPublishGame(gameId: string, body: GameEnvelopeBody, signal?: AbortSignal) {
  const response = await axiosInstance.post<ApiSuccessResponse<PublishResult>>(
    `/games/${encodeURIComponent(gameId)}/publish`,
    body,
    { timeout: PUBLISH_REQUEST_TIMEOUT_MS, signal },
  )

  return response.data.data
}

export interface NarrationPreview {
  questionId: string
  audioUrl: string
  bytes: number
  durationMillis: number
}

/** POST /games/{gameId}/narration/preview: synthesize the server-owned audioText and return a temporary preview URL. */
export async function postGenerateNarrationPreview(gameId: string, questionId: string, signal?: AbortSignal) {
  const response = await axiosInstance.post<ApiSuccessResponse<NarrationPreview>>(
    `/games/${encodeURIComponent(gameId)}/narration/preview`,
    { questionId },
    { timeout: NARRATION_REQUEST_TIMEOUT_MS, signal },
  )

  return response.data.data
}

export interface NarrationFeedbackAudioUrls {
  correctAudioUrl: string
  wrongAudioUrl: string
}

/** POST /games/{gameId}/narration/feedback: returns the fixed correct/wrong clips for this game's subject. */
export async function postGenerateNarrationFeedback(gameId: string, signal?: AbortSignal) {
  const response = await axiosInstance.post<ApiSuccessResponse<NarrationFeedbackAudioUrls>>(
    `/games/${encodeURIComponent(gameId)}/narration/feedback`,
    undefined,
    { timeout: NARRATION_FEEDBACK_REQUEST_TIMEOUT_MS, signal },
  )

  return response.data.data
}
