// Kiểu của `POST /games/understand` (docs/openapi/openapi.yaml): khung chat tạo game và thẻ "Hệ thống hiểu như sau".

export interface ChatTurn {
  role: 'TEACHER' | 'ASSISTANT'
  text: string
}

export interface UnsupportedNeed {
  need: string
  fallback: string
}

export interface GameUnderstanding {
  learningGoal: string
  childAction: string
  content: string[]
  setting: string
  gameType: string
  alternativeGameTypes: string[]
  unsupported: UnsupportedNeed[]
  assumptions: string[]
  /** Số câu game sẽ tạo (1-20); máy chủ đã cắt về trần thời gian chơi. */
  questionCount?: number
  /** false: chơi không đếm ngược. */
  timerEnabled?: boolean
}

export interface UnderstandGameRequest {
  subject: string
  gradeLevel: string
  messages: ChatTurn[]
  understanding?: GameUnderstanding
}

export interface ClarifyingQuestion {
  text: string
  quickReplies: string[]
}

/** Trần số câu của kiểu chơi và khối lớp hiện tại (ngân sách thời gian chơi). */
export interface UnderstandingLimits {
  maxQuestions: number
  secondsPerQuestion: number
  budgetMinutes: number
}

export interface GameUnderstandingResponse {
  reply: string
  question: ClarifyingQuestion | null
  understanding: GameUnderstanding
  ready: boolean
  limits?: UnderstandingLimits
}
