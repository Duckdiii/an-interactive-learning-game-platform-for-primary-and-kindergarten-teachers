import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router-dom'
import { fetchOnboarding, updateOnboarding } from '../../api/onboardingApi'
import type { OnboardingAction } from '../../api/onboardingApi'
import { useTeacherIdentity } from '../../hooks/useTeacherIdentity'
import { ROUTES } from '../../routes/paths'
import { OnboardingContext } from './onboardingContext'

export default function OnboardingProvider({ children }: { children: ReactNode }) {
  const { cacheOwner } = useTeacherIdentity()
  const location = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(location.search)
  const requested = params.get('guide') === '1'
  const key = ['teacher-onboarding', cacheOwner]
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: key,
    queryFn: fetchOnboarding,
    enabled: Boolean(cacheOwner) && (requested || location.pathname === ROUTES.dashboard),
    staleTime: 30_000,
    retry: false,
  })
  const mutation = useMutation({
    mutationFn: updateOnboarding,
    onSuccess: (progress) => queryClient.setQueryData(key, progress),
  })

  const change = async (action: OnboardingAction, gameId?: string) => {
    try {
      return await mutation.mutateAsync({ action, gameId })
    } catch {
      return undefined
    }
  }

  const leave = () => {
    params.delete('guide')
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: true })
    void change('DEFER')
  }

  return (
    <OnboardingContext.Provider
      value={{
        progress: query.data,
        active: requested && Boolean(query.data && !query.data.dismissed),
        loading: requested && query.isLoading,
        pending: mutation.isPending,
        error: query.isError || mutation.isError,
        change,
        leave,
        reload: () => { void query.refetch() },
      }}
    >
      {children}
    </OnboardingContext.Provider>
  )
}
