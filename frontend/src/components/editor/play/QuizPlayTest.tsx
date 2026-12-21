import { useContext } from 'react'
import { SceneContext } from '../../../games/common/sceneContext'
import QuizRenderer from '../../../games/quiz/QuizRenderer'
import type { QuizQuestion } from '../../../types/game-dsl.types'
import type { PlayTestProps } from './playTestRegistry'

// Chơi thử QUIZ bằng renderer thật ở mode `preview`: renderer tự so đáp án cục bộ (giáo viên đã biết đáp án) và không gọi API.
export default function QuizPlayTest({ question, onResult, playQuestionAudio }: PlayTestProps) {
  const quiz = question as QuizQuestion
  // Trong cảnh (giống học sinh) lời đọc do panel chơi thử quản lý và có nút nghe lại riêng, nên renderer không tự đọc lần nữa.
  const inScene = useContext(SceneContext) !== undefined

  return (
    <QuizRenderer
      mode="preview"
      question={quiz}
      playerReplay={inScene ? playQuestionAudio : undefined}
      onAnswered={(optionId) => onResult(optionId === quiz.correctOptionId)}
    />
  )
}
