import { AUDIO_BUTTON_HEIGHT, ILLUSTRATION_SIZE, STAGE_WIDTH } from '../common/mediaLayout'
import { optionGridHeight } from '../common/optionGrid'
import type { PresentationLayout } from '../../types/game-dsl.types'

export const QUESTION_FONT_SIZE = 36
export const QUESTION_LEADING = 1.24
export const QUESTION_TEXT_WIDTH = STAGE_WIDTH - 80
const QUESTION_LINE_HEIGHT = 40
/** Ước lượng số ký tự tiếng Việt vừa một dòng chữ 32px rộng 720px (thiên về dư để không bị đè). */
const QUESTION_CHARS_PER_LINE = 30
const QUESTION_MAX_LINES = 6

const TOP_PADDING = 20
const BOTTOM_PADDING = 40
const SECTION_GAP = 16
const AUDIO_GAP_BELOW = 24
/** Đệm thêm quanh chiều cao chữ đã đo, phòng sai số làm tròn giữa các trình duyệt. */
const MEASURED_TEXT_PADDING = 8

export interface QuizLayoutInput {
  hasIllustration: boolean
  hasAudio: boolean
  optionCount: number
  questionLength: number
  /**
   * Chiều cao chữ câu hỏi đã đo thật (xem `measureWrappedTextHeight`). Có thì dùng số này; `null` hoặc
   * vắng thì quay về phép ước lượng theo `questionLength`.
   */
  measuredQuestionHeight?: number | null
  /** Bố cục lưới đáp án; vắng thì lưới 2 cột cũ. */
  optionLayout?: PresentationLayout
}

export interface QuizLayout {
  illustrationY: number | null
  questionY: number
  questionHeight: number
  audioButtonY: number | null
  optionsOriginY: number
  stageHeight: number
}

/**
 * Xếp các phần của màn Quiz nối tiếp nhau từ trên xuống: ảnh → câu hỏi → nút nghe lại → ô đáp án.
 * Mỗi phần bắt đầu ngay sau khi phần trước kết thúc nên không thể chồng lên nhau; chiều cao canvas
 * tính theo nội dung thay vì hằng số (lỗi cũ: nút loa bị ô đáp án đè vì mỗi vị trí là một số cố định).
 */
export function computeQuizLayout({
  hasIllustration,
  hasAudio,
  optionCount,
  questionLength,
  measuredQuestionHeight,
  optionLayout = 'row',
}: QuizLayoutInput): QuizLayout {
  let y = TOP_PADDING

  let illustrationY: number | null = null
  if (hasIllustration) {
    illustrationY = y
    y += ILLUSTRATION_SIZE + SECTION_GAP
  }

  const estimatedLines = Math.min(
    QUESTION_MAX_LINES,
    Math.max(1, Math.ceil(questionLength / QUESTION_CHARS_PER_LINE)),
  )
  const questionHeight =
    measuredQuestionHeight != null
      ? Math.max(QUESTION_LINE_HEIGHT, Math.ceil(measuredQuestionHeight) + MEASURED_TEXT_PADDING)
      : estimatedLines * QUESTION_LINE_HEIGHT
  const questionY = y
  y += questionHeight + SECTION_GAP

  let audioButtonY: number | null = null
  if (hasAudio) {
    audioButtonY = y
    y += AUDIO_BUTTON_HEIGHT + AUDIO_GAP_BELOW
  }

  const optionsOriginY = y
  const stageHeight = optionsOriginY + optionGridHeight(optionCount, optionLayout) + BOTTOM_PADDING

  return { illustrationY, questionY, questionHeight, audioButtonY, optionsOriginY, stageHeight }
}
