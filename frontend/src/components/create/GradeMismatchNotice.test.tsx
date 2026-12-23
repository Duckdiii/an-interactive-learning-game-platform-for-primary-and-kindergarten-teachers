import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import GradeMismatchNotice from './GradeMismatchNotice'

describe('GradeMismatchNotice', () => {
  it.each([
    ['ý tưởng không nhắc lớp', '', 'GRADE_2'],
    ['chưa có lớp đang đặt', 'GRADE_1', ''],
    ['hai lớp trùng nhau', 'GRADE_1', 'GRADE_1'],
  ])('không hiện khi %s', (_name, ideaGrade, currentGrade) => {
    const { container } = render(<GradeMismatchNotice ideaGrade={ideaGrade} currentGrade={currentGrade} onUseIdeaGrade={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('lệch lớp thì nêu cả hai lớp và nút đổi sang lớp trong ý tưởng', async () => {
    const onUse = vi.fn()
    render(<GradeMismatchNotice ideaGrade="GRADE_1" currentGrade="GRADE_2" onUseIdeaGrade={onUse} />)
    expect(screen.getByRole('status')).toHaveTextContent('Lớp 1')
    expect(screen.getByRole('status')).toHaveTextContent('Lớp 2')
    await userEvent.click(screen.getByRole('button', { name: /Đổi sang Lớp 1/ }))
    expect(onUse).toHaveBeenCalledTimes(1)
  })
})
