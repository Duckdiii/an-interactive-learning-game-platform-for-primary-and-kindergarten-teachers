import type { GameType, QuestionDsl } from '../../../types/game-dsl.types'
import type { AnswerPayload, AnswerResult, StudentVisualClozeImagePlacement } from '../../../types/game-student.types'
import { gradeImagePlacement } from '../../../games/visual-cloze-image/gradeImagePlacement'
// Chấm cục bộ trong trình soạn thảo (chế độ xem trước): không có phiên chơi, không gọi API. Chỉ dùng phần chấm THUẦN của mock
// (`LOCAL_GRADERS`), không kéo theo `mockPlayerApi`. Nó nằm trong bản build thật vì đó là logic, không phải dữ liệu mẫu.
import { LOCAL_GRADERS } from '../../../player/api/localGrading'
import { PLAYABLE_ORIENTATION } from '../../../player/renderers'

export type PreviewDevice = 'tv' | 'tablet' | 'phone'

export const PREVIEW_DEVICES: readonly PreviewDevice[] = ['tv', 'tablet', 'phone']
export const PREVIEW_FRAME_PATH = '/preview-frame'
export const DEFAULT_PREVIEW_DEVICE: PreviewDevice = 'tablet'

/** Kích thước thiết kế (px) của từng thiết bị; điện thoại dọc, trừ loại game cần màn ngang thì xoay ngang. */
export function previewDeviceSize(gameType: GameType, device: PreviewDevice): { width: number; height: number } {
  if (device === 'tv') return { width: 1280, height: 720 }

  if (device === 'tablet') return { width: 1024, height: 768 }

  return PLAYABLE_ORIENTATION[gameType] === 'landscape' ? { width: 844, height: 390 } : { width: 390, height: 844 }
}

/** Seed cố định theo id câu: thứ tự xáo giống nhau mỗi lần dựng lại. */
export const previewSeed = (question: QuestionDsl) => `preview-${question.id}`

export const toPreviewStudentQuestion = (gameType: GameType, question: QuestionDsl) =>
  LOCAL_GRADERS[gameType].toStudent(question, previewSeed(question))

/** Đáp án đúng theo hình dạng máy chủ trả, dùng cho màn xem lại khi chạy cục bộ. */
export const previewCorrectAnswer = (gameType: GameType, question: QuestionDsl) => LOCAL_GRADERS[gameType].correct(question, previewSeed(question))

export function gradePreviewAnswer(gameType: GameType, question: QuestionDsl, answer: AnswerPayload): AnswerResult {
  const explanation = question.explanation?.trim() || null
  if (gameType === 'VISUAL_CLOZE' && 'sceneImageUrl' in question) {
    const result = gradeImagePlacement(question, answer, []).result
    return { ...result, explanation: !result.retryable && result.correctAnswer ? explanation : null }
  }
  const handler = LOCAL_GRADERS[gameType]
  const seed = previewSeed(question)
  const isCorrect = 'outcome' in answer ? false : handler.isCorrect(question, seed, answer)

  return {
    status: isCorrect ? 'CORRECT' : 'INCORRECT',
    isCorrect,
    pointsEarned: isCorrect ? question.points : 0,
    totalScore: isCorrect ? question.points : 0,
    correctAnswer: previewCorrectAnswer(gameType, question),
    explanation: 'outcome' in answer ? null : explanation,
  }
}

/** One question/attempt owns its accepted placements; no global preview state. */
export function createPreviewGrader(gameType: GameType, question: QuestionDsl) {
  let accepted: StudentVisualClozeImagePlacement[] = []
  let terminal: AnswerResult | null = null
  const explanation = question.explanation?.trim() || null
  return (answer: AnswerPayload): AnswerResult => {
    if (terminal) return terminal
    let result: AnswerResult
    if (gameType === 'VISUAL_CLOZE' && 'sceneImageUrl' in question) {
      const grade = gradeImagePlacement(question, answer, accepted)
      accepted = grade.acceptedPlacements
      result = {
        ...grade.result,
        explanation: !grade.result.retryable && grade.result.correctAnswer ? explanation : null,
      }
    } else result = gradePreviewAnswer(gameType, question, answer)
    if (!result.retryable) terminal = result
    return result
  }
}
