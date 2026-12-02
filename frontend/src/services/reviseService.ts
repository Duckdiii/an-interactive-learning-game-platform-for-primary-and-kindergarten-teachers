import { postReviseGame, saveGame, type ReviseGameBody } from '../api/gamesApi'
import type { AnyGameResponse, CpfGameEnvelopeBody, CpfGameResponse } from '../types/game-response.types'

/** `POST /games/{gameId}/revise` (AI sửa game theo chat, không lưu). */
export function reviseGame(gameId: string, body: ReviseGameBody, options: { signal?: AbortSignal } = {}): Promise<AnyGameResponse> {
  return postReviseGame(gameId, body, options)
}

/** `PUT /games/{gameId}` cho game CUSTOM: lưu nguyên game CPF (sau khi giáo viên giữ bản AI sửa). */
export async function saveCpfGame(gameId: string, cpf: CpfGameEnvelopeBody): Promise<CpfGameResponse> {
  // Thân PUT của game CUSTOM là nguyên game CPF (openapi CpfGameEnvelope); saveGame chỉ khai báo kiểu DSL.
  return (await saveGame(gameId, cpf as never)) as unknown as CpfGameResponse
}
