import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loginTeacher } from '../api/authApi'
import { AuthProvider } from '../context/AuthContext'
import LoginPage from './LoginPage'

vi.mock('../api/authApi', () => ({ loginTeacher: vi.fn(), logoutTeacher: vi.fn() }))

const mockedLogin = vi.mocked(loginTeacher)

function httpError(status: number, data: unknown) {
  const config = { headers: {} } as InternalAxiosRequestConfig
  const response = { status, data, statusText: '', headers: {}, config } as AxiosResponse

  return new AxiosError('lỗi', 'ERR_BAD_RESPONSE', config, null, response)
}

async function submitLogin() {
  const user = userEvent.setup({ delay: null })
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dashboard" element={<p>Đã vào trang chủ</p>} />
          <Route path="/admin/teachers" element={<p>Đã vào trang quản trị</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )

  // Nhập thẳng giá trị (không gõ từng ký tự) để test nhanh và không phụ thuộc tốc độ máy.
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'giaovien@example.com' },
  })
  fireEvent.change(screen.getByLabelText('Mật khẩu'), {
    target: { value: 'mat-khau-thu' },
  })
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
}

describe('Đăng nhập: thông báo lỗi', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('sai email hoặc mật khẩu (401) giữ câu riêng của trang, không dùng câu "phiên hết hạn"', async () => {
    mockedLogin.mockRejectedValue(
      httpError(401, {
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid credentials' },
      }),
    )
    await submitLogin()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email hoặc mật khẩu không chính xác. Vui lòng thử lại.',
    )
    expect(screen.queryByText(/Phiên đăng nhập đã hết hạn/)).toBeNull()
  })

  it('đến từ đăng ký thành công nhưng đăng nhập sai: chỉ còn thông báo lỗi, không còn "thành công"', async () => {
    mockedLogin.mockRejectedValue(httpError(401, { success: false, error: { code: 'UNAUTHORIZED', message: 'x' } }))
    const user = userEvent.setup({ delay: null })
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={[{ pathname: '/login', state: { successMessage: 'Đăng ký thành công, mời đăng nhập' } }]}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    )
    expect(screen.getByText('Đăng ký thành công, mời đăng nhập')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@example.com' } })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'sai' } })
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByText('Đăng ký thành công, mời đăng nhập')).toBeNull()
  })

  it('mất kết nối hiện câu hướng dẫn kiểm tra mạng', async () => {
    mockedLogin.mockRejectedValue(new AxiosError('Network Error', 'ERR_NETWORK'))
    await submitLogin()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.',
    )
  })

  it('máy chủ quá chậm hiện câu riêng', async () => {
    mockedLogin.mockRejectedValue(new AxiosError('timeout', 'ECONNABORTED'))
    await submitLogin()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Máy chủ phản hồi quá chậm',
    )
  })

  it('đăng nhập sai quá nhiều lần hiện câu khóa 15 phút', async () => {
    mockedLogin.mockRejectedValue(
      httpError(429, {
        success: false,
        error: { code: 'LOGIN_TEMPORARILY_LOCKED', message: 'Too many attempts' },
      }),
    )
    await submitLogin()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tài khoản tạm thời bị khóa do đăng nhập sai nhiều lần. Vui lòng thử lại sau 15 phút.',
    )
  })

  it('tài khoản quản trị viên vào trang quản trị, không vào màn hình giáo viên', async () => {
    mockedLogin.mockResolvedValue({
      teacher: { teacherId: 'a1', email: 'admin@example.com', role: 'ROLE_ADMIN' },
      accessToken: 'a',
      expiresIn: 900,
    })
    await submitLogin()

    expect(await screen.findByText('Đã vào trang quản trị')).toBeInTheDocument()
    expect(screen.queryByText('Đã vào trang chủ')).toBeNull()
  })

  it('đăng nhập thành công thì chuyển vào trang chủ và không có thông báo lỗi', async () => {
    mockedLogin.mockResolvedValue({
      teacher: { teacherId: 't1', email: 'giaovien@example.com' },
      accessToken: 'a',
      expiresIn: 900,
    })
    await submitLogin()

    expect(await screen.findByText('Đã vào trang chủ')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
