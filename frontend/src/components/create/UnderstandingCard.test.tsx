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

const typeOrder = () =>
  within(screen.getByRole('group', { name: 'Kiểu chơi' })).getAllByRole('button').map((button) => button.textContent)

describe('UnderstandingCard', () => {
  it('nút kiểu chơi giữ nguyên chỗ khi đổi lựa chọn', () => {
    const props = { pending: false, awaitingAnswer: false, onChange: vi.fn(), onConfirm: vi.fn() }
    const { rerender } = render(<UnderstandingCard {...props} understanding={card('MATCHING', ['QUIZ'])} />)
    const before = typeOrder()
    expect(before).toEqual(['Trắc nghiệm', 'Nối cặp'])

    rerender(<UnderstandingCard {...props} understanding={card('QUIZ', ['MATCHING'])} />)
    expect(typeOrder()).toEqual(before)
    expect(screen.getByRole('button', { name: 'Trắc nghiệm' })).toHaveAttribute('aria-pressed', 'true')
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
