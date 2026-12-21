import { resolveUiProfile } from '../../../player/profile/resolveUiProfile'
import { UiProfileProvider } from '../../../player/profile/UiProfileContext'
import { getPlayableRenderer } from '../../../player/renderers'
import { PresentationProvider } from '../../../player/theme/PresentationContext'
import { ThemeProvider } from '../../../player/theme/ThemeContext'
import type { GamePresentation, GameType, QuestionDsl, Subject } from '../../../types/game-dsl.types'
import { editorPresentation } from './editorPresentation'
import PreviewBoundary from './PreviewBoundary'
import PreviewStage from './PreviewStage'

// Chỉ gồm dữ liệu gửi được qua postMessage: khung Điện thoại dựng lại cảnh này trong cửa sổ con.
export interface PreviewSceneProps {
  gameType: GameType
  question: QuestionDsl
  title: string
  index: number
  total: number
  gradeLevel: string
  subject: Subject
  topic?: string
  presentation?: GamePresentation
  seed?: string
}

export default function PreviewScene({ gameType, question, title, index, total, gradeLevel, subject, topic, presentation, seed, embedded, silent }: PreviewSceneProps & { embedded?: boolean; silent?: boolean }) {
  const profile = resolveUiProfile({ gradeLevel })
  const Renderer = getPlayableRenderer(gameType)
  // Cùng cách chọn nền với màn chơi thử (PlayTestPanel) nên "Bé sẽ thấy" khớp với lúc chơi.
  const { theme, presentation: resolved } = editorPresentation({ presentation, subject, gameType, topic, seed: seed ?? title })

  if (!Renderer) return null

  return (
    // Dựng lại khi câu đổi, được sửa hoặc chuyển Theme: xem trước cập nhật tức thì.
    <PreviewBoundary key={`${question.id}:${JSON.stringify(question)}:${theme.id}:${resolved.carrier}:${resolved.layout}`}>
      <UiProfileProvider profile={profile}>
        <ThemeProvider theme={theme}>
          <PresentationProvider presentation={resolved}>
            <PreviewStage gameType={gameType} Renderer={Renderer} question={question} subject={subject} title={title} index={index} total={total} embedded={embedded} silent={silent} />
          </PresentationProvider>
        </ThemeProvider>
      </UiProfileProvider>
    </PreviewBoundary>
  )
}
