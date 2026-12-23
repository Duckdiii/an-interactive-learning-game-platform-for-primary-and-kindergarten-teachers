import axiosInstance from './axiosInstance'
import type { ApiSuccessResponse } from '../types/api'
import type { FeedbackCategory, FeedbackStatus } from '../constants/feedback'

interface FeedbackFields {
  category: FeedbackCategory
  message: string
  rating: number | null
}

export interface FeedbackInput extends FeedbackFields {
  requestId: string
  imageUrls?: string[]
  fromTeacher?: boolean
}

interface FeedbackItem extends Omit<FeedbackFields, 'rating'> {
  rating?: number | null
  id: string
  status: FeedbackStatus
  createdAt: string
  imageUrls?: string[]
  fromTeacher?: boolean
}

interface FeedbackPage {
  page: number
  size: number
  totalItems: number
  totalPages: number
  items: FeedbackItem[]
}

export async function sendFeedback(input: FeedbackInput) {
  await axiosInstance.post('/feedback', input)
}

export async function listFeedback(category: FeedbackCategory | '', status: FeedbackStatus | '', page: number) {
  const response = await axiosInstance.get<ApiSuccessResponse<FeedbackPage>>('/admin/feedback', {
    params: { category: category || undefined, status: status || undefined, page },
  })
  return response.data.data
}

export async function updateFeedbackStatus(id: string, status: FeedbackStatus) {
  await axiosInstance.put(`/admin/feedback/${encodeURIComponent(id)}/status`, { status })
}
