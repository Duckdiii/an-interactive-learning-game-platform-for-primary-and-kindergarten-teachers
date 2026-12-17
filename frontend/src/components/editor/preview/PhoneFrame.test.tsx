import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PhoneFrame from './PhoneFrame'
import PreviewFrameRoot from './PreviewFrameRoot'
import type { PreviewSceneProps } from './PreviewScene'

vi.mock('./PreviewScene', () => ({ default: ({ title, embedded }: { title: string; embedded?: boolean }) => <p>{`${title} ${embedded}`}</p> }))

const scene = { gameType: 'QUIZ', title: 'Đếm số', gradeLevel: 'KINDERGARTEN' } as PreviewSceneProps
const origin = window.location.origin
const message = (source: MessageEventSource | null, data: unknown, from = origin) =>
  act(() => void window.dispatchEvent(new MessageEvent('message', { data, origin: from, source })))

afterEach(() => vi.restoreAllMocks())

describe('khung Điện thoại', () => {
  it('gửi cảnh khi cửa sổ con sẵn sàng, chuyển phím Esc ra ngoài và bỏ qua nguồn lạ', () => {
    const onKey = vi.fn()
    document.addEventListener('keydown', onKey)
    const { rerender } = render(<PhoneFrame scene={scene} />)
    const frame = screen.getByTitle<HTMLIFrameElement>(/./)
    expect(frame).toHaveAttribute('src', '/preview-frame')
    const child = frame.contentWindow!
    const post = vi.spyOn(child, 'postMessage').mockImplementation(() => {})

    message(child, { type: 'preview-ready' }, 'https://la.example')
    message(window, { type: 'preview-ready' })
    expect(post).not.toHaveBeenCalled()
    message(child, { type: 'preview-ready' })
    expect(post).toHaveBeenCalledWith({ type: 'preview-scene', scene }, origin)

    // Cảnh không đổi thì không gửi lại, kẻo cửa sổ con quên trạng thái chấm.
    rerender(<PhoneFrame scene={{ ...scene }} />)
    expect(post).toHaveBeenCalledOnce()
    // Điểm dừng Tab ngay sau cửa sổ con để bẫy Tab của hộp thoại không bỏ qua game.
    expect(frame.nextElementSibling).toHaveAttribute('tabindex', '0')

    message(child, { type: 'preview-escape' })
    expect(onKey).toHaveBeenCalledOnce()
    document.removeEventListener('keydown', onKey)
  })

  it('trang cửa sổ con chỉ vẽ cảnh từ trang cha cùng nguồn, ở dạng không nhúng, và báo Esc', () => {
    const post = vi.spyOn(window, 'postMessage').mockImplementation(() => {})
    render(<PreviewFrameRoot />)
    expect(post).toHaveBeenCalledWith({ type: 'preview-ready' }, origin)

    message(window, { type: 'preview-scene', scene }, 'https://la.example')
    expect(screen.queryByText(/Đếm số/)).not.toBeInTheDocument()
    message(window, { type: 'preview-scene', scene })
    expect(screen.getByText('Đếm số false')).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(post).toHaveBeenCalledWith({ type: 'preview-escape' }, origin)
  })
})
