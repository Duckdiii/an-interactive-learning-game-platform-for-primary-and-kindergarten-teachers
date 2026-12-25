import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AppLayout from '../../layouts/AppLayout'
import { ROUTES } from '../../routes/paths'
import { renderWithProviders } from '../../test/renderWithApp'
import { isPreviewAudioMuted } from '../../utils/preferencesStorage'

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { teacherId: 't1', fullName: 'Nguyễn Thị Lan', email: 'lan@truong.edu.vn' },
    logout: vi.fn(),
  }),
}))

vi.mock('../../hooks/useTeacherProfile', () => ({
  useTeacherProfile: () => ({ data: { avatar: null }, isError: false }),
  useTeacherAddress: () => 'cô Lan',
  useHonorific: () => 'cô',
}))

function LocationProbe() {
  const loc = useLocation()
  return <div data-testid="loc">{`${loc.pathname}${loc.search}${loc.hash}`}</div>
}

function renderInLayout(path: string) {
  return renderWithProviders(
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="*" element={<LocationProbe />} />
      </Route>
    </Routes>,
    path,
  )
}

describe('SettingsMenu trong AppLayout', () => {
  beforeEach(() => {
    window.localStorage.clear()
    delete document.documentElement.dataset.fontScale
    delete document.documentElement.dataset.surfaceTone
    delete document.documentElement.dataset.highContrast
    delete document.documentElement.dataset.ambientPaused
  })

  it.each([
    ['Trang chủ', ROUTES.dashboard],
    ['Trò chơi của tôi', ROUTES.workspace],
    ['Kết quả', ROUTES.results],
    ['Lớp học', ROUTES.classrooms],
    ['Hồ sơ của tôi', ROUTES.teacherProfile],
    ['Gửi góp ý', ROUTES.feedback],
    ['Tạo game mới', ROUTES.createGame],
  ])('hiển thị nút Cài đặt ở trang %s (%s)', (_label, path) => {
    renderInLayout(path)
    expect(screen.getAllByRole('button', { name: 'Cài đặt' }).length).toBeGreaterThanOrEqual(1)
  })

  it('không hiện nút Cài đặt ở trình soạn thảo toàn màn hình (/workspace/editor)', () => {
    renderInLayout(ROUTES.workspaceEditor)
    expect(screen.queryByRole('button', { name: 'Cài đặt' })).toBeNull()
  })

  it('cho phép đổi cỡ chữ, tông nền, chế độ máy chiếu, chuyển động nền, cây chỉ bảng, tắt tiếng và khôi phục mặc định', async () => {
    const user = userEvent.setup()
    renderInLayout(ROUTES.dashboard)

    const [desktopButton] = screen.getAllByRole('button', { name: 'Cài đặt' })
    await user.click(desktopButton)
    expect(screen.getByRole('dialog', { name: 'Cài đặt hiển thị' })).toBeInTheDocument()

    // Cỡ chữ & tông nền
    await user.click(screen.getByRole('button', { name: /Lớn$/ }))
    expect(document.documentElement.dataset.fontScale).toBe('lg')

    await user.click(screen.getByRole('button', { name: /Dịu tối/ }))
    expect(document.documentElement.dataset.surfaceTone).toBe('dusk')

    // Các công tắc
    await user.click(screen.getByRole('switch', { name: 'Chế độ máy chiếu' }))
    expect(document.documentElement.dataset.highContrast).toBe('true')

    await user.click(screen.getByRole('switch', { name: 'Chuyển động nền' }))
    expect(document.documentElement.dataset.ambientPaused).toBe('true')

    await user.click(screen.getByRole('switch', { name: 'Cây chỉ bảng theo chuột' }))
    expect(screen.getByRole('switch', { name: 'Cây chỉ bảng theo chuột' })).toHaveAttribute('aria-checked', 'false')

    await user.click(screen.getByRole('switch', { name: 'Tắt tiếng xem trước nhanh' }))
    expect(isPreviewAudioMuted()).toBe(true)

    // Khôi phục mặc định
    await user.click(screen.getByRole('button', { name: 'Khôi phục mặc định' }))
    expect(document.documentElement.dataset.fontScale).toBe('md')
    expect(document.documentElement.dataset.surfaceTone).toBe('cream')
    expect(document.documentElement.dataset.highContrast).toBeUndefined()
    expect(document.documentElement.dataset.ambientPaused).toBeUndefined()
    expect(isPreviewAudioMuted()).toBe(false)

    // Escape đóng menu
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Cài đặt hiển thị' })).toBeNull()
  })

  it('lối tắt Giọng đọc mặc định dẫn thẳng tới tab Thông tin giảng dạy của Hồ sơ', async () => {
    const user = userEvent.setup()
    renderInLayout(ROUTES.workspace)

    const [trigger] = screen.getAllByRole('button', { name: 'Cài đặt' })
    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: /Giọng đọc mặc định/ }))

    expect(screen.getByTestId('loc')).toHaveTextContent('/profile?tab=teaching#teacher-profile-voice')
  })
})
