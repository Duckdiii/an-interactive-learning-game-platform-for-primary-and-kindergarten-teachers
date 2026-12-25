import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchSavedSuggestions, fetchTeacherProfile, forgetSuggestion, rememberSuggestion, resetTeacherProfile, saveTeacherProfile,
} from '../api/teacherProfileApi'
import type { TeacherProfileUpdate } from '../api/teacherProfileApi'
import { viText } from '../constants/viText'
import { useAuth } from './useAuth'
import { useTeacherIdentity } from './useTeacherIdentity'

const profileKey = (owner: string | null) => ['teacherProfile', owner] as const
const suggestionsKey = (owner: string | null) => ['teacherSuggestions', owner] as const

export function useTeacherProfile() {
  const { cacheOwner } = useTeacherIdentity()

  return useQuery({ queryKey: profileKey(cacheOwner), queryFn: fetchTeacherProfile, enabled: cacheOwner !== null, retry: false })
}

/** "thầy" hoặc "cô" theo hồ sơ; chưa chọn giới tính thì undefined. */
export function useHonorific() {
  const profile = useTeacherProfile()
  const gender = profile.isError ? undefined : profile.data?.gender
  return gender === 'MALE' || gender === 'FEMALE' ? viText.layout.teacherHonorific[gender] : undefined
}

export function useTeacherAddress() {
  const { user } = useAuth()
  const profile = useTeacherProfile()
  const firstName = (profile.data?.fullName ?? user?.fullName)?.trim().split(/\s+/).pop()
  const honorific = useHonorific()

  return [honorific, firstName].filter(Boolean).join(' ')
}

export function useSavedSuggestions() {
  const { cacheOwner } = useTeacherIdentity()

  return useQuery({ queryKey: suggestionsKey(cacheOwner), queryFn: fetchSavedSuggestions, enabled: cacheOwner !== null, retry: false })
}

export function useTeacherProfileActions() {
  const { cacheOwner } = useTeacherIdentity()
  const client = useQueryClient()
  const refreshSuggestions = () => client.invalidateQueries({ queryKey: suggestionsKey(cacheOwner) })

  return {
    save: useMutation({
      mutationFn: (input: TeacherProfileUpdate) => saveTeacherProfile(input),
      onSuccess: async (profile) => {
        const key = profileKey(cacheOwner)
        await client.cancelQueries({ queryKey: key, exact: true })
        client.setQueryData(key, profile)
      },
    }),
    reset: useMutation({
      mutationFn: () => resetTeacherProfile(),
      onSuccess: async () => {
        client.setQueryData(suggestionsKey(cacheOwner), [])
        await Promise.all([client.invalidateQueries({ queryKey: profileKey(cacheOwner) }), refreshSuggestions()])
      },
    }),
    remember: useMutation({ mutationFn: (topic: string) => rememberSuggestion(topic), onSuccess: refreshSuggestions }),
    forget: useMutation({ mutationFn: (id: string | null) => forgetSuggestion(id), onSuccess: refreshSuggestions }),
  }
}
