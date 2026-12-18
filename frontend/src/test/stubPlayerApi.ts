import { vi } from 'vitest'
import * as playerApi from '../player/api'
import { MockPlayerApi } from './mockPlayerApi'

// Một instance chung (phiên chơi mô phỏng sống qua các test trong file, nên test tự xóa sessionStorage).
const shared = new MockPlayerApi(() => undefined)

/** Cho `getPlayerApi()` trả API học sinh giả lập (MOCK00..MOCK15); gọi `restore()` ở afterEach. */
export function stubMockPlayerApi() {
  const spy = vi.spyOn(playerApi, 'getPlayerApi').mockResolvedValue(shared)

  return { restore: () => spy.mockRestore() }
}
