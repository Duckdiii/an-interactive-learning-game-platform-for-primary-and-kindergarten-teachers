import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchClassrooms } from '../api/classroomsApi'
import {
  fetchSavedSuggestions, fetchTeacherProfile, forgetSuggestion, rememberSuggestion, resetTeacherProfile, saveTeacherProfile,
} from '../api/teacherProfileApi'
import { loginAsTeacher, renderWithProviders } from '../test/renderWithApp'
import TeacherProfilePage from './TeacherProfilePage'

vi.mock('../api/classroomsApi', () => ({
  fetchClassrooms: vi.fn(), createClassroom: vi.fn(), deleteClassroom: vi.fn(), updateClassroom: vi.fn(),
}))
vi.mock('../api/teacherProfileApi')

const registered = { school: 'Trường Hoa Mai', textbook: null, voice: null, subject: null, gradeLevel: null }
const saved = { ...registered, textbook: 'Cánh diều', subject: 'MATH' }

beforeEach(() => {
  vi.resetAllMocks()
  loginAsTeacher()
  vi.mocked(fetchClassrooms).mockResolvedValue([])
  vi.mocked(fetchTeacherProfile).mockResolvedValue(registered)
  vi.mocked(fetchSavedSuggestions).mockResolvedValue([])
})

describe('Hồ sơ của tôi', () => {
  it('điền sẵn trường đăng ký, giữ bản nhập khi lỗi và cho lưu lại', async () => {
    const user = userEvent.setup()
    vi.mocked(fetchTeacherProfile).mockResolvedValue({ ...registered, textbook: saved.textbook })
    vi.mocked(saveTeacherProfile).mockRejectedValueOnce(new Error('Lỗi lưu')).mockResolvedValueOnce(saved)
    renderWithProviders(<TeacherProfilePage />)

    await user.click(screen.getByRole('tab', { name: 'Thông tin giảng dạy' }))
    const region = await screen.findByRole('region', { name: 'Thông tin giảng dạy' })
    expect(within(region).getByLabelText('Trường')).toHaveValue(registered.school)
    expect(within(region).queryByLabelText('Bộ sách giáo khoa')).not.toBeInTheDocument()
    await user.selectOptions(within(region).getByLabelText('Môn đang dạy'), 'MATH')
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('chưa lưu được hồ sơ')
    expect(within(region).getByLabelText('Môn đang dạy')).toHaveValue('MATH')
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))

    expect(await screen.findByText('Đã lưu hồ sơ.')).toBeInTheDocument()
    expect(saveTeacherProfile).toHaveBeenLastCalledWith(saved)
  })

  it('hiển thị giới tính đã lưu và cho đổi hoặc bỏ chọn độc lập với giọng đọc', async () => {
    const user = userEvent.setup()
    const profile = { ...registered, voice: 'MALE', gender: 'FEMALE' } as const
    vi.mocked(fetchTeacherProfile).mockResolvedValue(profile)
    vi.mocked(saveTeacherProfile)
      .mockResolvedValueOnce({ ...profile, gender: 'PREFER_NOT_TO_SAY' })
      .mockResolvedValueOnce({ ...profile, gender: null })
    renderWithProviders(<TeacherProfilePage />)

    const select = await screen.findByRole('combobox', { name: 'Giới tính (không bắt buộc)' })
    expect(select).toHaveValue('FEMALE')
    await user.selectOptions(select, 'PREFER_NOT_TO_SAY')
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))
    await waitFor(() => expect(select).not.toBeDisabled())
    expect(saveTeacherProfile).toHaveBeenLastCalledWith({ ...profile, gender: 'PREFER_NOT_TO_SAY' })
    expect(select).toHaveValue('PREFER_NOT_TO_SAY')

    await user.selectOptions(select, 'UNSPECIFIED')
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))
    await waitFor(() => expect(select).not.toBeDisabled())
    expect(saveTeacherProfile).toHaveBeenLastCalledWith({ ...profile, gender: 'UNSPECIFIED' })
    expect(select).toHaveValue('UNSPECIFIED')
    await user.click(screen.getByRole('tab', { name: 'Thông tin giảng dạy' }))
    expect(screen.getByLabelText('Giọng đọc mặc định')).toHaveValue('MALE')
  })

  it('chuyển tab bằng bàn phím và lưu tên, việc gỡ ảnh cùng dữ liệu giảng dạy', async () => {
    const user = userEvent.setup()
    const profile = { ...registered, fullName: 'Nguyễn Thị Lan', avatar: 'data:image/jpeg;base64,AA==' }
    vi.mocked(fetchTeacherProfile).mockResolvedValue(profile)
    vi.mocked(saveTeacherProfile).mockResolvedValue({ ...profile, fullName: 'Nguyễn Thị Minh', avatar: null, subject: 'MATH' })
    renderWithProviders(<TeacherProfilePage />)

    const personalTab = screen.getByRole('tab', { name: 'Thông tin cá nhân' })
    expect(personalTab).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByRole('tabpanel', { name: 'Lớp học' })).not.toBeInTheDocument()
    const name = await screen.findByRole('textbox', { name: 'Họ và tên' })
    expect(screen.getByRole('textbox', { name: 'Email đăng nhập' })).toHaveAttribute('readonly')
    expect(screen.getByRole('img', { name: 'Ảnh đại diện' })).toBeVisible()
    await user.clear(name)
    await user.type(name, 'Nguyễn Thị Minh')
    await user.click(screen.getByRole('button', { name: 'Gỡ ảnh' }))

    personalTab.focus()
    await user.keyboard('{ArrowRight}')
    const teachingTab = screen.getByRole('tab', { name: 'Thông tin giảng dạy' })
    expect(teachingTab).toHaveFocus()
    expect(teachingTab).toHaveAttribute('aria-selected', 'true')
    await user.selectOptions(screen.getByLabelText('Môn đang dạy'), 'MATH')
    await user.click(screen.getByRole('tab', { name: 'Lớp học' }))
    expect(screen.getByRole('tabpanel', { name: 'Lớp học' })).toBeVisible()
    await user.click(personalTab)
    expect(name).toHaveValue('Nguyễn Thị Minh')
    expect(screen.queryByRole('img', { name: 'Ảnh đại diện' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))
    expect(await screen.findByText('Đã lưu hồ sơ.')).toBeInTheDocument()
    expect(saveTeacherProfile).toHaveBeenLastCalledWith({
      ...registered, fullName: 'Nguyễn Thị Minh', avatar: '', subject: 'MATH',
    })
  })

  it('mở đúng tab và giữ dữ liệu khi API báo lỗi họ tên', async () => {
    const user = userEvent.setup()
    const errorText = 'Họ tên chưa phù hợp. Vui lòng kiểm tra lại.'
    vi.mocked(saveTeacherProfile).mockRejectedValueOnce(Object.assign(new AxiosError('Họ tên không hợp lệ'), {
      response: { status: 422, data: { error: {
        code: 'UNSAFE_CONTENT', message: errorText, details: { fullName: errorText },
      } } },
    }))
    renderWithProviders(<TeacherProfilePage />)

    const name = await screen.findByRole('textbox', { name: 'Họ và tên' })
    await user.clear(name)
    await user.type(name, 'Tên đang nhập')
    await user.click(screen.getByRole('tab', { name: 'Thông tin giảng dạy' }))
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))

    expect(await screen.findByText(errorText)).toBeVisible()
    expect(name).toHaveValue('Tên đang nhập')
    expect(name).toHaveFocus()
  })

  it('ghi nhớ, xóa một gợi ý hoặc tất cả, rồi xác nhận xóa hồ sơ', async () => {
    const user = userEvent.setup()
    const first = { id: 's1', topic: 'Phép cộng' }
    const second = { id: 's2', topic: 'Hình tròn' }
    let suggestions = [first]
    vi.mocked(fetchSavedSuggestions).mockImplementation(async () => suggestions)
    vi.mocked(rememberSuggestion).mockImplementation(async () => { suggestions = [first, second] })
    vi.mocked(forgetSuggestion).mockImplementation(async (id) => {
      suggestions = id === null ? [] : suggestions.filter((item) => item.id !== id)
    })
    vi.mocked(fetchTeacherProfile).mockResolvedValueOnce(saved)
    vi.mocked(resetTeacherProfile).mockResolvedValue(undefined)
    renderWithProviders(<TeacherProfilePage />)

    await user.click(screen.getByRole('tab', { name: 'Chủ đề đã lưu' }))
    const region = await screen.findByRole('region', { name: 'Chủ đề đã lưu' })
    await user.type(within(region).getByLabelText('Chủ đề muốn ghi nhớ'), second.topic)
    await user.click(within(region).getByRole('button', { name: 'Ghi nhớ chủ đề' }))
    expect(await within(region).findByText(second.topic)).toBeInTheDocument()
    await user.click(within(region).getByRole('button', { name: 'Xóa gợi ý Phép cộng' }))
    await waitFor(() => expect(within(region).queryByText(first.topic)).toBeNull())
    await user.click(within(region).getByRole('button', { name: 'Xóa tất cả gợi ý' }))
    expect(forgetSuggestion).toHaveBeenCalledTimes(1)
    await user.click(within(region).getByRole('button', { name: 'Xác nhận xóa tất cả gợi ý' }))
    expect(await within(region).findByText('Chưa có chủ đề nào được ghi nhớ.')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Thông tin giảng dạy' }))
    await user.click(screen.getByRole('button', { name: 'Xóa thông tin hồ sơ' }))
    const dialog = screen.getByRole('dialog', { name: 'Xóa thông tin hồ sơ?' })
    expect(within(dialog).getByRole('button', { name: 'Giữ hồ sơ' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(dialog).not.toBeInTheDocument()
    expect(resetTeacherProfile).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Xóa thông tin hồ sơ' }))
    await user.click(screen.getByRole('button', { name: 'Xác nhận xóa hồ sơ' }))
    expect(await screen.findByText('Đã xóa thông tin hồ sơ.')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Thông tin giảng dạy' })).getByLabelText('Trường')).toHaveValue(registered.school)
  })
})
