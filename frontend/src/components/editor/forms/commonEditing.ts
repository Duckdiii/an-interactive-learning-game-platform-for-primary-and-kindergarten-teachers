import type { QuestionDsl } from '../../../types/game-dsl.types'
import { handwashingListeningAudio } from '../../../utils/handwashing'

// Phép sửa các trường CHUNG của mọi câu hỏi (thời gian, điểm, lời đọc, mô tả hình): hàm thuần dùng cho form của mọi loại game.
export const setTimeLimit = <T extends QuestionDsl>(question: T, timeLimitSeconds: number): T => ({ ...question, timeLimitSeconds })

export const setPoints = <T extends QuestionDsl>(question: T, points: number): T => ({ ...question, points })

export type MediaUrlField = 'imageUrl' | 'audioUrl'

/** Gắn (hoặc gỡ, khi `url` là undefined) ảnh/âm thanh của câu. Là bản vá lên câu HIỆN HÀNH nên tải tệp xong chậm cũng không ghi đè các sửa đổi khác. */
export function setMediaUrl<T extends QuestionDsl>(question: T, field: MediaUrlField, url: string | undefined): T {
  const { [field]: _removed, ...rest } = question

  return (url ? { ...rest, [field]: url } : rest) as T
}

export type OptionalTextField = 'audioText' | 'visualPrompt' | 'explanation'

/** Sửa lời đọc, mô tả hình hoặc giải thích/gợi ý. Nội dung rỗng thì BỎ HẲN trường (schema không cho chuỗi rỗng); các loại bắt buộc trường này sẽ được bộ kiểm tra báo "cần nhập". */
export function setOptionalText<T extends QuestionDsl>(question: T, field: OptionalTextField, value: string): T {
  const trimmed = value.trim()
  const current = field === 'audioText' && trimmed !== (question.audioText ?? '').trim() && question.audioUrl === handwashingListeningAudio
    ? setMediaUrl(question, 'audioUrl', undefined)
    : question
  const { [field]: _removed, ...rest } = current

  return (trimmed === '' ? rest : { ...rest, [field]: trimmed }) as T
}
