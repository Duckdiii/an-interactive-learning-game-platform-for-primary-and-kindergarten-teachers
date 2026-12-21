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
  heading?: string
  badge?: string
  subtitle?: string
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
  heading = 'Xem trước – học sinh sẽ thấy như thế này',
  badge,
  subtitle,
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
      <div className="mb-2.5 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-extrabold text-ink">{heading}</p>
          {badge ? (
            <span className="inline-flex items-center rounded-full border border-sun/70 bg-sun-soft px-2.5 py-0.5 text-[11px] font-extrabold text-sun-ink">
              {badge}
            </span>
          ) : null}
        </div>
        {subtitle ? (
          <p className="text-xs font-semibold leading-relaxed text-ink-soft">{subtitle}</p>
        ) : null}
      </div>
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
              seed={currentQuestion.id || `sample-${gameType}`}
              silent
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default LivePreviewPanel
