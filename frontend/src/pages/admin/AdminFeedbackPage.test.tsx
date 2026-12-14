import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { listFeedback, updateFeedbackStatus } from '../../api/feedbackApi'
import { renderWithProviders } from '../../test/renderWithApp'
import AdminFeedbackPage from './AdminFeedbackPage'

vi.mock('../../api/feedbackApi', () => ({ listFeedback: vi.fn(), updateFeedbackStatus: vi.fn() }))

it('loads the selected filters and saves a feedback status', async () => {
  const user = userEvent.setup()
  const list = vi.mocked(listFeedback)
  list.mockResolvedValue({
    page: 0, size: 20, totalPages: 1, totalItems: 1,
    items: [{ id: 'item-1', category: 'BUG', rating: null, message: 'Không lưu được',
      status: 'NEW', createdAt: '2026-12-14T00:00:00Z' }],
  })
  vi.mocked(updateFeedbackStatus).mockResolvedValue(undefined)
  renderWithProviders(<AdminFeedbackPage />)

  expect(await screen.findByText('Không lưu được')).toBeVisible()
  await user.selectOptions(screen.getByLabelText('Loại góp ý'), 'BUG')
  await user.selectOptions(screen.getByLabelText('Lọc theo trạng thái'), 'NEW')
  await waitFor(() => expect(list).toHaveBeenLastCalledWith('BUG', 'NEW', 0))
  await user.selectOptions(await screen.findByLabelText('Trạng thái xử lý'), 'RESOLVED')
  await waitFor(() => expect(updateFeedbackStatus).toHaveBeenCalledWith('item-1', 'RESOLVED'))
  expect(await screen.findByText('Đã cập nhật trạng thái.')).toBeVisible()
})
