import { useEffect } from 'react'
import { viText } from '../../constants/viText'
import Mascot from '../theme/Mascot'
import { useTheme } from '../theme/useTheme'

export const TRANSITION_MS = 800

/**
 * Màn nghỉ ngắn trước câu mới; chạm để bỏ qua. Dựng THAY cho QuestionStage nên đồng hồ và giọng đọc của câu mới
 * chỉ bắt đầu khi màn này xong.
 */
export default function QuestionTransition({ current, total, mascot, onDone }: {
  current: number
  total: number
  mascot: boolean
  onDone: () => void
}) {
  const { bgUrl } = useTheme()

  useEffect(() => {
    const timer = window.setTimeout(onDone, TRANSITION_MS)
    return () => window.clearTimeout(timer)
  }, [onDone])

  return (
    <button type="button" className="question-transition" onClick={onDone} autoFocus style={bgUrl ? { backgroundImage: `url(${bgUrl})` } : undefined}>
      <span className="question-transition-card">
        {mascot ? <Mascot state="greet" className="text-6xl" /> : null}
        <span className="text-4xl font-bold">{viText.player.questionNumber(current, total)}</span>
      </span>
    </button>
  )
}
