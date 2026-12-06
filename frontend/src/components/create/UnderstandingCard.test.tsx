import { render, screen, within } from '@testing-library/react'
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
})
