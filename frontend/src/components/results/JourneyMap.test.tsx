import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { QuestionInsight } from '../../services/home'
import JourneyMap from './JourneyMap'

const question = (order: number, needsReview: boolean): QuestionInsight => ({
  questionId: `q${order}`,
  order,
  text: `Câu ${order}`,
  answeredCount: 10,
  correctRate: needsReview ? 0.3 : 0.9,
  avgAttempts: 1,
  needsReview,
  commonWrong: [],
})

describe('JourneyMap', () => {
  it('mỗi câu là một trạm bấm được bằng bàn phím, đánh dấu trạm đang chọn', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<JourneyMap questions={[question(2, true), question(1, false)]} completionRate={0.9} selectedId="q2" onSelect={onSelect} />)

    const stations = screen.getAllByRole('button')
    expect(stations.map((station) => station.getAttribute('aria-label'))).toEqual([
      'Câu 1: Câu 1, 90% đúng. Xem chi tiết câu 1',
      'Câu 2: Câu 2, 30% đúng, cần ôn lại. Xem chi tiết câu 2',
    ])
    expect(stations[1]).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Về đích 90%')).toBeInTheDocument()

    stations[0].focus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onSelect).toHaveBeenNthCalledWith(1, 'q1', stations[0])
    expect(onSelect).toHaveBeenCalledTimes(2)
  })
})
