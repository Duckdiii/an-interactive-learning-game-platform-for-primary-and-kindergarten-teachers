import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { GameType, QuestionDsl } from '../../../types/game-dsl.types'
import LivePreview from './LivePreview'

const audio = vi.hoisted(() => ({ options: [] as unknown[] }))
vi.mock('../../../games/common/useQuestionAudio', () => ({
  useQuestionAudio: (_url: string | undefined, options: unknown) => {
    audio.options.push(options)
    return vi.fn()
  },
}))

// Canvas không có trong jsdom: Konva thay bằng DOM thường như ở test của renderer.
vi.mock('react-konva', () => ({
  Stage: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Layer: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Group: ({ children, onClick, name }: { children?: React.ReactNode; onClick?: () => void; name?: string }) => (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div data-testid={name} onClick={onClick}>{children}</div>
  ),
  Rect: ({ stroke }: { stroke?: string }) => <span data-stroke={stroke} />,
  Text: ({ text }: { text?: string }) => <span>{text}</span>,
  Image: () => null,
  Line: () => null,
}))
vi.mock('use-image', () => ({ default: () => [undefined, 'loading'] }))
vi.mock('howler', () => ({ Howl: class { play = vi.fn(); stop = vi.fn(); unload = vi.fn() } }))
vi.mock('../../../games/common/measureText', () => ({ measureWrappedTextHeight: () => null }))
vi.mock('../../../games/common/sound', () => ({ playSound: vi.fn() }))
vi.mock('../../../games/common/useFeedback', () => ({ useFeedback: () => ({ showFeedback: vi.fn() }) }))
vi.mock('../../../games/common/OptionButton', () => ({
  default: ({ option, onClick }: { option: { text: string }; onClick: () => void }) => <button onClick={onClick}>{option.text}</button>,
}))

const quiz = {
  id: 'q1',
  timeLimitSeconds: 20,
  points: 10,
  questionText: '1 + 2 = ?',
  options: [
    { id: 'a', text: 'hai' },
    { id: 'b', text: 'ba' },
  ],
  correctOptionId: 'b',
} as QuestionDsl

function renderPreview(props: Partial<React.ComponentProps<typeof LivePreview>> = {}) {
  return render(
    <LivePreview
      gameType="QUIZ"
      question={quiz}
      title="Đếm số"
      index={0}
      total={3}
      gradeLevel="KINDERGARTEN"
      subject="MATH"
      hasIssues={false}
      {...props}
    />,
  )
}

const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed')

describe('LivePreview', () => {
  it('trong hộp xem thử chỉ Điện thoại chạy trong cửa sổ con', () => {
    const { container } = renderPreview({ inDialog: true })
    expect(container.querySelector('iframe')).toHaveAttribute('src', '/preview-frame')
    fireEvent.click(screen.getByRole('button', { name: 'TV' }))
    expect(container.querySelector('iframe')).toBeNull()
    expect(screen.getByText('1 + 2 = ?')).toBeInTheDocument()
  })

  it('hộp xem thử trên máy tính mở sẵn ở Laptop (không dẹp ở khung Điện thoại ngang), trên điện thoại mở ở Điện thoại', () => {
    const original = window.matchMedia
    window.matchMedia = ((query: string) => ({ matches: query.includes('min-width: 1024px'), media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia
    try {
      const { container } = renderPreview({ inDialog: true })
      expect(pressed('Laptop')).toBe('true')
      expect(container.querySelector('iframe')).toBeNull()
    } finally {
      window.matchMedia = original
    }
  })

  it('renders image Odd One Out and resets feedback when the same question id is edited', async () => {
    const question = { id: 'odd-image', timeLimitSeconds: 30, points: 10, questionText: 'Con nào không phải mèo?', oddOneOutId: '1',
      items: Array.from({ length: 5 }, (_, i) => ({ id: String(i), text: i === 1 ? 'Chó' : `Mèo ${i}`, assetId: `asset-${i}`, imageUrl: '/assets/noto/cat.svg' })) }
    const { rerender } = renderPreview({ gameType: 'ODD_ONE_OUT', question })
    // Xem thử dùng cùng lớp da cảnh với màn học sinh nên 5 hình là 5 nút bấm (bố cục DOM), không còn vẽ canvas.
    const choices = () => Array.from(document.querySelectorAll<HTMLButtonElement>('[data-game-landscape="odd-one-out"] button[aria-pressed]'))
    expect(choices()).toHaveLength(5)
    expect(screen.getByText('Con nào không phải mèo?')).toBeInTheDocument()
    fireEvent.click(choices()[0])
    await waitFor(() => expect(document.querySelector('.landscape-correct')).not.toBeNull())
    rerender(<LivePreview gameType="ODD_ONE_OUT" title="Đếm số" index={0} total={3} gradeLevel="KINDERGARTEN" subject="MATH" hasIssues={false}
      question={{ ...question, items: question.items.map((item) => ({ ...item, text: `${item.text} mới` })) }} />)
    expect(document.querySelector('.landscape-correct')).toBeNull()
  })
  it('chọn khung theo khối lớp: Mầm non là khung Bé, lớp 3 là khung Học sinh', () => {
    const { unmount } = renderPreview()

    expect(screen.getByText('Khung Bé')).toBeInTheDocument()
    expect(screen.getByTestId('preview-frame').querySelector('[data-band="be"]')).not.toBeNull()
    unmount()
    renderPreview({ gradeLevel: 'GRADE_3' })
    expect(screen.getByText('Khung Học sinh')).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent('20 giây')
  })

  it('biến --play-* nằm trên khung xem trước, không nằm trên trang giáo viên', () => {
    renderPreview()

    expect(screen.getByTestId('preview-frame').style.getPropertyValue('--play-min-touch')).toBe('64px')
    expect(document.documentElement.style.getPropertyValue('--play-min-touch')).toBe('')
  })

  it('3 nút thiết bị bật/tắt, mặc định Máy tính bảng; đổi thiết bị đổi kích thước khung', () => {
    renderPreview()

    expect(pressed('Máy tính bảng')).toBe('true')
    expect(pressed('Tivi')).toBe('false')
    expect(screen.getByTestId('preview-frame').style.width).toBe('1024px')
    fireEvent.click(screen.getByRole('button', { name: 'Điện thoại' }))
    expect(pressed('Điện thoại')).toBe('true')
    expect(pressed('Máy tính bảng')).toBe('false')
    expect(screen.getByTestId('preview-frame').style.width).toBe('844px')
  })

  it('ảnh nhỏ chỉ dựng màn chơi, không kèm tiêu đề, chọn thế giới hay nút thiết bị', () => {
    renderPreview({ thumbnail: true })

    expect(screen.getByTestId('preview-frame').style.width).toBe('1280px')
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Máy tính bảng' })).toBeNull()
    expect(screen.queryByText('Thế giới')).toBeNull()
  })

  it('điện thoại nằm ngang với loại cần màn ngang', () => {
    renderPreview({ gameType: 'MATCHING' as GameType })
    fireEvent.click(screen.getByRole('button', { name: 'Điện thoại' }))
    expect(screen.getByTestId('preview-frame').style.width).toBe('844px')
  })

  it('câu còn lỗi: báo sửa trước, không dựng khung', () => {
    renderPreview({ hasIssues: true })

    expect(screen.getByText('Sửa xong lỗi của câu này để xem trước.')).toBeInTheDocument()
    expect(screen.queryByTestId('preview-frame')).not.toBeInTheDocument()
  })

  it('LivePreview đọc câu hỏi AVM bằng tiếng Anh khi môn học là English', () => {
    audio.options = []
    const question = {
      id: 'avm-en', timeLimitSeconds: 20, points: 10, audioText: 'Cat',
      correct: { visualPrompt: 'cat', imageUrl: '/mock/cat.png' }, distractors: [],
    } as QuestionDsl

    renderPreview({ gameType: 'AUDIO_VISUAL_MATCH', question, subject: 'ENGLISH' })

    expect(audio.options).toContainEqual(expect.objectContaining({ ttsText: 'Cat', ttsLanguage: 'en-US' }))
  })

  it('loại chưa có renderer: hiện "sắp có", không dựng khung', () => {
    renderPreview({ gameType: 'UNSUPPORTED' as any })

    expect(screen.getByText(/sắp có/)).toBeInTheDocument()
    expect(screen.queryByTestId('preview-frame')).not.toBeInTheDocument()
  })

  it('chưa có câu nào: giữ thông báo cũ', () => {
    renderPreview({ question: undefined })

    expect(screen.getByText('Trò chơi này chưa có câu hỏi nào.')).toBeInTheDocument()
  })

  it('trả lời đúng hiện phản hồi, "Chơi lại câu này" đặt lại câu', async () => {
    renderPreview()
    fireEvent.click(screen.getByText('ba'))

    expect(await screen.findByText('Giỏi quá!')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Chơi lại câu này' }))
    await waitFor(() => expect(screen.queryByText('Giỏi quá!')).not.toBeInTheDocument())
  })

  it('trả lời sai: phản hồi nhẹ nhàng, không chữ "sai"', async () => {
    renderPreview()
    fireEvent.click(screen.getByText('hai'))

    expect(await screen.findByText(/Gần đúng rồi/)).toBeInTheDocument()
  })

  it('QUIZ luôn dùng renderer thật như màn chơi, không có bản vẽ riêng', () => {
    renderPreview({ presentation: { world: 'farm' } })

    expect(screen.queryByRole('button', { name: /Đồ họa Canvas/ })).not.toBeInTheDocument()
    expect(screen.getByText('hai')).toBeInTheDocument()
  })

  it('chưa chọn thế giới: chọn nền giống màn chơi thử (suy từ chủ đề), không mặc định Nông Trại', () => {
    renderPreview({ presentation: undefined, topic: 'Bé bay vào vũ trụ ngắm các hành tinh' })

    expect(screen.getByRole('button', { name: '🚀 Vũ Trụ' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '🌾 Nông Trại' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('bấm chip thế giới hoặc vật mang đáp án thì báo đúng phần đổi để trình soạn ghi vào presentation', () => {
    const onPresentationChange = vi.fn()
    renderPreview({ presentation: { world: 'farm' }, onPresentationChange })

    fireEvent.click(screen.getByRole('button', { name: '🌊 Đại Dương' }))
    fireEvent.click(screen.getByRole('button', { name: '🐟 Cá' }))

    expect(onPresentationChange).toHaveBeenNthCalledWith(1, { world: 'ocean' })
    expect(onPresentationChange).toHaveBeenNthCalledWith(2, { carrier: 'fish' })
  })

  it('vật mang đáp án đã lưu thì sáng đúng chip; chưa lưu thì tự chọn cố định theo game', () => {
    renderPreview({ presentation: { world: 'ocean', carrier: 'card' } })
    expect(screen.getByRole('button', { name: '🃏 Thẻ' })).toHaveAttribute('aria-pressed', 'true')
  })
})
