import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import UnderstandingCard from '../components/create/UnderstandingCard'
import { viText } from '../constants/viText'
import { HonorificContext } from '../context/HonorificContext'
import { addressed } from '../utils/addressed'

describe('xưng hô theo giới tính giáo viên', () => {
  it('đổi chữ "cô" đứng riêng, giữ hoa thường và không đụng từ khác', () => {
    expect(addressed('Cô chọn lại, AI hiểu ý cô. Công thức, cố gắng.', 'thầy'))
      .toBe('Thầy chọn lại, AI hiểu ý thầy. Công thức, cố gắng.')
    expect(addressed({ you: 'Cô', list: [{ title: 'của cô' }], n: 1 }, 'thầy cô'))
      .toEqual({ you: 'Thầy cô', list: [{ title: 'của thầy cô' }], n: 1 })
  })

  it('đổi cả cụm "thầy/cô", áp hai lần không lặp chữ, không đụng "cô giáo"', () => {
    expect(addressed('Thầy/cô thử lại, của thầy/cô.', 'thầy')).toBe('Thầy thử lại, của thầy.')
    expect(addressed(addressed('Cô thử lại nhé', 'thầy cô'), 'thầy cô')).toBe('Thầy cô thử lại nhé')
    expect(addressed('Chủ đề "Cô giáo của em"', 'thầy')).toBe('Chủ đề "Cô giáo của em"')
  })

  it('thẻ "AI hiểu ý" xưng theo hồ sơ', () => {
    render(
      <HonorificContext.Provider value="thầy">
        <UnderstandingCard understanding={null} awaitingAnswer={false} pending={false} onChange={() => {}} onConfirm={() => {}} />
      </HonorificContext.Provider>,
    )
    expect(screen.getByText(addressed(viText.chat.card.title, 'thầy'))).toBeInTheDocument()
  })
})
