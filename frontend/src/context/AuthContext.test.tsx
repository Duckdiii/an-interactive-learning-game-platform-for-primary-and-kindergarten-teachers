import { act, cleanup, render, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { logoutTeacher, refreshTeacherSession, isRefreshCredentialFailure } from '../api/authApi'
import { useAuth } from '../hooks/useAuth'
import { buildMockGameContents } from '../test/mock/gameFixtures'
import {
  clearStoredSession,
  getStoredAccessToken,
  hasStoredSessionHint,
  SESSION_HINT_KEY,
  storeSession,
} from '../utils/authStorage'
import { loadDraft, saveDraft } from '../utils/draftStorage'
import { clearNewGames, isNewGame, markNewGames } from '../utils/newGames'
import { AuthProvider } from './AuthContext'

vi.mock('../api/authApi', () => ({
  logoutTeacher: vi.fn(),
  refreshTeacherSession: vi.fn(),
  isRefreshCredentialFailure: vi.fn(() => true),
}))
const mockedLogout = vi.mocked(logoutTeacher)
const mockedRefresh = vi.mocked(refreshTeacherSession)
const mockedIsCredFailure = vi.mocked(isRefreshCredentialFailure)

let current: ReturnType<typeof useAuth> | null = null

function Probe() {
  const auth = useAuth()

  useEffect(() => {
    current = auth
  })

  return null
}

afterEach(() => {
  cleanup()
  current = null
  mockedLogout.mockReset()
  mockedRefresh.mockReset()
  mockedIsCredFailure.mockReset().mockReturnValue(true)
  clearStoredSession()
  localStorage.clear()
  clearNewGames()
})

describe('AuthProvider.logout', () => {
  it('xóa phiên đăng nhập và MỌI bản sao lưu nháp của máy (máy dùng chung ở trường)', async () => {
    const content = buildMockGameContents()[0]

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    act(() => current?.login({ teacherId: 'tA', email: 'a@truong.edu.vn' }, 'token'))
    saveDraft('tA', 'g1', content, '2026-10-14T07:00:00.000Z')
    saveDraft('tB', 'g9', content, '2026-10-14T07:00:00.000Z')

    await act(() => current!.logout())

    expect(current?.user).toBeNull()
    expect(getStoredAccessToken()).toBeNull()
    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(loadDraft('tA', 'g1')).toBeNull()
    expect(loadDraft('tB', 'g9')).toBeNull()
  })

  it('gọi API thu hồi refresh token khi access token vẫn còn trong RAM (API cần nó để xác thực)', async () => {
    let tokenWhenCalled: string | null = 'chưa gọi'
    mockedLogout.mockImplementation(async () => {
      tokenWhenCalled = getStoredAccessToken()
    })
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    act(() => current?.login({ teacherId: 'tA', email: 'a@truong.edu.vn' }, 'token-a'))

    await act(() => current!.logout())

    expect(mockedLogout).toHaveBeenCalledTimes(1)
    expect(tokenWhenCalled).toBe('token-a')
    expect(getStoredAccessToken()).toBeNull()
    expect(localStorage.getItem('accessToken')).toBeNull()
  })

  it('API đăng xuất lỗi (mất mạng, 401) vẫn xóa phiên ở máy, không để giáo viên kẹt lại', async () => {
    mockedLogout.mockRejectedValue(new Error('Network Error'))
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    act(() => current?.login({ teacherId: 'tA', email: 'a@truong.edu.vn' }, 'token-a'))

    await act(() => current!.logout())

    expect(current?.user).toBeNull()
    expect(getStoredAccessToken()).toBeNull()
    expect(localStorage.getItem('accessToken')).toBeNull()
  })
})

describe('AuthProvider.login', () => {
  it('lưu access token trong RAM (không ghi vào localStorage) và xóa bản sao lưu của người khác trên máy', () => {
    const content = buildMockGameContents()[0]

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    // Cô A hết hạn phiên (401) nên bản sao lưu còn nằm lại; cô B đăng nhập sau đó. Cô B có sẵn một bản của mình.
    saveDraft('tA', 'g1', content, '2026-10-14T07:00:00.000Z')
    saveDraft('tB', 'g2', content, '2026-10-14T07:00:00.000Z')

    act(() => current?.login({ teacherId: 'tB', email: 'b@truong.edu.vn' }, 'token'))

    expect(getStoredAccessToken()).toBe('token')
    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(localStorage.getItem('auth_user')).toBeNull()
    expect(loadDraft('tA', 'g1')).toBeNull()
    expect(loadDraft('tB', 'g2')).not.toBeNull()
  })
})

describe('khôi phục phiên bằng cookie HttpOnly khi tải lại trang', () => {
  it('khi có cờ phiên nhưng RAM trống (sau F5), gọi refreshTeacherSession để nạp lại user và token vào RAM', async () => {
    localStorage.setItem(SESSION_HINT_KEY, '1')
    mockedRefresh.mockImplementation(async () => {
      const teacher = { teacherId: 't1', fullName: 'Cô Lan', email: 'lan@truong.edu.vn' }
      storeSession(teacher, 'restored-access')
      return { accessToken: 'restored-access', teacher }
    })

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )

    await waitFor(() => expect(current?.isRestoring).toBe(false))
    expect(mockedRefresh).toHaveBeenCalledTimes(1)
    expect(current?.token).toBe('restored-access')
    expect(current?.user?.teacherId).toBe('t1')
    expect(localStorage.getItem('accessToken')).toBeNull()
  })

  it('khi refresh thất bại (cookie hết hạn), xóa cờ phiên và giữ trạng thái chưa đăng nhập', async () => {
    localStorage.setItem(SESSION_HINT_KEY, '1')
    mockedRefresh.mockRejectedValue(new Error('401'))

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )

    await waitFor(() => expect(current?.isRestoring).toBe(false))
    expect(current?.user).toBeNull()
    expect(current?.token).toBeNull()
    expect(hasStoredSessionHint()).toBe(false)
  })

  it('giáo viên đăng nhập mới khi refresh cũ còn chờ thì lỗi từ refresh cũ không được xóa phiên mới', async () => {
    localStorage.setItem(SESSION_HINT_KEY, '1')
    let rejectStaleRefresh!: (reason?: unknown) => void
    mockedRefresh.mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectStaleRefresh = reject
        }),
    )

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )

    act(() => current?.login({ teacherId: 't-new', email: 'new@truong.edu.vn' }, 'fresh-token'))
    await act(async () => {
      rejectStaleRefresh(new Error('Session ended while refreshing'))
    })

    expect(current?.isRestoring).toBe(false)
    expect(current?.user?.teacherId).toBe('t-new')
    expect(current?.token).toBe('fresh-token')
    expect(getStoredAccessToken()).toBe('fresh-token')
    expect(hasStoredSessionHint()).toBe(true)
  })

  it('nhận sự kiện storage khi tab khác đăng xuất thì xóa phiên ở tab hiện tại', () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    act(() => current?.login({ teacherId: 'tA', email: 'a@truong.edu.vn' }, 'token-a'))

    act(() => {
      localStorage.removeItem(SESSION_HINT_KEY)
      window.dispatchEvent(new StorageEvent('storage', { key: SESSION_HINT_KEY, newValue: null }))
    })

    expect(current?.user).toBeNull()
    expect(current?.token).toBeNull()
    expect(getStoredAccessToken()).toBeNull()
  })

  it('nhận sự kiện storage khi tab khác đổi sang tài khoản mới thì xóa RAM tab cũ nhưng giữ cờ phiên của tab mới', () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    act(() => current?.login({ teacherId: 'tA', email: 'a@truong.edu.vn' }, 'token-a'))

    act(() => {
      localStorage.setItem(SESSION_HINT_KEY, 'session-marker-b')
      window.dispatchEvent(
        new StorageEvent('storage', { key: SESSION_HINT_KEY, newValue: 'session-marker-b' }),
      )
    })

    expect(current?.user).toBeNull()
    expect(current?.token).toBeNull()
    expect(getStoredAccessToken()).toBeNull()
    expect(localStorage.getItem(SESSION_HINT_KEY)).toBe('session-marker-b')
  })

  it('khi refresh lúc F5 gặp lỗi mạng (không phải lỗi cookie) thì giữ nguyên cờ phiên để tải lại sau', async () => {
    localStorage.setItem(SESSION_HINT_KEY, 'existing-marker')
    mockedIsCredFailure.mockReturnValue(false)
    mockedRefresh.mockRejectedValue(new Error('Network Error'))

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )

    await waitFor(() => expect(current?.isRestoring).toBe(false))
    expect(current?.user).toBeNull()
    expect(localStorage.getItem(SESSION_HINT_KEY)).toBe('existing-marker')
  })
})

describe('dấu "Mới" của game vừa tạo (máy dùng chung)', () => {
  it('đăng xuất xóa dấu "Mới"', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    act(() => current?.login({ teacherId: 'tA', email: 'a@truong.edu.vn' }, 'token'))
    markNewGames(['mock-game-11'])

    await act(() => current!.logout())

    expect(isNewGame('mock-game-11')).toBe(false)
  })

  it('người khác đăng nhập (phiên trước chỉ hết hạn chứ chưa đăng xuất) cũng không thấy dấu "Mới" của người trước', () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    markNewGames(['mock-game-11'])

    act(() => current?.login({ teacherId: 'tB', email: 'b@truong.edu.vn' }, 'token'))

    expect(isNewGame('mock-game-11')).toBe(false)
  })
})
