import { beforeEach, describe, expect, it, vi } from 'vitest'

const calls = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('../../api/axiosInstance', () => ({ default: { get: calls.get, post: calls.post } }))

import { PLAYER_REQUEST_TIMEOUT_MS, RealPlayerApi } from './realPlayerApi'

describe('RealPlayerApi', () => {
  beforeEach(() => {
    calls.get.mockReset()
    calls.post.mockReset()
    sessionStorage.clear()
    sessionStorage.setItem('player:session:abc123', JSON.stringify({ sessionId: 'session-1', participantId: 'participant-1', nickname: 'Mia' }))
  })

  it('requests only the session question and audio part, with participant authentication', async () => {
    const clip = new Blob(['mp3'], { type: 'audio/mpeg' })
    calls.post.mockResolvedValue({ data: clip })
    const signal = new AbortController().signal
    await expect(new RealPlayerApi().getQuizAudio('session-1', 'q1', 'options', signal)).resolves.toBe(clip)
    expect(calls.post).toHaveBeenCalledWith('/sessions/session-1/questions/q1/audio/options', null, {
      headers: { 'X-Participant-Id': 'participant-1' }, responseType: 'blob', signal, timeout: PLAYER_REQUEST_TIMEOUT_MS,
    })
  })

  it('unwraps public game information and creates a SELF session', async () => {
    calls.get.mockResolvedValue({ data: { success: true, data: { gameTitle: 'Animals' } } })
    calls.post.mockResolvedValue({ data: { success: true, data: { sessionId: 'session-1' } } })
    const api = new RealPlayerApi()

    await expect(api.getPublishInfo('ab c')).resolves.toEqual({ gameTitle: 'Animals' })
    await expect(api.createSession('abc123', 'Mia')).resolves.toEqual({ sessionId: 'session-1' })
    expect(calls.get).toHaveBeenCalledWith('/games/shared/ab%20c', { timeout: PLAYER_REQUEST_TIMEOUT_MS })
    expect(calls.post).toHaveBeenCalledWith('/games/shared/abc123/play', { nickname: 'Mia' }, { timeout: PLAYER_REQUEST_TIMEOUT_MS })
  })

  it('sends the stored participant id with question and placement requests', async () => {
    calls.get.mockResolvedValue({ data: { success: true, data: { gameType: 'VISUAL_CLOZE' } } })
    calls.post.mockResolvedValue({ data: { success: true, data: { status: 'CORRECT' } } })
    const api = new RealPlayerApi()

    await expect(api.getGameForStudent('session-1')).resolves.toEqual({ gameType: 'VISUAL_CLOZE' })
    await expect(api.submitInteraction('session-1', 'q1', {
      placements: [{ blankId: 'x1', optionId: 'x2' }],
    })).resolves.toEqual({ status: 'CORRECT' })
    expect(calls.get).toHaveBeenCalledWith('/sessions/session-1/questions', { headers: { 'X-Participant-Id': 'participant-1' }, timeout: PLAYER_REQUEST_TIMEOUT_MS })
    expect(calls.post).toHaveBeenCalledWith('/sessions/session-1/interactions', {
      questionId: 'q1', timeSpentMs: 0, placements: [{ blankId: 'x1', optionId: 'x2' }],
    }, { headers: { 'X-Participant-Id': 'participant-1' }, timeout: PLAYER_REQUEST_TIMEOUT_MS })
  })

  it('dùng chung một mức timeout 10 giây cho mọi lệnh của học sinh', () => {
    expect(PLAYER_REQUEST_TIMEOUT_MS).toBe(10_000)
  })
})
