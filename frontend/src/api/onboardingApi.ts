import type { ApiSuccessResponse } from '../types/api'
import axiosInstance from './axiosInstance'

export type OnboardingStep = 'CREATE' | 'PLAY' | 'SAVE' | 'COMPLETE'
export type OnboardingAction = 'START' | 'RESTART' | 'DEFER' | 'CREATED' | 'PLAYED' | 'SAVED'

export interface TeacherOnboarding {
  step: OnboardingStep
  gameId: string | null
  showInvitation: boolean
  dismissed: boolean
}

export async function fetchOnboarding() {
  const { data } = await axiosInstance.get<ApiSuccessResponse<TeacherOnboarding>>('/teacher/onboarding')
  return data.data
}

export async function updateOnboarding(input: { action: OnboardingAction; gameId?: string }) {
  const { data } = await axiosInstance.post<ApiSuccessResponse<TeacherOnboarding>>('/teacher/onboarding', input)
  return data.data
}
