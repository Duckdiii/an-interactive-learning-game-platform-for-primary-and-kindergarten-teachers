import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { setContentField } from '../../components/editor/forms/memoryEditing'
import type { MemoryCardQuestion } from '../../types/game-dsl.types'
import { validateQuestion } from '../../utils/gameValidation'
import { PROFILES } from '../profile/profiles'
import MemoryCardPlayable from './MemoryCardPlayable'

vi.mock('../../games/common/sound', () => ({ playSound: vi.fn() }))

const question: MemoryCardQuestion = {
  id: 'q1',
  timeLimitSeconds: 30,
  points: 10,
  pairs: [{ pairId: 'p1', content: { text: '3 + 4' }, match: { text: '7' } }],
}

const twoPairs = (second: string): MemoryCardQuestion => ({
  ...question,
  pairs: [...question.pairs, { pairId: 'p2', content: { text: '5 + 2' }, match: { text: second } }],
})

describe('thẻ lật hai mặt khác nhau', () => {
  it('lật phép tính và kết quả thì tính là một cặp', async () => {
    const onSubmit = vi.fn().mockResolvedValue({ status: 'CORRECT', isCorrect: true, pointsEarned: 10, totalScore: 10 })
    render(<MemoryCardPlayable question={question} profile={PROFILES.be} onSubmit={onSubmit} />)

    screen.getAllByRole('button').forEach((card) => fireEvent.click(card))

    expect(screen.getByText('3 + 4')).toBeInTheDocument()
    expect(screen.getByText('7')).toBeInTheDocument()
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ matchedPairIds: ['p1'], flips: 2, wrongPairs: [] }))
  })

  it('mặt chữ không tự đoán thêm hình; mặt không có hình lẫn chữ hiện mô tả', () => {
    const { container } = render(<MemoryCardPlayable profile={PROFILES.be} onSubmit={vi.fn()}
      question={{ ...question, pairs: [{ pairId: 'p1', content: { text: 'cat' }, match: { visualPrompt: 'zzz qqq' } }] }} />)

    screen.getAllByRole('button').forEach((card) => fireEvent.click(card))

    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('zzz qqq')).toBeInTheDocument()
  })

  it('cặp chữ hoa và chữ thường không bị báo trùng', () => {
    const letters: MemoryCardQuestion = { ...question, pairs: [
      { pairId: 'p1', content: { text: 'A' }, match: { text: 'a' } },
      { pairId: 'p2', content: { text: 'B' }, match: { text: 'b' } },
    ] }

    expect(validateQuestion('MEMORY_CARD', letters, 0, 'save')).toEqual([])
  })

  it('một mặt thẻ nằm ở hai cặp thì báo trùng', () => {
    const duplicated = (q: MemoryCardQuestion) =>
      validateQuestion('MEMORY_CARD', q, 0, 'save').some((issue) => issue.code === 'duplicate')

    expect(duplicated(twoPairs('7'))).toBe(true)
    expect(duplicated(twoPairs('8'))).toBe(false)
  })

  it('xóa hết mặt thứ hai thì cặp trở lại hai thẻ giống nhau', () => {
    const added = setContentField(twoPairs('8'), 0, 'text', 'bảy', 'match')

    expect(added.pairs[0].match).toEqual({ text: 'bảy' })
    expect(setContentField(added, 0, 'text', ' ', 'match').pairs[0]).not.toHaveProperty('match')
  })
})
