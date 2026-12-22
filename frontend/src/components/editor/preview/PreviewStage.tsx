import { useState } from 'react'
import { viText } from '../../../constants/viText'
import { SceneContext, sceneFor } from '../../../games/common/sceneContext'
import PlayButton from '../../../player/components/PlayButton'
import { feedbackRules } from '../../../player/policies/feedback'
import { useUiProfile } from '../../../player/profile/useUiProfile'
import type { AnyPlayableRenderer } from '../../../player/renderers'
import PlayerShell from '../../../player/shells/PlayerShell'
import { useTheme } from '../../../player/theme/useTheme'
import type { GameType, QuestionDsl, Subject } from '../../../types/game-dsl.types'
import type { AnswerPayload, AnswerResult } from '../../../types/game-student.types'
import { toPreviewStudentQuestion } from './previewModel'
import { usePreviewGrader } from './usePreviewGrader'

interface PreviewStageProps {
  gameType: GameType
  Renderer: AnyPlayableRenderer
  question: QuestionDsl
  subject: Subject
  title: string
  index: number
  total: number
  embedded?: boolean
  /** Ví dụ minh họa ở bước chọn kiểu chơi: không tự đọc câu hỏi (nội dung mẫu không thuộc bài của cô). */
  silent?: boolean
}

const NO_AUDIO = () => {}

// Khung + renderer thật của phần chơi, nhúng vào khung thiết bị của LivePreview.
// Không chạy đồng hồ thật: khung Học sinh hiện tĩnh số giây của câu, khung Bé không có đồng hồ.
export default function PreviewStage({ gameType, Renderer, question, subject, title, index, total, embedded = true, silent = false }: PreviewStageProps) {
  const profile = useUiProfile()
  // Cùng lớp da cảnh với màn học sinh (QuestionStage) để xem thử khớp với lúc chơi thật.
  const scene = sceneFor(gameType, useTheme().id)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<AnswerResult | null>(null)
  const grade = usePreviewGrader(gameType, question, attempt)

  const onSubmit = async (answer: AnswerPayload) => {
    const graded = grade(answer)

    if (!graded.retryable) setResult(graded)

    return graded
  }

  return (
    <PlayerShell
      embedded={embedded}
      scene={scene}
      title={title}
      progress={{ current: index + 1, total }}
      answered={Boolean(result)}
      cheer={Boolean(result?.isCorrect)}
      encourage={Boolean(result && !result.isCorrect)}
      remainingSeconds={profile.interaction.timer ? question.timeLimitSeconds : null}
      feedback={
        result ? (
          <div className="flex flex-col items-center gap-2 pb-2">
            <div className="flex flex-wrap items-center justify-center gap-4">
              <span>{feedbackRules(profile.feedback).message(result, 0)}</span>
              <PlayButton
                type="button"
                onClick={() => {
                  setResult(null)
                  setAttempt((value) => value + 1)
                }}
              >
                {viText.editor.preview.replay}
              </PlayButton>
            </div>
            {result.explanation?.trim() ? (
              <p className="w-full max-w-xl rounded-xl border border-play-outline bg-play-surface px-3 py-2 text-left text-sm text-play-ink">
                <span className="font-bold text-play-primary">{viText.player.explanationLabel}: </span>
                <span>{result.explanation.trim()}</span>
              </p>
            ) : null}
          </div>
        ) : undefined
      }
    >
      <SceneContext.Provider value={scene}>
        <Renderer key={attempt} question={toPreviewStudentQuestion(gameType, question)} profile={profile} subject={subject} onSubmit={onSubmit}
          playAudio={silent ? NO_AUDIO : undefined} />
      </SceneContext.Provider>
    </PlayerShell>
  )
}
