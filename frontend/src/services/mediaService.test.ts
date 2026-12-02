import { afterEach, describe, expect, it, vi } from 'vitest'
import { postMedia } from '../api/mediaApi'
import { pngFile } from '../test/mediaFiles'
import { uploadMedia } from './mediaService'

vi.mock('../api/mediaApi', () => ({ postMedia: vi.fn() }))

const mockedPost = vi.mocked(postMedia)

afterEach(() => {
  vi.clearAllMocks()
})

describe('uploadMedia', () => {
  it('gọi API thật và truyền nguyên tùy chọn (tín hiệu hủy, tiến trình)', async () => {
    mockedPost.mockResolvedValue({ mediaUrl: 'https://cdn.example/a.png', mediaType: 'IMAGE' })

    const options = { signal: new AbortController().signal, onProgress: vi.fn() }
    const file = pngFile()

    await expect(uploadMedia(file, 'image', options)).resolves.toEqual({ mediaUrl: 'https://cdn.example/a.png', mediaType: 'IMAGE' })
    expect(mockedPost).toHaveBeenCalledWith(file, options)
  })
})
