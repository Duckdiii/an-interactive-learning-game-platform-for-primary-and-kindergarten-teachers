import { deleteGame, getGames, postDuplicateGame, postGenerateGame, postUnpublishGame } from '../api/gamesApi'
import { parseApiError } from '../utils/apiError'
import type { AnyGameResponse } from '../types/game-response.types'
import type { GameFilters, GameSummary } from '../types/game-summary.types'
import { GenerateBlockedError } from '../utils/generateErrors'
import { MAX_GAMES_PER_REQUEST } from '../utils/generateRequest'
import type { GenerateGameRequest } from '../utils/generateRequest'

export function listGames(filters: GameFilters): Promise<GameSummary[]> {
  return getGames(filters)
}

export function duplicateGame(gameId: string): Promise<AnyGameResponse> {
  return postDuplicateGame(gameId)
}

export function unpublishGame(gameId: string): Promise<AnyGameResponse> {
  return postUnpublishGame(gameId)
}

export interface DeleteGamesOutcome {
  deleted: string[]
  // 409: game đã có phiên chơi nên máy chủ giữ lại.
  inUse: string[]
  failed: string[]
}

// Máy chủ chỉ có vài kết nối cơ sở dữ liệu (Hikari 5): xóa từng đợt nhỏ thay vì bắn hết cùng lúc.
const DELETE_BATCH = 3

/** Xóa nhiều game (mỗi game một lệnh DELETE, từng đợt 3 lệnh); game lỗi không làm hỏng các game khác. */
export async function deleteGames(gameIds: ReadonlyArray<string>): Promise<DeleteGamesOutcome> {
  const outcome: DeleteGamesOutcome = { deleted: [], inUse: [], failed: [] }

  for (let start = 0; start < gameIds.length; start += DELETE_BATCH) {
    const batch = gameIds.slice(start, start + DELETE_BATCH)
    const settled = await Promise.allSettled(batch.map((gameId) => deleteGame(gameId)))

    settled.forEach((result, index) => {
      const code = result.status === 'rejected' ? parseApiError(result.reason, '').code : ''

      // 404: game đã bị xóa ở nơi khác, kết quả cũng là không còn game.
      if (result.status === 'fulfilled' || code === 'NOT_FOUND') outcome.deleted.push(batch[index])
      else if (code === 'CONFLICT') outcome.inUse.push(batch[index])
      else outcome.failed.push(batch[index])
    })
  }

  return outcome
}

// Kết quả RIÊNG của từng loại game đã chọn: một loại lỗi không làm mất game của loại khác.
export type CreateGameOutcome =
  | { ok: true; gameType: string; game: AnyGameResponse }
  | { ok: false; gameType: string; error: unknown }

function generateOne(request: GenerateGameRequest, signal?: AbortSignal): Promise<AnyGameResponse> {
  // Lệch contract có chủ đích (xem utils/generateRequest.ts): giao diện cho bỏ trống khối lớp và môn, nhưng openapi.yaml bắt buộc. Không gọi API thật khi thiếu.
  if (!request.subject || !request.gradeLevel) return Promise.reject(new GenerateBlockedError())

  // Máy chủ báo AI quá hạn thì chưa lưu gì: gửi lại đúng một lần, giáo viên không phải bấm lại.
  return postGenerateGame(request, signal).catch((error: unknown) => {
    if (signal?.aborted || parseApiError(error, '').code !== 'AI_GENERATION_TIMEOUT') throw error
    return postGenerateGame(request, signal)
  })
}

/**
 * Tạo game bằng AI (UC-02), mỗi yêu cầu một loại game, chạy SONG SONG (tối đa ba, dưới giới hạn 10 yêu cầu mỗi phút) và trả kết quả riêng cho từng loại, theo đúng
 * thứ tự yêu cầu. Chỉ tự thử lại một lần khi máy chủ báo AI quá hạn; còn lại (kể cả 429): giáo viên bấm "Thử lại" cho phần còn thiếu. `signal` hủy mọi yêu cầu đang chờ.
 */
export async function createGames(requests: ReadonlyArray<GenerateGameRequest>, signal?: AbortSignal): Promise<CreateGameOutcome[]> {
  if (requests.length > MAX_GAMES_PER_REQUEST) throw new RangeError('Tối đa ' + MAX_GAMES_PER_REQUEST + ' trò chơi mỗi lần tạo')

  const settled = await Promise.allSettled(requests.map((request) => generateOne(request, signal)))

  return settled.map((result, index): CreateGameOutcome => {
    const gameType = requests[index].gameType ?? ''

    return result.status === 'fulfilled' ? { ok: true, gameType, game: result.value } : { ok: false, gameType, error: result.reason }
  })
}
