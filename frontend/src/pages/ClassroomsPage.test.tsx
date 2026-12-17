import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createClassroom, deleteClassroom, fetchClassrooms, updateClassroom } from '../api/classroomsApi'
import { loginAsTeacher, renderWithProviders } from '../test/renderWithApp'
import ClassroomsPage from './ClassroomsPage'

vi.mock('../api/classroomsApi', () => ({ fetchClassrooms: vi.fn(), createClassroom: vi.fn(), deleteClassroom: vi.fn(), updateClassroom: vi.fn() }))

const mockedFetch = vi.mocked(fetchClassrooms)
const mockedCreate = vi.mocked(createClassroom)
const mockedDelete = vi.mocked(deleteClassroom)
const optional = () => screen.getByText('Thông tin bổ sung')
const addDialog = () => screen.getByRole('dialog', { name: 'Thêm lớp mới' })
const addSubmit = () => within(addDialog()).getByRole('button', { name: 'Thêm lớp' })
const openAdd = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Thêm lớp' }))

const CLASS_1A = { classroomId: 'c1', className: 'Lớp 1A', schoolYear: '2026-2027', schoolName: 'Trường Hoa Mai' }

function apiError(status: number, code: string, details?: Record<string, string>) {
  const error = new AxiosError('boom', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    data: { success: false, error: { code, message: 'x', details } },
  } as never)

  return error
}

describe('Trang Lớp học', () => {
  beforeEach(() => {
    loginAsTeacher()
    mockedFetch.mockResolvedValue([CLASS_1A])
  })
  afterEach(() => vi.clearAllMocks())

  it('liệt kê các lớp của cô, kèm năm học và trường', async () => {
    renderWithProviders(<ClassroomsPage />)

    const list = await screen.findByRole('list', { name: 'Danh sách lớp' })
    expect(within(list).getByText('Lớp 1A')).toBeInTheDocument()
    expect(within(list).getByText('2026-2027 · Trường Hoa Mai')).toBeInTheDocument()
  })

  it('chưa có lớp thì báo trống', async () => {
    const user = userEvent.setup()
    mockedFetch.mockResolvedValue([])
    renderWithProviders(<ClassroomsPage />)

    expect(await screen.findByText('Cô chưa khai báo lớp nào')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const add = screen.getByRole('button', { name: 'Thêm lớp đầu tiên' })
    await user.click(add)
    const name = within(addDialog()).getByRole('textbox', { name: /Tên lớp/ })
    expect(name).toHaveFocus()
    await user.tab({ shift: true })
    expect(optional().closest('summary')).toHaveFocus()
    await user.tab()
    expect(name).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(add).toHaveFocus()
  })

  it('lỗi tải danh sách hiện thông báo và nút Thử lại', async () => {
    mockedFetch.mockRejectedValue(new Error('boom'))
    renderWithProviders(<ClassroomsPage />)

    const alert = await screen.findByRole('alert', {}, { timeout: 4000 })
    expect(within(alert).getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  })

  it('thiếu tên lớp thì báo ở ô tên và không gửi lên máy chủ', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ClassroomsPage />)
    await screen.findByText('Lớp 1A')
    await openAdd(user)

    await user.click(addSubmit())

    expect(screen.getByText('Cô nhập tên lớp nhé.')).toBeInTheDocument()
    expect(screen.getByLabelText(/Tên lớp/)).toHaveFocus()
    expect(mockedCreate).not.toHaveBeenCalled()
  })

  it('chỉ cần tên lớp, nút Thêm lớp đứng trước phần tùy chọn đang thu gọn', async () => {
    const user = userEvent.setup()
    mockedCreate.mockResolvedValue({ classroomId: 'c2', className: 'Lớp 1B' })
    renderWithProviders(<ClassroomsPage />)
    await screen.findByText('Lớp 1A')
    await openAdd(user)
    const submit = addSubmit()
    expect(submit.compareDocumentPosition(optional()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByLabelText('Năm học')).not.toBeVisible()

    await user.type(screen.getByLabelText(/Tên lớp/), 'Lớp 1B')
    await user.click(submit)

    expect(await screen.findByText('Đã lưu lớp học.')).toBeInTheDocument()
    expect(mockedCreate).toHaveBeenCalledWith({ className: 'Lớp 1B', schoolYear: '', schoolName: '' })
  })

  it('giữ giá trị tùy chọn qua mở/đóng và gửi cùng tên lớp khi phần đó đang đóng', async () => {
    const user = userEvent.setup()
    mockedCreate.mockResolvedValue({ classroomId: 'c2', className: 'Lớp 1B' })
    renderWithProviders(<ClassroomsPage />)
    await screen.findByText('Lớp 1A')
    await openAdd(user)

    await user.type(screen.getByLabelText(/Tên lớp/), 'Lớp 1B')
    await user.click(optional())
    await user.type(screen.getByLabelText('Năm học'), '2026-2027')
    await user.click(optional())
    expect(screen.getByLabelText('Năm học')).not.toBeVisible()
    await user.click(optional())
    expect(screen.getByLabelText('Năm học')).toHaveValue('2026-2027')
    await user.click(optional())
    await user.click(addSubmit())

    await waitFor(() =>
      expect(mockedCreate).toHaveBeenCalledWith({ className: 'Lớp 1B', schoolYear: '2026-2027', schoolName: '' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockedFetch.mock.calls.length).toBeGreaterThan(1)
  })

  it('sĩ số sai khi phần bổ sung đang đóng thì tự mở và đưa tiêu điểm tới ô lỗi', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ClassroomsPage />)
    await screen.findByText('Lớp 1A')
    await openAdd(user)
    await user.type(screen.getByLabelText(/Tên lớp/), 'Lớp 1B')
    await user.click(optional())
    const count = screen.getByLabelText('Sĩ số')
    await user.type(count, '201')
    await user.click(optional())
    await user.click(addSubmit())

    expect(count).toBeVisible()
    expect(count).toHaveFocus()
    expect(count).toHaveAccessibleDescription('Sĩ số phải từ 1 đến 200.')
    expect(mockedCreate).not.toHaveBeenCalled()
  })

  it('lỗi lưu ở trường tùy chọn tự mở phần bổ sung và giữ dữ liệu', async () => {
    const user = userEvent.setup()
    mockedCreate.mockRejectedValueOnce(apiError(400, 'VALIDATION_ERROR', { 'learningProfile.knowledgeScope': 'Cô kiểm tra lại phạm vi kiến thức.' }))
    renderWithProviders(<ClassroomsPage />)
    await screen.findByText('Lớp 1A')
    await openAdd(user)
    await user.type(screen.getByLabelText(/Tên lớp/), 'Lớp 1B')
    await user.click(optional())
    const scope = screen.getByLabelText('Phạm vi kiến thức đã học')
    await user.type(scope, 'Đếm đến 10')
    await user.click(optional())
    await user.click(addSubmit())

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(scope).toBeVisible()
    expect(scope).toHaveAccessibleDescription('Cô kiểm tra lại phạm vi kiến thức.')
    expect(scope).toHaveValue('Đếm đến 10')
  })

  it('nội dung không an toàn (422) hiện đúng câu của SRS và mở lại ô tùy chọn đã điền', async () => {
    const user = userEvent.setup()
    mockedCreate.mockRejectedValue(apiError(422, 'UNSAFE_CONTENT'))
    renderWithProviders(<ClassroomsPage />)
    await screen.findByText('Lớp 1A')
    await openAdd(user)

    await user.type(screen.getByLabelText(/Tên lớp/), 'xyz')
    await user.click(optional())
    const school = screen.getByLabelText('Trường')
    await user.type(school, 'Nội dung mẫu')
    await user.click(optional())
    await user.click(addSubmit())

    expect(
      await screen.findByText('Nội dung chưa đạt chuẩn an toàn dành cho học sinh. Vui lòng điều chỉnh lại.'),
    ).toBeInTheDocument()
    expect(school).toBeVisible()
    expect(school).toHaveValue('Nội dung mẫu')
  })

  it('sửa lớp, giữ dữ liệu khi lưu thất bại và gửi đúng hồ sơ lớp khi thử lại', async () => {
    const user = userEvent.setup()
    vi.mocked(updateClassroom)
      .mockRejectedValueOnce(new Error('Lỗi máy chủ'))
      .mockResolvedValueOnce(CLASS_1A)
    renderWithProviders(<ClassroomsPage />)

    await user.click(await screen.findByLabelText('Thao tác khác cho Lớp 1A'))
    await user.click(screen.getByRole('button', { name: 'Sửa lớp Lớp 1A' }))
    expect(screen.getByLabelText(/Tên lớp/)).toHaveValue('Lớp 1A')
    await user.click(optional())
    expect(screen.getByLabelText('Trường')).toHaveValue('Trường Hoa Mai')
    await user.selectOptions(screen.getByLabelText('Khối lớp'), 'GRADE_1')
    await user.type(screen.getByLabelText('Sĩ số'), '24')
    await user.type(screen.getByLabelText('Phạm vi kiến thức đã học'), 'Đếm đến 10')
    await user.click(screen.getByRole('button', { name: 'Lưu lớp' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('chưa lưu được lớp')
    expect(screen.getByLabelText('Sĩ số')).toHaveValue(24)
    expect(screen.getByLabelText('Phạm vi kiến thức đã học')).toHaveValue('Đếm đến 10')
    await user.click(screen.getByRole('button', { name: 'Lưu lớp' }))
    expect(await screen.findByText('Đã lưu lớp học.')).toBeInTheDocument()
    expect(updateClassroom).toHaveBeenLastCalledWith('c1', expect.objectContaining({
      learningProfile: expect.objectContaining({ gradeLevel: 'GRADE_1', studentCount: 24, knowledgeScope: 'Đếm đến 10' }),
    }))
  })

  it('xóa lớp phải xác nhận, có thể giữ lại, xác nhận thì gọi xóa', async () => {
    const user = userEvent.setup()
    mockedDelete.mockResolvedValue(undefined)
    renderWithProviders(<ClassroomsPage />)
    await screen.findByText('Lớp 1A')

    await user.click(screen.getByLabelText('Thao tác khác cho Lớp 1A'))
    await user.click(screen.getByRole('button', { name: 'Xóa lớp Lớp 1A' }))
    expect(screen.getByText(/không bị ảnh hưởng/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Giữ lại' }))
    expect(mockedDelete).not.toHaveBeenCalled()

    await user.click(screen.getByLabelText('Thao tác khác cho Lớp 1A'))
    await user.click(screen.getByRole('button', { name: 'Xóa lớp Lớp 1A' }))
    await user.click(screen.getByRole('button', { name: 'Xác nhận xóa' }))

    await waitFor(() => expect(mockedDelete).toHaveBeenCalledWith('c1'))
  })
})
