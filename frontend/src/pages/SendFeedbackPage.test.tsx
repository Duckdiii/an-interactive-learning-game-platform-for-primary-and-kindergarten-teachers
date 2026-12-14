import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { sendFeedback } from '../api/feedbackApi'
import { renderWithProviders } from '../test/renderWithApp'
import SendFeedbackPage from './SendFeedbackPage'

vi.mock('../api/feedbackApi', () => ({ sendFeedback: vi.fn() }))

it('keeps the form and request ID after a failed submission, then confirms receipt', async () => {
  const user = userEvent.setup()
  const send = vi.mocked(sendFeedback)
  send.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined)
  renderWithProviders(<SendFeedbackPage />)

  const button = screen.getByRole('button', { name: 'Gửi góp ý' })
  expect(button).toBeDisabled()
  await user.selectOptions(screen.getByLabelText('Loại góp ý'), 'BUG')
  await user.type(screen.getByRole('textbox', { name: 'Nội dung' }), 'Không lưu được trò chơi')
  await user.selectOptions(screen.getByLabelText('Đánh giá trải nghiệm (tùy chọn)'), '2')
  await user.click(button)
  expect(await screen.findByRole('alert')).toHaveTextContent('Chưa gửi được góp ý')
  expect(screen.getByRole('textbox', { name: 'Nội dung' })).toHaveValue('Không lưu được trò chơi')
  await user.click(button)
  expect(await screen.findByRole('status')).toHaveTextContent('Đã nhận góp ý')
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Nội dung' })).toHaveValue(''))
  expect(send).toHaveBeenCalledTimes(2)
  expect(send.mock.calls[0][0]).toMatchObject({ category: 'BUG', rating: 2, message: 'Không lưu được trò chơi' })
  expect(send.mock.calls[1][0]).toEqual(send.mock.calls[0][0])
})
