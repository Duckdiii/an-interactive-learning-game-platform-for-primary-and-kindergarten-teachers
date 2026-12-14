export const FEEDBACK_CATEGORIES = {
  BUG: 'Báo lỗi',
  SUGGESTION: 'Đề xuất tính năng',
  GENERAL: 'Góp ý chung',
} as const

export const FEEDBACK_STATUSES = {
  NEW: 'Mới',
  IN_REVIEW: 'Đang xem xét',
  RESOLVED: 'Đã xử lý',
} as const

export type FeedbackCategory = keyof typeof FEEDBACK_CATEGORIES
export type FeedbackStatus = keyof typeof FEEDBACK_STATUSES
export const FEEDBACK_MAX_LENGTH = 2000
