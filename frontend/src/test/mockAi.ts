import { vi } from 'vitest'
import * as gamesApi from '../api/gamesApi'
import * as aiService from '../services/aiService'
import { mockRegenerateQuestion } from './mock/mockAi'
import { mockGenerateGame } from './mock/mockGenerate'
import { getMockGame } from './mock/mockGames'
import { runMock } from './mock/mockRuntime'
import { mockUnderstandGame } from './mock/mockUnderstanding'

/** Thay các lệnh gọi AI thật (tạo, hiểu yêu cầu, sửa bằng chat, làm lại câu) bằng bản giả lập của test; gọi `restore()` ở afterEach. */
export function stubMockAi() {
  const spies = [
    vi.spyOn(gamesApi, 'postGenerateGame').mockImplementation((request, signal) => mockGenerateGame(request, signal)),
    vi.spyOn(gamesApi, 'postUnderstandGame').mockImplementation((body) => mockUnderstandGame(body)),
    vi.spyOn(gamesApi, 'postReviseGame').mockImplementation((gameId) =>
      runMock(() => {
        const game = getMockGame(gameId)

        return { ...game, metadata: { ...game.metadata, title: `${game.metadata.title} (đã sửa)`.slice(0, 100) } }
      }),
    ),
    vi.spyOn(aiService, 'regenerateQuestion').mockImplementation((request, options = {}) => mockRegenerateQuestion({ ...request, verifySaved: true }, options.signal)),
  ]

  return { restore: () => spies.forEach((spy) => spy.mockRestore()) }
}
