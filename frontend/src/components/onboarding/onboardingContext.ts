import { createContext, useContext } from 'react'
import type { OnboardingAction, TeacherOnboarding } from '../../api/onboardingApi'

interface OnboardingContextValue {
  progress: TeacherOnboarding | undefined
  active: boolean
  loading: boolean
  pending: boolean
  error: boolean
  change: (action: OnboardingAction, gameId?: string) => Promise<TeacherOnboarding | undefined>
  leave: () => void
  reload: () => void
}

export const OnboardingContext = createContext<OnboardingContextValue | null>(null)
export const useOnboarding = () => useContext(OnboardingContext)
