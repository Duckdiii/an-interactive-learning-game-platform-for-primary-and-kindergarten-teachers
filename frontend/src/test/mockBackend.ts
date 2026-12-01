import { vi } from 'vitest'
import * as gameService from '../services/gameService'
import * as gamesService from '../services/gamesService'
import { mockPublishGame } from '../services/mock/mockPublish'
import { notFoundError } from '../services/mock/mockErrors'
import { getMockGame, listMockGames, saveMockGame } from '../services/mock/mockGames'
import { runMock } from '../services/mock/mockRuntime'
import { mockCheckSafety } from '../services/mock/safetyCheck'
import * as publishService from '../services/publishService'
import * as safetyService from '../services/safetyService'

/** Thay các dịch vụ game (mở, lưu, liệt kê, xuất bản, kiểm duyệt chữ) bằng kho game mẫu của test; gọi `restore()` ở afterEach. */
export function stubMockBackend() {
  const spies = [
    vi.spyOn(gameService, 'getGame').mockImplementation((gameId) =>
      runMock((scenario) => {
        if (scenario === 'empty') throw notFoundError()

        return getMockGame(gameId)
      }),
    ),
    vi.spyOn(gameService, 'updateGame').mockImplementation((gameId, body) => runMock(() => saveMockGame(gameId, body))),
    vi.spyOn(gamesService, 'listGames').mockImplementation((filters) => runMock((scenario) => (scenario === 'empty' ? [] : listMockGames(filters)))),
    vi.spyOn(publishService, 'publishGame').mockImplementation((gameId, body, options = {}) => mockPublishGame(gameId, body, options.signal)),
    vi.spyOn(safetyService, 'checkTextSafety').mockImplementation((texts) => runMock(() => mockCheckSafety(texts))),
  ]

  return { restore: () => spies.forEach((spy) => spy.mockRestore()) }
}
