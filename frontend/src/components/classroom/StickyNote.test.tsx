import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import StickyNote from './StickyNote'

describe('StickyNote', () => {
  it('hiện chữ loại (không chỉ dựa vào màu), tiêu đề và nội dung; tắt nghiêng khi giảm chuyển động', () => {
    render(
      <ul>
        <StickyNote tone="pink" label="Cần ôn" title="Câu CHỊ">
          <a href="/x">Tạo game ôn tập</a>
        </StickyNote>
      </ul>,
    )
    const note = screen.getByRole('listitem')

    expect(note).toHaveTextContent('Cần ôn')
    expect(note).toHaveTextContent('Câu CHỊ')
    expect(screen.getByRole('link', { name: 'Tạo game ôn tập' })).toBeInTheDocument()
    expect(note.className).toContain('motion-reduce:rotate-0')
    expect(note.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })
})
