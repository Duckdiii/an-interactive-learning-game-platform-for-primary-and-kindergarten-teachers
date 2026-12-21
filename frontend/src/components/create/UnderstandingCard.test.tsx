import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { GameUnderstanding } from '../../types/understanding.types'
import UnderstandingCard from './UnderstandingCard'

vi.mock('./GameTypePreview', () => ({ default: () => null }))

const card = (gameType: string, alternativeGameTypes: string[]): GameUnderstanding => ({
  learningGoal: 'Nhận biết con vật',
  childAction: 'Chọn hình đúng',
  content: ['Con mèo'],
  setting: 'Nông trại',
  gameType,
  alternativeGameTypes,
  unsupported: [],
  assumptions: [],
})

const typeButtons = () =>
  within(screen.getByRole('group', { name: 'Kiểu chơi' }))
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') !== null)

const typeOrder = () => typeButtons().map((button) => button.textContent)

describe('UnderstandingCard', () => {
  it('hiển thị Top 5 kiểu chơi trước, nút giữ nguyên vị trí khi đổi lựa chọn, và mở 5 kiểu còn lại khi bấm Xem thêm', async () => {
    const user = userEvent.setup()
    const props = { pending: false, awaitingAnswer: false, onChange: vi.fn(), onConfirm: vi.fn() }
    const { rerender } = render(<UnderstandingCard {...props} understanding={card('MATCHING', ['QUIZ'])} />)

    const before = typeOrder()
    expect(before).toHaveLength(5)
    expect(before.slice(0, 2)).toEqual(['Trắc nghiệm', 'Nối cặp'])

    const moreBtn = screen.getByRole('button', { name: 'Xem thêm 5 kiểu' })
    expect(moreBtn).toHaveAttribute('aria-expanded', 'false')

    rerender(<UnderstandingCard {...props} understanding={card('QUIZ', ['MATCHING'])} />)
    expect(typeOrder()).toEqual(before)
    expect(screen.getByRole('button', { name: 'Trắc nghiệm' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(moreBtn)
    const expandedOrder = typeOrder()
    expect(expandedOrder).toHaveLength(10)
    const lessBtn = screen.getByRole('button', { name: 'Ẩn bớt kiểu chơi' })
    expect(lessBtn).toHaveAttribute('aria-expanded', 'true')

    // Bấm chọn một kiểu nằm ở nửa sau không làm các nút nhảy chỗ; thu gọn vẫn giữ kiểu đang chọn hiển thị.
    await user.click(screen.getByRole('button', { name: 'Kéo thả' }))
    rerender(<UnderstandingCard {...props} understanding={card('DRAG_DROP', ['QUIZ', 'MATCHING'])} />)
    expect(typeOrder()).toEqual(expandedOrder)

    await user.click(lessBtn)
    expect(typeOrder()).toHaveLength(5)
    expect(typeOrder()).toContain('Kéo thả')
    expect(screen.getByRole('button', { name: 'Xem thêm 5 kiểu' })).toHaveAttribute('aria-expanded', 'false')

    // Khi AI trả về tập gợi ý mới hoàn toàn ở lượt chat sau, thứ tự tự cập nhật theo gợi ý mới thay vì kẹt thứ tự cũ.
    rerender(<UnderstandingCard {...props} understanding={card('ORDERING', ['VISUAL_CLOZE'])} />)
    expect(typeOrder().slice(0, 2)).toEqual(['Sắp xếp thứ tự', 'Điền vào chỗ trống'])
  })

  it('hiển thị ý tưởng gốc để đối chiếu và hỗ trợ chuyển đổi 3 mức kích thước (Thu gọn · Chia đôi · Phóng to)', async () => {
    const user = userEvent.setup()
    const onSizeChange = vi.fn()
    const baseProps = {
      understanding: card('QUIZ', ['MATCHING']),
      pending: false,
      awaitingAnswer: false,
      originalIdea: 'Tạo game nhận biết con vật cho bé mầm non',
      onSizeChange,
      onChange: vi.fn(),
      onConfirm: vi.fn(),
    }

    const { rerender } = render(<UnderstandingCard {...baseProps} size="split" />)
    expect(screen.getByText('Ý tưởng ban đầu của cô')).toBeInTheDocument()
    expect(screen.getByText(/Tạo game nhận biết con vật cho bé mầm non/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Thu gọn' }))
    expect(onSizeChange).toHaveBeenLastCalledWith('collapsed')

    await user.click(screen.getByRole('button', { name: 'Phóng to' }))
    expect(onSizeChange).toHaveBeenLastCalledWith('expanded')

    rerender(<UnderstandingCard {...baseProps} size="collapsed" />)
    expect(screen.queryByLabelText('Mục tiêu học')).toBeNull()
    expect(screen.getByText('Nhận biết con vật')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mở chia đôi' }))
    expect(onSizeChange).toHaveBeenLastCalledWith('split')

    rerender(<UnderstandingCard {...baseProps} size="expanded" />)
    expect(screen.getByLabelText('Mục tiêu học')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Chia đôi' }))
    expect(onSizeChange).toHaveBeenLastCalledWith('split')
  })
})

describe('UnderstandingCard: số câu do giáo viên quyết, gợi ý theo tuổi chỉ nhắc mềm', () => {
  const limits = { suggestedQuestions: 8, secondsPerQuestion: 60, budgetMinutes: 10 }
  const props = { pending: false, awaitingAnswer: false, onChange: vi.fn(), onConfirm: vi.fn() }
  const withCount = (questionCount: number) => ({ ...card('QUIZ', []), questionCount })

  it('vượt số câu gợi ý vẫn tăng được, chỉ dừng ở giới hạn cứng 20', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { rerender } = render(<UnderstandingCard {...props} onChange={onChange} limits={limits} understanding={withCount(8)} />)

    await user.click(screen.getByRole('button', { name: 'Thêm một câu' }))
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ questionCount: 9 }))

    rerender(<UnderstandingCard {...props} onChange={onChange} limits={limits} understanding={withCount(20)} />)
    expect(screen.getByRole('button', { name: 'Thêm một câu' })).toBeDisabled()
  })

  it('cảnh báo mềm khi thời gian chơi vượt mức nên chơi; trong mức thì chỉ nhắc gợi ý', () => {
    const { rerender } = render(<UnderstandingCard {...props} limits={limits} understanding={withCount(12)} />)
    expect(screen.getByText(/Lứa tuổi này nên chơi khoảng 10 phút mỗi lượt; 12 phút/)).toBeInTheDocument()

    rerender(<UnderstandingCard {...props} limits={limits} understanding={withCount(5)} />)
    expect(screen.queryByText(/hơi dài/)).toBeNull()
    expect(screen.getByText(/nên chơi khoảng 10 phút mỗi lượt\./)).toBeInTheDocument()
  })
})
