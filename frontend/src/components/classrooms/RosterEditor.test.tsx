import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../../api/classroomsApi'
import RosterEditor from './RosterEditor'

vi.mock('../../api/classroomsApi')

function renderEditor() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(<QueryClientProvider client={client}><RosterEditor classroomId="c1" className="1A" /></QueryClientProvider>)
}

describe('RosterEditor', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(api.fetchClassroomStudents).mockResolvedValue([{ studentId: 's1', displayName: 'An' }, { studentId: 's2', displayName: 'Bình' }])
  })

  it('hiện danh sách hiện có, mỗi em một dòng', async () => {
    renderEditor()

    expect(await screen.findByDisplayValue(/An\s+Bình/)).toBeInTheDocument()
  })

  it('giữ studentId của tên cũ (không phân biệt hoa thường) và để trống id cho tên mới', async () => {
    vi.mocked(api.replaceClassroomStudents).mockResolvedValue([])
    const user = userEvent.setup()
    renderEditor()
    const box = await screen.findByLabelText(/Danh sách học sinh lớp 1A/)
    await screen.findByDisplayValue(/An/)

    await user.clear(box)
    await user.type(box, 'an{Enter}Cúc')
    await user.click(screen.getByRole('button', { name: 'Lưu danh sách' }))

    await waitFor(() => expect(api.replaceClassroomStudents).toHaveBeenCalledWith('c1', [
      { studentId: 's1', displayName: 'an' },
      { studentId: undefined, displayName: 'Cúc' },
    ]))
  })

  it('báo tên trùng (không phân biệt hoa thường) và không cho lưu', async () => {
    const user = userEvent.setup()
    renderEditor()
    const box = await screen.findByLabelText(/Danh sách học sinh lớp 1A/)
    await screen.findByDisplayValue(/An/)

    await user.clear(box)
    await user.type(box, 'An{Enter}an')

    expect(screen.getByText(/Tên "an" bị trùng/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu danh sách' })).toBeDisabled()
  })

  it('nhận đúng 30 ký tự, báo lỗi và không cho lưu từ ký tự thứ 31', async () => {
    const user = userEvent.setup()
    renderEditor()
    const box = await screen.findByLabelText(/Danh sách học sinh lớp 1A/)
    await screen.findByDisplayValue(/An/)

    await user.clear(box)
    await user.type(box, 'a'.repeat(30))
    expect(screen.queryByText(/dài quá/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu danh sách' })).toBeEnabled()

    await user.type(box, 'a')

    expect(screen.getByText(/dài quá 30 ký tự/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu danh sách' })).toBeDisabled()
  })
})
