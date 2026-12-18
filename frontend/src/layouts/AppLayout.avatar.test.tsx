import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchClassrooms } from '../api/classroomsApi'
import {
  fetchSavedSuggestions,
  fetchTeacherProfile,
  saveTeacherProfile,
} from '../api/teacherProfileApi'
import type { TeacherProfile } from '../api/teacherProfileApi'
import TeacherProfilePage from '../pages/TeacherProfilePage'
import { loginAsTeacher, renderWithProviders } from '../test/renderWithApp'
import { prepareTeacherAvatar } from '../utils/teacherAvatar'
import AppLayout from './AppLayout'

vi.mock('../api/teacherProfileApi', () => ({
  fetchTeacherProfile: vi.fn(),
  saveTeacherProfile: vi.fn(),
  resetTeacherProfile: vi.fn(),
  fetchSavedSuggestions: vi.fn(),
  rememberSuggestion: vi.fn(),
  forgetSuggestion: vi.fn(),
}))
vi.mock('../api/classroomsApi', () => ({ fetchClassrooms: vi.fn() }))
vi.mock('../utils/teacherAvatar', () => ({
  AVATAR_FILE_TYPES: 'image/jpeg,image/png,image/webp',
  prepareTeacherAvatar: vi.fn(),
}))

const BASE_PROFILE: TeacherProfile = {
  fullName: 'Nguyễn Thị Lan',
  avatar: null,
  gender: 'FEMALE',
  school: null,
  textbook: null,
  voice: null,
  subject: null,
  gradeLevel: null,
}

const DATA_URL = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA='

function renderProfileInLayout() {
  return renderWithProviders(
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/profile" element={<TeacherProfilePage />} />
      </Route>
    </Routes>,
    '/profile',
  )
}

describe('Avatar ở thanh bên AppLayout đồng bộ với Hồ sơ của tôi', () => {
  beforeEach(() => {
    loginAsTeacher('Nguyễn Thị Lan')
    vi.mocked(fetchTeacherProfile).mockResolvedValue(BASE_PROFILE)
    vi.mocked(fetchSavedSuggestions).mockResolvedValue([])
    vi.mocked(fetchClassrooms).mockResolvedValue([])
    vi.mocked(prepareTeacherAvatar).mockResolvedValue(DATA_URL)
  })

  afterEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('cập nhật ảnh đại diện ở góc trái bên dưới khi lưu ảnh mới và quay về chữ cái khi gỡ ảnh', async () => {
    const user = userEvent.setup()
    vi.mocked(saveTeacherProfile).mockImplementation(async (input) => ({
      ...BASE_PROFILE,
      avatar: input.avatar || null,
    }))

    renderProfileInLayout()
    await screen.findByRole('heading', { level: 2, name: 'Thông tin cá nhân' })

    const sidebar = screen.getByRole('complementary')
    expect(sidebar.querySelector('img')).toBeNull()
    expect(within(sidebar).getByText('L')).toBeInTheDocument()

    // Chọn ảnh đại diện mới và lưu hồ sơ
    const fileInput = document.querySelector<HTMLInputElement>('input[type="file"]')
    expect(fileInput).not.toBeNull()
    await user.upload(fileInput!, new File(['img'], 'avatar.png', { type: 'image/png' }))
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))

    await waitFor(() => {
      const sidebarImg = sidebar.querySelector('img')
      expect(sidebarImg).not.toBeNull()
      expect(sidebarImg).toHaveAttribute('src', DATA_URL)
    })

    // Gỡ ảnh đại diện và lưu lại -> thanh bên quay về chữ cái đầu
    await user.click(screen.getByRole('button', { name: 'Gỡ ảnh' }))
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))

    await waitFor(() => {
      expect(sidebar.querySelector('img')).toBeNull()
      expect(within(sidebar).getByText('L')).toBeInTheDocument()
    })
  })
})
