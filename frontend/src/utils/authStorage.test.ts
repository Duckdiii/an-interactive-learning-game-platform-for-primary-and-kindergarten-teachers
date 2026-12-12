import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearStoredSession,
  getStoredAccessToken,
  hasStoredSessionHint,
  isSessionActiveForRefresh,
  readStoredSession,
  SESSION_HINT_KEY,
  storeAccessToken,
  storeSession,
} from './authStorage'

afterEach(() => {
  vi.restoreAllMocks()
  clearStoredSession()
  localStorage.clear()
})

// Access token và thông tin người dùng chỉ giữ trong bộ nhớ RAM (tránh lộ qua XSS đọc localStorage);
// mọi khóa token cũ còn sót trong localStorage phải bị dọn sạch.
describe('lưu phiên trong RAM và dọn token cũ khỏi localStorage', () => {
  it('storeSession giữ user và accessToken trong RAM, không ghi token hay auth_user vào localStorage', () => {
    localStorage.setItem('refreshToken', 'legacy-refresh')
    localStorage.setItem('auth_token', 'legacy-access')

    storeSession({ teacherId: 't1', email: 'lan@truong.edu.vn' }, 'access')

    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(localStorage.getItem('auth_token')).toBeNull()
    expect(localStorage.getItem('refreshToken')).toBeNull()
    expect(localStorage.getItem('auth_user')).toBeNull()
    expect(localStorage.getItem(SESSION_HINT_KEY)).toBeTruthy()
    expect(getStoredAccessToken()).toBe('access')

    const session = readStoredSession()
    expect(session.accessToken).toBe('access')
    expect(session.user?.teacherId).toBe('t1')
  })

  it('storeAccessToken chỉ cập nhật RAM và xóa các khóa token cũ trong localStorage', () => {
    localStorage.setItem('refreshToken', 'legacy-refresh')
    localStorage.setItem('accessToken', 'legacy-access')

    storeAccessToken('fresh-access')

    expect(localStorage.getItem('refreshToken')).toBeNull()
    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(getStoredAccessToken()).toBe('fresh-access')
  })

  it('xóa phiên (hoặc tab khác xóa cờ phiên) thì vô hiệu hóa ngay token trong RAM', () => {
    storeSession({ teacherId: 't1', email: 'lan@truong.edu.vn' }, 'access')
    localStorage.setItem('refreshToken', 'legacy-refresh')

    clearStoredSession()

    expect(localStorage.getItem('refreshToken')).toBeNull()
    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(localStorage.getItem(SESSION_HINT_KEY)).toBeNull()
    expect(hasStoredSessionHint()).toBe(false)
    expect(getStoredAccessToken()).toBeNull()
  })

  it('đọc phiên khi máy còn auth_user từ bản cũ thì chuyển cờ phiên sang auth_session_active và xóa auth_user', () => {
    localStorage.setItem('auth_user', JSON.stringify({ teacherId: 't1', email: 'lan@truong.edu.vn' }))
    localStorage.setItem('accessToken', 'legacy-access')

    const session = readStoredSession()

    expect(session.accessToken).toBeNull()
    expect(localStorage.getItem('auth_user')).toBeNull()
    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(hasStoredSessionHint()).toBe(true)
  })

  it('khi tab khác xóa localStorage thì token trong RAM bị vô hiệu hóa ngay', () => {
    storeSession({ teacherId: 't1', email: 'lan@truong.edu.vn' }, 'access')
    localStorage.clear()

    expect(getStoredAccessToken()).toBeNull()
    expect(readStoredSession()).toEqual({ user: null, accessToken: null })
    expect(isSessionActiveForRefresh()).toBe(false)
  })

  it('khi trình duyệt chặn localStorage thì vẫn giữ phiên trong bộ nhớ RAM của tab hiện tại', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })

    storeSession({ teacherId: 't1', email: 'lan@truong.edu.vn' }, 'ram-only-access')

    expect(getStoredAccessToken()).toBe('ram-only-access')
    expect(readStoredSession()).toEqual({
      user: { teacherId: 't1', email: 'lan@truong.edu.vn' },
      accessToken: 'ram-only-access',
    })
    expect(isSessionActiveForRefresh()).toBe(true)
  })

  it('đăng nhập mới (newSession) sinh mã phiên mới khác phiên cũ và mã khác làm tab cũ mất hiệu lực ngay', () => {
    storeSession({ teacherId: 'tA', email: 'a@truong.edu.vn' }, 'access-a', { newSession: true })
    const markerA = localStorage.getItem(SESSION_HINT_KEY)
    expect(markerA).toBeTruthy()

    // Giả lập tab khác vừa đăng nhập Cô B và ghi mã phiên mới vào localStorage.
    localStorage.setItem(SESSION_HINT_KEY, 'marker-of-teacher-b')

    expect(getStoredAccessToken()).toBeNull()
    expect(isSessionActiveForRefresh()).toBe(false)
    expect(readStoredSession()).toEqual({ user: null, accessToken: null })
    // Cờ phiên của Cô B ở tab kia không bị tab cũ xóa mất.
    expect(localStorage.getItem(SESSION_HINT_KEY)).toBe('marker-of-teacher-b')
  })
})
