import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import AuthLayout from './AuthLayout'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<p>nội dung đăng nhập</p>} />
          <Route path="/register" element={<p>nội dung đăng ký</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('AuthLayout', () => {
  it('trang đăng nhập chỉ dành cho giáo viên: không có lối cho học sinh', () => {
    renderAt('/login')
    expect(screen.queryByRole('link', { name: /Vào chơi bằng mã/ })).toBeNull()
    expect(document.querySelector('a[href="/join"]')).toBeNull()
  })

  it('tab đang chọn có aria-current, tab kia thì không', () => {
    renderAt('/register')
    const nav = screen.getByRole('navigation', { name: 'Đăng nhập hoặc đăng ký' })
    const [login, register] = Array.from(nav.querySelectorAll('a'))
    expect(register).toHaveAttribute('aria-current', 'page')
    expect(login).not.toHaveAttribute('aria-current')
    expect(login).toHaveAttribute('href', '/login')
  })

  it('cột trái ở đăng nhập là thông điệp, không có ba bước', () => {
    renderAt('/login')
    expect(screen.getByText(/Biến ý tưởng bài học/)).toBeInTheDocument()
    expect(screen.queryByText('Ba bước để có trò chơi đầu tiên')).toBeNull()
  })

  it('đăng ký dùng lại cột thông điệp của đăng nhập, không còn ba bước', () => {
    renderAt('/register')
    expect(screen.getByText(/Biến ý tưởng bài học/)).toBeInTheDocument()
    expect(screen.queryByText('Ba bước để có trò chơi đầu tiên')).toBeNull()
  })
})
