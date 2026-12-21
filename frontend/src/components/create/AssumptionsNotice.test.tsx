import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import AssumptionsNotice from './AssumptionsNotice'

describe('AssumptionsNotice', () => {
  it('không có điều tự đoán thì không hiện gì', () => {
    const { container } = render(<AssumptionsNotice assumptions={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('hiện nhãn kèm số điều tự đoán, nội dung nằm trong phần mở ra', () => {
    render(<AssumptionsNotice assumptions={['Phạm vi số từ 1 đến 20', 'Số lượng câu hỏi là 5 câu']} />)
    const summary = screen.getByText('AI tự đoán').closest('summary')
    expect(summary).toHaveTextContent('2')
    expect(summary?.closest('details')).toContainElement(screen.getByText('Số lượng câu hỏi là 5 câu'))
    expect(summary?.closest('details')).not.toHaveAttribute('open')
  })
})
