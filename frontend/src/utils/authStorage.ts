import type { AuthUser } from '../types/auth'

// Access token và thông tin người dùng chỉ giữ trong bộ nhớ RAM (in-memory) để tránh lộ qua XSS đọc localStorage.
// Refresh token nằm trong cookie HttpOnly do Backend đặt, JS không đọc được.
// localStorage chỉ giữ một mã phiên không nhạy cảm (`auth_session_active`) đổi mới mỗi lần đăng nhập để:
// (1) biết trình duyệt có phiên cần khôi phục qua cookie HttpOnly khi tải lại trang,
// (2) đồng bộ đăng xuất và phát hiện đổi tài khoản giữa các tab trên máy dùng chung ở trường.
export const SESSION_HINT_KEY = 'auth_session_active'

// Các khóa của phiên bản cũ, giữ lại chỉ để dọn sạch khỏi máy đã đăng nhập trước đó.
const LEGACY_KEYS = [
  'auth_user',
  'accessToken',
  'refreshToken',
  'auth_token',
] as const

interface StoredSession {
  user: AuthUser | null
  accessToken: string | null
}

export interface StoreSessionOptions {
  // Đặt true khi giáo viên thực hiện đăng nhập mới: sinh mã phiên mới để mọi tab cũ của người trước bị đăng xuất ngay.
  newSession?: boolean
}

let inMemoryUser: AuthUser | null = null
let inMemoryAccessToken: string | null = null
let inMemorySessionMarker: string | null = null
let hintPersisted = false
let sessionGeneration = 0
const listeners = new Set<() => void>()

function createSessionMarker(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function notifyListeners() {
  listeners.forEach((listener) => listener())
}

function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSetItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    // Trình duyệt chặn lưu trữ: vẫn giữ phiên trong bộ nhớ tab hiện tại.
    return false
  }
}

function safeRemoveItem(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage.
  }
}

function removeLegacyStorageKeys() {
  LEGACY_KEYS.forEach((key) => safeRemoveItem(key))
}

function readStoredHintMarker(): string | null {
  const value = safeGetItem(SESSION_HINT_KEY)
  return value && value.trim().length > 0 ? value : null
}

function isSessionInvalidatedExternally(): boolean {
  if (!hintPersisted) {
    return false
  }
  const currentMarker = readStoredHintMarker()
  if (!currentMarker) {
    return true
  }
  return inMemorySessionMarker !== null && currentMarker !== inMemorySessionMarker
}

export function hasStoredSessionHint(): boolean {
  return readStoredHintMarker() !== null || safeGetItem('auth_user') !== null
}

export function matchesActiveSessionMarker(marker: string | null): boolean {
  if (!marker || marker.trim().length === 0) {
    return false
  }
  if (inMemorySessionMarker === null) {
    return true
  }
  return marker === inMemorySessionMarker
}

export function getInMemoryTeacherId(): string | null {
  return inMemoryUser?.teacherId ?? null
}

// Kiểm tra phiên còn hợp lệ để nhận kết quả refresh (kể cả khi trình duyệt chặn localStorage).
export function isSessionActiveForRefresh(): boolean {
  if (isSessionInvalidatedExternally()) {
    return false
  }
  if (hasStoredSessionHint()) {
    return true
  }
  return inMemoryAccessToken !== null && !hintPersisted
}

export function getSessionGeneration(): number {
  return sessionGeneration
}

export function subscribeAuthStorage(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function readStoredSession(): StoredSession {
  const existingMarker = readStoredHintMarker()
  const hadLegacyUser = existingMarker === null && safeGetItem('auth_user') !== null
  if (hadLegacyUser) {
    const migratedMarker = createSessionMarker()
    hintPersisted = safeSetItem(SESSION_HINT_KEY, migratedMarker)
  }
  removeLegacyStorageKeys()

  if (isSessionInvalidatedExternally()) {
    inMemoryUser = null
    inMemoryAccessToken = null
    inMemorySessionMarker = null
    hintPersisted = false
    return { user: null, accessToken: null }
  }

  if (!inMemoryUser || !inMemoryAccessToken) {
    return { user: null, accessToken: null }
  }

  return { user: inMemoryUser, accessToken: inMemoryAccessToken }
}

export function getStoredAccessToken(): string | null {
  if (!inMemoryAccessToken || isSessionInvalidatedExternally()) {
    return null
  }
  return inMemoryAccessToken
}

export function storeSession(
  user: AuthUser,
  accessToken: string,
  options?: StoreSessionOptions,
) {
  const marker = options?.newSession
    ? createSessionMarker()
    : (readStoredHintMarker() ?? inMemorySessionMarker ?? createSessionMarker())

  inMemoryUser = user
  inMemoryAccessToken = accessToken
  inMemorySessionMarker = marker
  sessionGeneration += 1
  hintPersisted = safeSetItem(SESSION_HINT_KEY, marker)
  removeLegacyStorageKeys()
  notifyListeners()
}

export function storeAccessToken(accessToken: string) {
  const marker = readStoredHintMarker() ?? inMemorySessionMarker ?? createSessionMarker()
  inMemoryAccessToken = accessToken
  inMemorySessionMarker = marker
  sessionGeneration += 1
  hintPersisted = safeSetItem(SESSION_HINT_KEY, marker)
  removeLegacyStorageKeys()
  notifyListeners()
}

// Chỉ xóa trạng thái RAM của tab hiện tại (không xóa cờ phiên của người dùng mới ở tab khác).
export function clearLocalTabSession() {
  inMemoryUser = null
  inMemoryAccessToken = null
  inMemorySessionMarker = null
  hintPersisted = false
  sessionGeneration += 1
  removeLegacyStorageKeys()
  notifyListeners()
}

export function clearStoredSession() {
  inMemoryUser = null
  inMemoryAccessToken = null
  inMemorySessionMarker = null
  hintPersisted = false
  sessionGeneration += 1
  safeRemoveItem(SESSION_HINT_KEY)
  removeLegacyStorageKeys()
  notifyListeners()
}
