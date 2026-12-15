import { fireEvent, render, screen } from '@testing-library/react'
import { AxiosError } from 'axios'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resetPassword, validatePasswordResetToken } from '../api/authApi'
import { viText } from '../constants/viText'
import ResetPasswordPage from './ResetPasswordPage'

vi.mock('../api/authApi', () => ({
  resetPassword: vi.fn(),
  validatePasswordResetToken: vi.fn(),
}))

const validate = vi.mocked(validatePasswordResetToken)
const reset = vi.mocked(resetPassword)
const token = 'test-reset-token'

function invalidTokenError() {
  const config = { headers: {} } as InternalAxiosRequestConfig
  const response = {
    status: 400,
    data: { success: false, error: { code: 'VALIDATION_ERROR', message: viText.auth.resetInvalidLink } },
    statusText: '',
    headers: {},
    config,
  } as AxiosResponse
  return new AxiosError('invalid token', 'ERR_BAD_REQUEST', config, null, response)
}

function LoginProbe() {
  const state = useLocation().state as { successMessage?: string } | null
  return <p>{state?.successMessage}</p>
}

function SearchProbe() {
  return <span data-testid="search">{useLocation().search}</span>
}

function openLink(url = `/reset-password?token=${token}`) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/reset-password"
          element={
            <>
              <ResetPasswordPage />
              <SearchProbe />
            </>
          }
        />
        <Route path="/forgot-password" element={<h1>Quên mật khẩu</h1>} />
        <Route path="/login" element={<LoginProbe />} />
      </Routes>
    </MemoryRouter>,
  )
}

async function submitPassword(confirm = 'NewPass1!') {
  fireEvent.change(await screen.findByLabelText(viText.auth.newPassword), { target: { value: 'NewPass1!' } })
  fireEvent.change(screen.getByLabelText(viText.auth.confirmPassword), { target: { value: confirm } })
  fireEvent.click(screen.getByRole('button', { name: viText.auth.resetSubmit }))
}

describe('Đặt lại mật khẩu', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    validate.mockResolvedValue(undefined)
    reset.mockResolvedValue(undefined)
  })

  it('kiểm tra token trước khi hiện form rồi gửi token khi lưu mật khẩu', async () => {
    openLink()

    expect(screen.getByRole('status')).toHaveTextContent(viText.auth.resetCheckingLink)
    expect(screen.queryByLabelText(viText.auth.newPassword)).not.toBeInTheDocument()
    expect(validate).toHaveBeenCalledWith(token, expect.any(AbortSignal))
    expect(screen.getByTestId('search')).toBeEmptyDOMElement()

    await submitPassword()
    expect(reset).toHaveBeenCalledWith(token, 'NewPass1!')
    expect(await screen.findByText(viText.auth.resetSuccess)).toBeInTheDocument()
  })

  it('báo mật khẩu xác nhận không khớp và không gửi yêu cầu đặt lại', async () => {
    openLink()
    await submitPassword('DifferentPass1!')

    expect(screen.getByText('Mật khẩu xác nhận không khớp')).toBeInTheDocument()
    expect(reset).not.toHaveBeenCalled()
  })

  it('báo link hết hạn ngay khi mở và đưa người dùng tới luồng gửi lại', async () => {
    validate.mockRejectedValue(invalidTokenError())
    openLink()

    expect(await screen.findByRole('alert')).toHaveTextContent(viText.auth.resetInvalidLink)
    expect(screen.queryByLabelText(viText.auth.newPassword)).not.toBeInTheDocument()
    expect(reset).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('link', { name: viText.auth.requestNewLink }))
    expect(await screen.findByRole('heading', { name: 'Quên mật khẩu' })).toBeInTheDocument()
  })

  it('báo link không hợp lệ nếu URL thiếu token', () => {
    openLink('/reset-password')

    expect(screen.getByRole('alert')).toHaveTextContent(viText.auth.resetInvalidLink)
    expect(screen.getByRole('link', { name: viText.auth.requestNewLink })).toHaveAttribute('href', '/forgot-password')
    expect(validate).not.toHaveBeenCalled()
  })

  it('cho kiểm tra lại khi mất kết nối và chỉ hiện form khi kiểm tra thành công', async () => {
    validate.mockRejectedValueOnce(new AxiosError('network', 'ERR_NETWORK'))
    openLink()

    expect(await screen.findByRole('alert')).not.toHaveTextContent(viText.auth.resetInvalidLink)
    expect(screen.queryByLabelText(viText.auth.newPassword)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: viText.auth.resetRetryCheck }))
    expect(await screen.findByLabelText(viText.auth.newPassword)).toBeInTheDocument()
    expect(validate).toHaveBeenCalledTimes(2)
  })

  it('ẩn form và cho gửi link mới nếu token hết hạn trong lúc nhập mật khẩu', async () => {
    reset.mockRejectedValue(invalidTokenError())
    openLink()
    await submitPassword()

    expect(await screen.findByRole('alert')).toHaveTextContent(viText.auth.resetInvalidLink)
    expect(screen.getByRole('link', { name: viText.auth.requestNewLink })).toBeInTheDocument()
    expect(screen.queryByLabelText(viText.auth.newPassword)).not.toBeInTheDocument()
  })
})
