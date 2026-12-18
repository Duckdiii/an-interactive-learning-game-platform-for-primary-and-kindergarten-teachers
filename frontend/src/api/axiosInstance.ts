import axios from 'axios'
import type { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { ROUTES } from '../routes/paths'
import type { AuthUser } from '../types/auth'
import {
  clearLocalTabSession,
  clearStoredSession,
  getInMemoryTeacherId,
  getSessionGeneration,
  getStoredAccessToken,
  isSessionActiveForRefresh,
  storeAccessToken,
  storeSession,
} from '../utils/authStorage'

const baseURL = import.meta.env.VITE_API_BASE_URL?.trim() || (import.meta.env.DEV ? 'http://localhost:8080/api' : '/api')

// withCredentials: Backend khác origin, phải bật thì trình duyệt mới nhận Set-Cookie refresh_token khi đăng nhập
// và gửi lại cookie đó (Path=/api/auth) khi làm mới/đăng xuất.
const axiosInstance = axios.create({ baseURL, withCredentials: true })

// Refresh treo thì mọi request đang chờ nó (kể cả đăng xuất) treo theo; hết giờ thì các request đó bị từ chối.
export const REFRESH_TIMEOUT_MS = 10_000

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
}

// Refresh token mới không nằm trong body: Backend xoay vòng nó qua Set-Cookie.
interface RefreshResponse {
  data: {
    accessToken: string
    teacher?: AuthUser
  }
}

export interface RefreshedSession {
  accessToken: string
  teacher?: AuthUser
}

// Lỗi cục bộ khi phiên đã đổi/đăng xuất trong lúc chờ refresh: không phải lỗi cookie từ server và không được xóa phiên mới.
export class SessionEndedDuringRefreshError extends Error {
  constructor(message = 'Session ended while refreshing') {
    super(message)
    this.name = 'SessionEndedDuringRefreshError'
  }
}

// Single-flight gắn với sessionGeneration: gộp các lượt /auth/refresh cùng một thế hệ phiên (nhiều 401 hoặc StrictMode)
// nhưng không để phiên mới vừa đăng nhập dùng nhầm promise cũ đang treo của phiên trước.
let inFlightRefresh: Promise<RefreshedSession> | null = null
let inFlightGeneration: number | null = null

const publicAuthEndpoints = [
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/reset-password/validate',
]

function isPublicAuthRequest(config: InternalAxiosRequestConfig) {
  return publicAuthEndpoints.some((endpoint) => config.url?.endsWith(endpoint))
}

function setAuthorizationHeader(
  config: InternalAxiosRequestConfig,
  accessToken: string,
) {
  config.headers.Authorization = `Bearer ${accessToken}`
}

export function isRefreshCredentialFailure(error: unknown): boolean {
  if (error instanceof SessionEndedDuringRefreshError) {
    return false
  }
  if (!axios.isAxiosError(error)) {
    return true
  }
  const status = error.response?.status
  return status === 400 || status === 401 || status === 403
}

function expireSession() {
  clearStoredSession()

  if (window.location.pathname !== ROUTES.login) {
    window.location.assign(ROUTES.login)
  }
}

export function refreshAuthSession(): Promise<RefreshedSession> {
  const startGeneration = getSessionGeneration()
  if (inFlightRefresh && inFlightGeneration === startGeneration) {
    return inFlightRefresh
  }

  const expectedTeacherId = getInMemoryTeacherId()

  const currentPromise: Promise<RefreshedSession> = (async () => {
    // Không có body và không gửi Authorization: Backend chỉ đọc cookie refresh_token HttpOnly.
    const response = await axios.post<RefreshResponse>(
      `${baseURL}/auth/refresh`,
      undefined,
      { withCredentials: true, timeout: REFRESH_TIMEOUT_MS },
    )
    const { accessToken, teacher } = response.data.data

    if (!accessToken) {
      throw new Error('Refresh response did not include an access token')
    }
    // Giáo viên đã đăng xuất hoặc đổi phiên (ở tab này hoặc tab khác) trong lúc chờ refresh: không ghi lại token cũ.
    if (getSessionGeneration() !== startGeneration || !isSessionActiveForRefresh()) {
      throw new SessionEndedDuringRefreshError()
    }
    // Bảo vệ máy dùng chung: cookie đã đổi sang tài khoản khác ở tab khác thì không ghi đè hay gửi lại request của tài khoản cũ.
    if (expectedTeacherId && teacher?.teacherId && teacher.teacherId !== expectedTeacherId) {
      clearLocalTabSession()
      throw new SessionEndedDuringRefreshError('Session account changed while refreshing')
    }

    if (teacher) {
      storeSession(teacher, accessToken)
    } else {
      storeAccessToken(accessToken)
    }

    return { accessToken, teacher }
  })().finally(() => {
    if (inFlightRefresh === currentPromise) {
      inFlightRefresh = null
      inFlightGeneration = null
    }
  })

  inFlightRefresh = currentPromise
  inFlightGeneration = startGeneration

  return currentPromise
}

axiosInstance.interceptors.request.use((config) => {
  const accessToken = getStoredAccessToken()

  if (accessToken && !isPublicAuthRequest(config)) {
    setAuthorizationHeader(config, accessToken)
  }

  return config
})

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      isPublicAuthRequest(originalRequest) ||
      originalRequest._retry
    ) {
      return Promise.reject(error)
    }

    originalRequest._retry = true
    const requestGeneration = getSessionGeneration()

    try {
      const { accessToken } = await refreshAuthSession()
      setAuthorizationHeader(originalRequest, accessToken)
      return axiosInstance(originalRequest)
    } catch (refreshError) {
      // Chỉ đăng xuất & chuyển về /login nếu chưa có phiên mới hơn và lỗi thực sự là lỗi xác thực từ server.
      if (getSessionGeneration() === requestGeneration && isRefreshCredentialFailure(refreshError)) {
        expireSession()
      }
      return Promise.reject(refreshError)
    }
  },
)

export default axiosInstance
