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

/** Thời gian chơi ước tính mỗi câu của kiểu chơi hiện tại, để hiện "khoảng X phút". */
export interface UnderstandingTiming {
  secondsPerQuestion: number
}

export interface GameUnderstandingResponse {
  reply: string
  question: ClarifyingQuestion | null
  understanding: GameUnderstanding
  ready: boolean
  timing?: UnderstandingTiming
}
