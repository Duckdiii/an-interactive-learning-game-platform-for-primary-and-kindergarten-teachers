import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sendFeedback } from '../api/feedbackApi'
import { renderWithProviders } from '../test/renderWithApp'
import SendFeedbackPage from './SendFeedbackPage'

vi.mock('../api/feedbackApi', () => ({ sendFeedback: vi.fn() }))

describe('Trang Gửi góp ý', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('keeps the form and request ID after a failed submission, then confirms receipt', async () => {
    const user = userEvent.setup()
    const send = vi.mocked(sendFeedback)
    send.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined)
    renderWithProviders(<SendFeedbackPage />)

    const button = screen.getByRole('button', { name: 'Gửi góp ý' })
    expect(button).toBeDisabled()
    await user.click(screen.getByRole('button', { name: /Báo lỗi/ }))
    await user.type(screen.getByRole('textbox', { name: 'Nội dung' }), 'Không lưu được trò chơi')
    await user.click(screen.getByRole('button', { name: '2 sao' }))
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

  it('ghi nhận đầy đủ khu vực, điểm chọn nhanh, chèn mẫu lỗi và hiện lịch sử vừa gửi trong phiên', async () => {
    const user = userEvent.setup()
    const send = vi.mocked(sendFeedback)
    send.mockResolvedValueOnce(undefined)
    renderWithProviders(<SendFeedbackPage />)

    await user.click(screen.getByRole('button', { name: /Báo lỗi/ }))
    await user.click(screen.getByRole('button', { name: 'Tạo game AI' }))
    await user.click(screen.getByRole('button', { name: /Lỗi hiển thị/ }))
    await user.click(screen.getByRole('button', { name: '+ Mẫu mô tả lỗi' }))
    await user.click(screen.getByRole('button', { name: '5 sao' }))
    expect(screen.getByText('Tuyệt vời!')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Gửi góp ý' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Đã nhận góp ý của bạn.')
    expect(send).toHaveBeenCalledTimes(1)
    expect(send.mock.calls[0][0]).toMatchObject({
      category: 'BUG',
      rating: 5,
      message: expect.stringContaining('[Khu vực: Tạo game AI] [Điểm ghi nhận: Lỗi hiển thị]'),
    })
    expect(screen.getByRole('heading', { name: 'Vừa gửi trong phiên này' })).toBeInTheDocument()
    expect(screen.getByText('Khu vực: Tạo game AI')).toBeInTheDocument()
  })
})
