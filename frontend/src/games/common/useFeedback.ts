import { fireConfetti } from './confetti'
import { playSound } from './sound'
import { feedbackSound } from '../../services/pipeline/soundCatalog'
import { playOrchardCue } from './orchardCues'

const CORRECT_SOUND = feedbackSound('correct')

/**
 * Hook dùng chung cho mọi renderer: phản hồi khi trả lời đúng/sai theo đúng quy ước UX
 * (CLAUDE.md — không dùng màu đỏ gắt/rung mạnh/âm thanh phạt khi sai).
 * Tiếng thử lại dùng một mẫu ngắn và êm, để nhường chỗ cho lời hướng dẫn tiếp theo.
 */
export function useFeedback() {
  const showFeedback = (isCorrect: boolean) => {
    if (isCorrect) {
      fireConfetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } })
      playSound(CORRECT_SOUND)
    } else {
      playOrchardCue('retry')
    }
  }

  return { showFeedback }
}
