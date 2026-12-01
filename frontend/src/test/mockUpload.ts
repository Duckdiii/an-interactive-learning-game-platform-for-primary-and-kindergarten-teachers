import { vi } from 'vitest'
import * as mediaService from '../services/mediaService'
import { mockUploadMedia } from '../services/mock/mockMedia'

/** Thay tải tệp thật bằng bản giả lập của test (độ trễ, kịch bản lỗi, tệp "nsfw"); gọi `restore()` ở afterEach. */
export function stubMockUpload() {
  const spy = vi.spyOn(mediaService, 'uploadMedia').mockImplementation(mockUploadMedia)

  return { restore: () => spy.mockRestore() }
}
