import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import {
  isRefreshCredentialFailure,
  logoutTeacher,
  refreshTeacherSession,
} from '../api/authApi'
import { AuthContextObject } from './authContextObject'
import type { AuthSession, AuthUser } from '../types/auth'
import { clearAllDrafts, clearDraftsExcept } from '../utils/draftStorage'
import { clearNewGames } from '../utils/newGames'
import {
  clearLocalTabSession,
  clearStoredSession,
  getSessionGeneration,
  hasStoredSessionHint,
  matchesActiveSessionMarker,
  readStoredSession,
  SESSION_HINT_KEY,
  storeSession,
  subscribeAuthStorage,
} from '../utils/authStorage'

function createInitialState(): { session: AuthSession; needsRestore: boolean } {
  const storedSession = readStoredSession()
  const needsRestore = storedSession.accessToken === null && hasStoredSessionHint()

  return {
    session: {
      user: storedSession.user,
      token: storedSession.accessToken,
    },
    needsRestore,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(createInitialState)
  const [session, setSession] = useState<AuthSession>(initial.session)
  const [isRestoring, setIsRestoring] = useState<boolean>(initial.needsRestore)

  useEffect(() => {
    const syncFromStorage = () => {
      const stored = readStoredSession()
      setSession({ user: stored.user, token: stored.accessToken })
    }

    const unsubscribe = subscribeAuthStorage(syncFromStorage)

    // Đồng bộ đăng xuất hoặc đổi tài khoản giữa các tab trên máy dùng chung ở trường:
    // chỉ xóa RAM của tab hiện tại, không xóa cờ phiên mới của tab vừa đăng nhập.
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === SESSION_HINT_KEY) {
        if (!matchesActiveSessionMarker(event.newValue)) {
          clearLocalTabSession()
        }
      }
    }

    window.addEventListener('storage', handleStorage)
    return () => {
      unsubscribe()
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  useEffect(() => {
    if (!initial.needsRestore) {
      return
    }

    let cancelled = false
    const restoreGeneration = getSessionGeneration()

    refreshTeacherSession()
      .then(() => {
        if (cancelled) return
        const restored = readStoredSession()
        setSession({ user: restored.user, token: restored.accessToken })
      })
      .catch((error) => {
        // Nếu giáo viên đã kịp đăng nhập/đăng xuất mới trong lúc refresh cũ còn chờ thì không ghi đè phiên mới.
        if (cancelled || getSessionGeneration() !== restoreGeneration) return
        if (isRefreshCredentialFailure(error)) {
          clearStoredSession()
        }
        setSession({ user: null, token: null })
      })
      .finally(() => {
        if (!cancelled) {
          setIsRestoring(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [initial.needsRestore])

  const login = (user: AuthUser, token: string) => {
    setIsRestoring(false)
    storeSession(user, token, { newSession: true })
    setSession({ user, token })
    // Phiên của người trước có thể hết hạn (401) mà chưa đăng xuất nên còn bản sao lưu: người mới đăng nhập thì dọn, chỉ giữ của chính mình.
    clearDraftsExcept(user.teacherId)
    // Dấu "Mới" của người trước cũng không được để lại cho người sau.
    clearNewGames()
  }

  const logout = async () => {
    const logoutGeneration = getSessionGeneration()
    // Thu hồi refresh token ở server trước khi xóa access token (API cần nó). Lỗi mạng/401 vẫn xóa phiên ở máy:
    // refresh token còn sót thì tự hết hạn, còn để giáo viên kẹt ở trạng thái đăng nhập trên máy dùng chung thì tệ hơn.
    try {
      await logoutTeacher()
    } catch {
      // Bỏ qua có chủ đích, xem chú thích trên.
    }
    // Nếu trong lúc chờ API logout đã có phiên đăng nhập mới thì không xóa đè phiên mới đó.
    if (getSessionGeneration() !== logoutGeneration) {
      return
    }
    setIsRestoring(false)
    clearStoredSession()
    setSession({ user: null, token: null })
    // Máy dùng chung ở trường: không để lại bản sao lưu nội dung của giáo viên vừa đăng xuất.
    clearAllDrafts()
    // Máy dùng chung: dấu "Mới" (game vừa tạo) của giáo viên vừa đăng xuất không được còn lại.
    clearNewGames()
  }

  return (
    <AuthContextObject.Provider
      value={{
        user: session.user,
        token: session.token,
        isRestoring,
        login,
        logout,
      }}
    >
      {children}
    </AuthContextObject.Provider>
  )
}
