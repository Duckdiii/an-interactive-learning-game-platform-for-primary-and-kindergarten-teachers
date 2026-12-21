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
  /** Số câu game sẽ tạo (1-20), do giáo viên quyết định. */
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

/** Gợi ý số câu và thời gian chơi theo tuổi của kiểu chơi hiện tại (không phải trần: giáo viên quyết số câu, tối đa 20). */
export interface UnderstandingLimits {
  suggestedQuestions: number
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
