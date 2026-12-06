import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import AssistantDrawer, { AssistantLauncher } from './AssistantDrawer'

function Harness() {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')

  return (
    <>
      <AssistantLauncher id="launcher" open={open} onOpen={() => setOpen(true)} />
      <AssistantDrawer open={open} returnFocusId="launcher" onClose={() => setOpen(false)}>
        <input aria-label="Tin nhắn" value={typed} onChange={(event) => setTyped(event.target.value)} />
      </AssistantDrawer>
    </>
  )
}

describe('AssistantDrawer', () => {
  it('mở thì tiêu điểm vào tiêu đề; Esc đóng, trả tiêu điểm về nút mở và giữ nguyên chữ đã gõ', async () => {
    const user = userEvent.setup()

    render(<Harness />)
    const launcher = screen.getByRole('button', { name: /Nhờ trợ lý sửa/ })

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    await user.click(launcher)
    expect(launcher).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('heading', { name: 'Nhờ trợ lý sửa' })).toHaveFocus()

    await user.type(screen.getByRole('textbox', { name: 'Tin nhắn' }), 'dễ hơn')
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
    expect(launcher).toHaveFocus()

    await user.click(launcher)
    expect(screen.getByRole('textbox', { name: 'Tin nhắn' })).toHaveValue('dễ hơn')
    await user.click(screen.getByRole('button', { name: 'Đóng ngăn trợ lý' }))
    expect(launcher).toHaveFocus()
  })
})
