import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { resolveUiProfile } from '../../../player/profile/resolveUiProfile'
import { getPlayableRenderer } from '../../../player/renderers'
import { playerRootVars } from '../../../player/theme/playerRootVars'
import { SUBJECTS } from '../../../types/game-dsl.types'
import type { GameType, QuestionDsl, Subject } from '../../../types/game-dsl.types'
import { previewDeviceSize } from './previewModel'
import PreviewScene from './PreviewScene'

export interface LivePreviewPanelProps {
  gameType: string
  currentQuestion: QuestionDsl | null | undefined
  subject?: string
  title?: string
  gradeLevel?: string
}

function useContainerScale(designWidth: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const update = () => setWidth(node.clientWidth)
    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return { ref, scale: width > 0 ? Math.min(1, width / designWidth) : 0.35 }
}

function resolveSubject(value?: string): Subject {
  return value && (SUBJECTS as readonly string[]).includes(value) ? (value as Subject) : 'MATH'
}

export function LivePreviewPanel({
  gameType,
  currentQuestion,
  subject,
  title = 'Câu mẫu xem trước',
  gradeLevel = 'GRADE_1',
}: LivePreviewPanelProps) {
  const Renderer = getPlayableRenderer(gameType as GameType)
  const designSize = Renderer ? previewDeviceSize(gameType as GameType, 'tv') : { width: 1280, height: 720 }
  const { ref, scale } = useContainerScale(designSize.width)

  if (!Renderer) {
    return (
      <div className="preview-panel rounded-2xl border border-line bg-surface-sun p-4 text-center" data-testid="preview-unsupported">
        <p className="text-sm font-semibold text-ink-soft">Chưa hỗ trợ preview cho loại game này.</p>
      </div>
    )
  }

  if (!currentQuestion) {
    return (
      <div className="preview-panel rounded-2xl border border-line bg-surface-sun p-4 text-center" data-testid="preview-empty">
        <p className="text-sm font-semibold text-ink-soft">Chưa có dữ liệu câu hỏi để xem trước.</p>
      </div>
    )
  }

  const profile = resolveUiProfile({ gradeLevel })
  const vars = playerRootVars(profile).vars
  const frameStyle = {
    ...vars,
    width: designSize.width,
    height: designSize.height,
    transform: `scale(${scale})`,
    transformOrigin: 'top left',
  } as CSSProperties

  return (
    <div className="preview-panel rounded-2xl border border-line/80 bg-surface p-3 shadow-xs" data-testid="live-preview-panel">
      <p className="mb-2 text-xs font-bold text-ink-soft">Xem trước – học sinh sẽ thấy như thế này</p>
      <div className="overflow-hidden rounded-xl border-2 border-ink/15 bg-ink/5">
        <div
          ref={ref}
          className="relative w-full overflow-hidden"
          style={{ height: designSize.height * scale }}
        >
          <div
            data-testid="preview-stage-frame"
            data-game-hotkeys-off=""
            className="absolute left-0 top-0"
            style={frameStyle}
          >
            <PreviewScene
              gameType={gameType as GameType}
              question={currentQuestion}
              title={title}
              index={0}
              total={1}
              gradeLevel={gradeLevel}
              subject={resolveSubject(subject)}
              presentation={{ world: 'farm' }}
              seed={`sample-${gameType}`}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default LivePreviewPanel
