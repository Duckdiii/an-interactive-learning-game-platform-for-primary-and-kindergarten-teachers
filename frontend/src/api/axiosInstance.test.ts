import axios, { AxiosError } from 'axios'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearStoredSession, getStoredAccessToken, hasStoredSessionHint, SESSION_HINT_KEY, storeSession } from '../utils/authStorage'
import { logoutTeacher } from './authApi'
import axiosInstance, { REFRESH_TIMEOUT_MS, SessionEndedDuringRefreshError } from './axiosInstance'

// Adapter giả: request đầu tiên tới API được bảo vệ trả 401 (access token hết hạn), các lần sau trả 200.
const seenAuthHeaders: Array<string | undefined> = []
const fakeAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  seenAuthHeaders.push(config.headers.Authorization as string | undefined)
  if (seenAuthHeaders.length === 1) {
    throw new AxiosError('expired', '401', config, null, {
      status: 401, statusText: 'Unauthorized', data: {}, headers: {}, config,
    })
  }
  return { status: 200, statusText: 'OK', data: { ok: true }, headers: {}, config }
}

const originalAdapter = axiosInstance.defaults.adapter

beforeEach(() => {
  seenAuthHeaders.length = 0
  axiosInstance.defaults.adapter = fakeAdapter
  vi.stubGlobal('location', { pathname: '/dashboard', assign: vi.fn() })
  storeSession({ teacherId: 't1', email: 'lan@truong.edu.vn' }, 'old-access')
})

afterEach(() => {
  axiosInstance.defaults.adapter = originalAdapter
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  clearStoredSession()
  localStorage.clear()
})

describe('làm mới access token bằng cookie refresh_token', () => {
  it('bật withCredentials để trình duyệt nhận và gửi cookie refresh_token khác origin', () => {
    expect(axiosInstance.defaults.withCredentials).toBe(true)
  })

  it('401 thì gọi /auth/refresh không body, kèm cookie, rồi gửi lại request bằng access token mới', async () => {
    const refresh = vi.spyOn(axios, 'post').mockResolvedValue({ data: { data: { accessToken: 'new-access' } } })

    const response = await axiosInstance.get('/games')

    expect(response.data).toEqual({ ok: true })
    expect(refresh).toHaveBeenCalledTimes(1)
    const [url, body, config] = refresh.mock.calls[0]
    expect(url).toMatch(/\/auth\/refresh$/)
    expect(body).toBeUndefined()
    expect(config).toEqual({ withCredentials: true, timeout: REFRESH_TIMEOUT_MS })
    expect(seenAuthHeaders).toEqual(['Bearer old-access', 'Bearer new-access'])
    expect(getStoredAccessToken()).toBe('new-access')
    // Access token và refreshToken không được ghi vào localStorage (chống XSS đọc token).
    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(localStorage.getItem('refreshToken')).toBeNull()
  })

  it('cookie hết hạn/bị thu hồi (refresh trả 401) thì xóa phiên và về trang đăng nhập', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue(
      new AxiosError('invalid', '401', undefined, null, {
        status: 401, statusText: 'Unauthorized', data: {}, headers: {}, config: {} as InternalAxiosRequestConfig,
      }),
    )

    await expect(axiosInstance.get('/games')).rejects.toBeInstanceOf(AxiosError)

    expect(getStoredAccessToken()).toBeNull()
    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(window.location.assign).toHaveBeenCalledWith('/login')
  })

  it('hai request 401 đồng thời dùng chung đúng 1 lượt POST /auth/refresh (single-flight)', async () => {
    let attempts = 0
    axiosInstance.defaults.adapter = async (config) => {
      attempts += 1
      seenAuthHeaders.push(config.headers.Authorization as string | undefined)
      if (config.headers.Authorization === 'Bearer old-access') {
        throw new AxiosError('expired', '401', config, null, {
          status: 401, statusText: 'Unauthorized', data: {}, headers: {}, config,
        })
      }
      return { status: 200, statusText: 'OK', data: { url: config.url }, headers: {}, config }
    }

    let resolveRefresh!: (value: unknown) => void
    const refresh = vi.spyOn(axios, 'post').mockImplementation(
      () => new Promise((resolve) => { resolveRefresh = resolve }) as never,
    )

    const p1 = axiosInstance.get('/games')
    const p2 = axiosInstance.get('/classrooms')
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))
    resolveRefresh({ data: { data: { accessToken: 'shared-new-access' } } })

    const [r1, r2] = await Promise.all([p1, p2])
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(attempts).toBe(4)
    expect(r1.data).toEqual({ url: '/games' })
    expect(r2.data).toEqual({ url: '/classrooms' })
    expect(getStoredAccessToken()).toBe('shared-new-access')
  })

  it('lỗi mạng/500 khi refresh không xóa phiên và không chuyển về trang đăng nhập', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue(
      new AxiosError('server error', '500', undefined, null, {
        status: 500, statusText: 'Internal Server Error', data: {}, headers: {}, config: {} as InternalAxiosRequestConfig,
      }),
    )

    await expect(axiosInstance.get('/games')).rejects.toBeInstanceOf(AxiosError)

    expect(getStoredAccessToken()).toBe('old-access')
    expect(hasStoredSessionHint()).toBe(true)
    expect(window.location.assign).not.toHaveBeenCalled()
  })
})

describe('đăng xuất hoặc đổi tài khoản trong lúc đang làm mới token', () => {
  it('refresh trả về sau khi đã đăng xuất thì không ghi lại access token, không retry và không đá về /login nếu đã ở trang khác', async () => {
    vi.spyOn(axios, 'post').mockImplementation(async () => {
      // Giáo viên bấm Đăng xuất (phiên ở máy bị xóa) trong lúc refresh còn chờ.
      localStorage.clear()
      return { data: { data: { accessToken: 'late-access' } } }
    })

    await expect(axiosInstance.get('/games')).rejects.toBeInstanceOf(SessionEndedDuringRefreshError)

    expect(getStoredAccessToken()).toBeNull()
    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(seenAuthHeaders).toEqual(['Bearer old-access'])
    expect(window.location.assign).not.toHaveBeenCalled()
  })

  it('đăng nhập phiên mới trong lúc refresh 401 cũ còn chờ thì lỗi từ refresh cũ không xóa phiên mới và không dùng chung promise cũ', async () => {
    let rejectOldRefresh!: (reason?: unknown) => void
    let callCount = 0
    const refresh = vi.spyOn(axios, 'post').mockImplementation(() => {
      callCount += 1
      if (callCount === 1) {
        return new Promise((_, reject) => { rejectOldRefresh = reject }) as never
      }
      return Promise.resolve({
        data: { data: { accessToken: 'new-session-refreshed', teacher: { teacherId: 't2', email: 'b@truong.edu.vn' } } },
      }) as never
    })

    const staleRequest = axiosInstance.get('/games').catch((err) => err)
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1))

    // Giáo viên khác đăng nhập phiên mới trong lúc refresh cũ còn treo.
    storeSession({ teacherId: 't2', email: 'b@truong.edu.vn' }, 'new-session-access', { newSession: true })

    // Phiên mới gặp 401 phải gửi refresh riêng, không dùng lại promise cũ đang treo.
    seenAuthHeaders.length = 0
    const freshResponse = await axiosInstance.get('/classrooms')
    expect(freshResponse.data).toEqual({ ok: true })
    expect(refresh).toHaveBeenCalledTimes(2)

    // Bây giờ refresh cũ mới trả 401: không được xóa phiên mới hay điều hướng /login.
    rejectOldRefresh(
      new AxiosError('revoked', '401', undefined, null, {
        status: 401, statusText: 'Unauthorized', data: {}, headers: {}, config: {} as InternalAxiosRequestConfig,
      }),
    )
    await staleRequest

    expect(getStoredAccessToken()).toBe('new-session-refreshed')
    expect(window.location.assign).not.toHaveBeenCalled()
  })

  it('refresh trả về tài khoản khác (máy dùng chung đổi người ở tab khác) thì xóa RAM tab cũ, không xóa cờ tab mới và không retry request cũ', async () => {
    const markerBefore = localStorage.getItem(SESSION_HINT_KEY)
    vi.spyOn(axios, 'post').mockResolvedValue({
      data: {
        data: {
          accessToken: 'token-of-teacher-b',
          teacher: { teacherId: 't2', email: 'b@truong.edu.vn', role: 'ROLE_ADMIN' },
        },
      },
    })

    await expect(axiosInstance.get('/games')).rejects.toBeInstanceOf(SessionEndedDuringRefreshError)

    expect(getStoredAccessToken()).toBeNull()
    expect(seenAuthHeaders).toEqual(['Bearer old-access'])
    expect(localStorage.getItem(SESSION_HINT_KEY)).toBe(markerBefore)
    expect(window.location.assign).not.toHaveBeenCalled()
  })
})

describe('logoutTeacher', () => {
  it('gửi POST /auth/logout qua axiosInstance kèm Bearer và cookie (withCredentials)', async () => {
    const calls: InternalAxiosRequestConfig[] = []
    axiosInstance.defaults.adapter = async (config) => {
      calls.push(config)
      return { status: 204, statusText: 'No Content', data: '', headers: {}, config }
    }

    await logoutTeacher()

    expect(calls).toHaveLength(1)
    expect(calls[0].method).toBe('post')
    expect(calls[0].url).toBe('/auth/logout')
    expect(calls[0].headers.Authorization).toBe('Bearer old-access')
    expect(calls[0].withCredentials).toBe(true)
  })
})
