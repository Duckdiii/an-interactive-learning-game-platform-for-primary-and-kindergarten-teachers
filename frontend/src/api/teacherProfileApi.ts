import type { ApiSuccessResponse } from '../types/api'
import axiosInstance from './axiosInstance'

export type TeacherGender = 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY'

export interface TeacherProfile {
  fullName?: string
  avatar?: string | null
  gender?: TeacherGender | null
  school: string | null
  textbook: string | null
  voice: string | null
  subject: string | null
  gradeLevel: string | null
}

export type TeacherProfileUpdate = Omit<TeacherProfile, 'gender' | 'fullName'> & {
  fullName?: string | null
  gender?: TeacherGender | 'UNSPECIFIED' | null
}

export interface SavedSuggestion {
  id: string
  topic: string
}

export async function fetchTeacherProfile() {
  const response = await axiosInstance.get<ApiSuccessResponse<TeacherProfile>>('/teacher/profile')
  return response.data.data
}

export async function saveTeacherProfile(input: TeacherProfileUpdate) {
  const response = await axiosInstance.post<ApiSuccessResponse<TeacherProfile>>('/teacher/profile', input)
  return response.data.data
}

export async function resetTeacherProfile() {
  await axiosInstance.delete('/teacher/profile')
}

export async function fetchSavedSuggestions() {
  const response = await axiosInstance.get<ApiSuccessResponse<SavedSuggestion[]>>('/teacher/suggestions')
  return response.data.data
}

export async function rememberSuggestion(topic: string) {
  await axiosInstance.post('/teacher/suggestions', { topic })
}

export async function forgetSuggestion(id: string | null) {
  await axiosInstance.delete(id === null ? '/teacher/suggestions' : '/teacher/suggestions/' + encodeURIComponent(id))
}
