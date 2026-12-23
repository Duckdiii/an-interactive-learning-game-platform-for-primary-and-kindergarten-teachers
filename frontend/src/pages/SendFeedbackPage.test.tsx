import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sendFeedback } from '../api/feedbackApi'
import { uploadMedia } from '../services/mediaService'
import { renderWithProviders } from '../test/renderWithApp'
import SendFeedbackPage from './SendFeedbackPage'

vi.mock('../api/feedbackApi', () => ({ sendFeedback: vi.fn() }))
vi.mock('../services/mediaService', () => ({ uploadMedia: vi.fn() }))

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

  it('tải ảnh đính kèm một lần rồi gửi đường dẫn, kể cả khi phải gửi lại', async () => {
    const user = userEvent.setup()
    const send = vi.mocked(sendFeedback)
    const upload = vi.mocked(uploadMedia)
    upload.mockResolvedValue({ mediaUrl: '/media/uploads/a.png', mediaType: 'IMAGE' })
    send.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined)
    URL.createObjectURL = vi.fn(() => 'blob:anh')
    URL.revokeObjectURL = vi.fn()
    renderWithProviders(<SendFeedbackPage />)

    await user.type(screen.getByRole('textbox', { name: 'Nội dung' }), 'Màn hình bị lỗi')
    const png = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], 'loi.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText('+ Thêm ảnh'), png)
    expect(await screen.findByRole('img', { name: /loi.png/ })).toBeInTheDocument()

    await user.click(screen.getByRole('checkbox', { name: 'Tôi là giáo viên' }))
    await user.click(screen.getByRole('button', { name: 'Gửi góp ý' }))
    await screen.findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Gửi góp ý' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Đã nhận góp ý')
    expect(upload).toHaveBeenCalledTimes(1)
    expect(send.mock.calls[0][0].imageUrls).toEqual(['/media/uploads/a.png'])
    expect(send.mock.calls[0][0].fromTeacher).toBe(true)
    expect(send.mock.calls[1][0]).toEqual(send.mock.calls[0][0])
    expect(screen.queryByRole('img', { name: /loi.png/ })).not.toBeInTheDocument()
  })

  it('chỉ giữ tối đa 3 ảnh và bỏ tệp không phải ảnh', async () => {
    const user = userEvent.setup({ applyAccept: false })
    URL.createObjectURL = vi.fn(() => `blob:${Math.random()}`)
    URL.revokeObjectURL = vi.fn()
    renderWithProviders(<SendFeedbackPage />)
    const png = (name: string) => new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], name, { type: 'image/png' })

    await user.upload(screen.getByLabelText('+ Thêm ảnh'), new File(['abc'], 'a.txt', { type: 'text/plain' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Chỉ nhận ảnh')
    expect(screen.queryByRole('img', { name: /Ảnh đính kèm/ })).not.toBeInTheDocument()

    await user.upload(screen.getByLabelText('+ Thêm ảnh'), ['1', '2', '3', '4'].map((n) => png(`${n}.png`)))
    expect(await screen.findByRole('alert')).toHaveTextContent('tối đa 3 ảnh')
    expect(screen.getAllByRole('img', { name: /Ảnh đính kèm/ })).toHaveLength(3)
    expect(screen.queryByLabelText('+ Thêm ảnh')).not.toBeInTheDocument()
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
