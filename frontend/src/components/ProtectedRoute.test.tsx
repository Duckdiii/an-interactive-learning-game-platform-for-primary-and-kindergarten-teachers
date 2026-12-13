import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthContextObject } from '../context/authContextObject'
import type { AuthContextValue } from '../types/auth'
import AdminProtectedRoute from './AdminProtectedRoute'
import ProtectedRoute from './ProtectedRoute'

function renderWithAuth(authValue: AuthContextValue, initialPath: string, isAdmin = false) {
  return render(
    <AuthContextObject.Provider value={authValue}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/login" element={<div>Trang đăng nhập</div>} />
          <Route path="/dashboard" element={<div>Trang chủ giáo viên</div>} />
          <Route
            path="/protected"
            element={
              isAdmin ? (
                <AdminProtectedRoute>
                  <div>Khu vực quản trị</div>
                </AdminProtectedRoute>
              ) : (
                <ProtectedRoute>
                  <div>Khu vực giáo viên</div>
                </ProtectedRoute>
              )
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthContextObject.Provider>,
  )
}

const baseAuth: AuthContextValue = {
  user: null,
  token: null,
  isRestoring: false,
  login: vi.fn(),
  logout: vi.fn(),
}

describe('ProtectedRoute & AdminProtectedRoute khi đang khôi phục phiên (F5)', () => {
  it('ProtectedRoute hiển thị trạng thái đang khôi phục và không chuyển về /login khi isRestoring = true', () => {
    renderWithAuth({ ...baseAuth, isRestoring: true }, '/protected', false)

    expect(screen.getByRole('status')).toHaveTextContent('Đang khôi phục phiên đăng nhập…')
    expect(screen.queryByText('Trang đăng nhập')).not.toBeInTheDocument()
  })

  it('AdminProtectedRoute hiển thị trạng thái đang khôi phục và không chuyển về /login khi isRestoring = true', () => {
    renderWithAuth({ ...baseAuth, isRestoring: true }, '/protected', true)

    expect(screen.getByRole('status')).toHaveTextContent('Đang khôi phục phiên đăng nhập…')
    expect(screen.queryByText('Trang đăng nhập')).not.toBeInTheDocument()
  })

  it('ProtectedRoute chuyển về /login khi khôi phục xong nhưng không có phiên hợp lệ', () => {
    renderWithAuth({ ...baseAuth, isRestoring: false }, '/protected', false)

    expect(screen.getByText('Trang đăng nhập')).toBeInTheDocument()
  })

  it('AdminProtectedRoute chuyển giáo viên thường về /dashboard', () => {
    renderWithAuth(
      {
        ...baseAuth,
        user: { teacherId: 't1', email: 'lan@truong.edu.vn', role: 'ROLE_TEACHER' },
        token: 'access',
      },
      '/protected',
      true,
    )

    expect(screen.getByText('Trang chủ giáo viên')).toBeInTheDocument()
  })
})
