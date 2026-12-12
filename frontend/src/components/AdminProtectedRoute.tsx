import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { ROUTES } from '../routes/paths'

export default function AdminProtectedRoute({ children }: { children: ReactNode }) {
  const { user, token, isRestoring } = useAuth()
  const location = useLocation()

  if (isRestoring) {
    return (
      <div role="status" aria-live="polite" className="p-8 text-center text-sm text-ink-soft">
        Đang khôi phục phiên đăng nhập…
      </div>
    )
  }

  if (!user || !token) {
    return (
      <Navigate
        to={ROUTES.login}
        replace
        state={{ from: location.pathname }}
      />
    )
  }

  if (user.role !== 'ROLE_ADMIN') {
    return <Navigate to={ROUTES.dashboard} replace />
  }

  return <>{children}</>
}
