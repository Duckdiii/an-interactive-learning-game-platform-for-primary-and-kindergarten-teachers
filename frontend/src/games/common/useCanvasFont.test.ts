import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CANVAS_FALLBACK_FONT_FAMILY, CANVAS_FONT_FAMILY, useCanvasFont } from './useCanvasFont'

function mockFonts(load: (font: string, text: string) => Promise<unknown[]>) {
  Object.defineProperty(document, 'fonts', { value: { load }, configurable: true })
}

afterEach(() => {
  delete (document as { fonts?: unknown }).fonts
})

describe('useCanvasFont', () => {
  it('trả font dự phòng khi trình duyệt không có document.fonts', () => {
    const { result } = renderHook(() => useCanvasFont())
    expect(result.current).toBe(CANVAS_FALLBACK_FONT_FAMILY)
  })

  it('đổi sang Nunito sau khi font tải xong, và yêu cầu tải đúng family kèm chữ tiếng Việt', async () => {
    const load = vi.fn(() => Promise.resolve([{}]))
    mockFonts(load)
    const { result } = renderHook(() => useCanvasFont())
    expect(result.current).toBe(CANVAS_FALLBACK_FONT_FAMILY)
    await act(async () => {})
    expect(result.current).toBe(CANVAS_FONT_FAMILY)
    expect(load).toHaveBeenCalledWith(expect.stringContaining('"Nunito Variable"'), expect.stringContaining('ơ'))
  })

  it('font đã tải sẵn thì dùng Nunito ngay từ lần vẽ đầu, không gọi tải lại', () => {
    const load = vi.fn(() => Promise.resolve([{}]))
    Object.defineProperty(document, 'fonts', { value: { load, check: () => true }, configurable: true })
    const { result } = renderHook(() => useCanvasFont())
    expect(result.current).toBe(CANVAS_FONT_FAMILY)
    expect(load).not.toHaveBeenCalled()
  })

  it('giữ font dự phòng khi không tìm thấy font hoặc tải lỗi', async () => {
    mockFonts(() => Promise.resolve([]))
    const notFound = renderHook(() => useCanvasFont())
    await act(async () => {})
    expect(notFound.result.current).toBe(CANVAS_FALLBACK_FONT_FAMILY)

    mockFonts(() => Promise.reject(new Error('network')))
    const failed = renderHook(() => useCanvasFont())
    await act(async () => {})
    expect(failed.result.current).toBe(CANVAS_FALLBACK_FONT_FAMILY)
  })

  it('font của app là Nunito Variable đúng như @font-face trong index.css', async () => {
    const fs = await import('node:fs')
    const { fileURLToPath } = await import('node:url')
    const cssPath = '../../index.css'
    const css = fs.readFileSync(fileURLToPath(new URL(cssPath, import.meta.url)), 'utf8')
    const family = CANVAS_FONT_FAMILY.split(',')[0].trim()
    expect(css).toContain(`font-family: ${family};`)
  })
})
