import { useAddressed } from '../../hooks/useAddressed'
import { lazy, Suspense } from 'react'
import { viText } from '../../constants/viText'
import PreviewBoundary from '../editor/preview/PreviewBoundary'
import GameTypeCover from '../ui/GameTypeCover'
import Icon from '../ui/Icon'
import { getPreviewSample } from './previewSamples'

// Renderer dùng Konva/Canvas (nặng): chỉ tải khi cô đã tới bước chọn kiểu chơi.
const LivePreviewPanel = lazy(() => import('../editor/preview/LivePreviewPanel'))

const sectionText = viText.chat.card

function CustomGamePreviewCard() {
  const text = useAddressed(sectionText)
  return (
    <div
      data-testid="custom-game-preview"
      className="flex aspect-video flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-brand/35 bg-gradient-to-br from-brand-soft/65 via-surface to-sun-soft/65 p-5 text-center"
    >
      <span aria-hidden="true" className="grid h-12 w-12 place-items-center rounded-2xl bg-brand text-white shadow-xs">
        <Icon name="sparkles" className="h-6 w-6" />
      </span>
      <div className="max-w-sm space-y-1">
        <p className="font-display text-base font-extrabold text-ink">{text.customPreviewTitle}</p>
        <p className="text-xs font-semibold leading-relaxed text-ink-soft">{text.customPreviewBody}</p>
      </div>
    </div>
  )
}

// Khung chơi thử thống nhất cho cả 10/10 kiểu chơi chuẩn (dùng chính renderer game thật tỉ lệ 16:9).
// Luôn gắn nhãn rõ là ví dụ minh họa theo môn học để giáo viên không nhầm với nội dung bài sắp tạo.
// Riêng kiểu "Game vận động tự do" (CUSTOM) hiển thị thẻ mô tả cơ chế động; lỗi tải renderer thì quay về bìa dự phòng.
export default function GameTypePreview({ gameType, label, subject }: { gameType: string; label: string; subject: string }) {
  const text = useAddressed(sectionText)
  const sample = getPreviewSample(gameType, subject)
  const isCustom = gameType === 'CUSTOM'
  const cover = (
    <div className="relative aspect-video overflow-hidden rounded-2xl">
      <GameTypeCover gameType={gameType} subject={subject} />
    </div>
  )

  return (
    <figure className="space-y-2" aria-label={`${text.previewTitle}: ${label}`}>
      {sample ? (
        <PreviewBoundary key={`${gameType}:${subject}`} fallback={cover}>
          <Suspense fallback={<div aria-hidden="true" className="aspect-video animate-pulse rounded-2xl bg-ink/5 motion-reduce:animate-none" />}>
            <LivePreviewPanel
              gameType={gameType}
              currentQuestion={sample.question}
              subject={subject}
              title={sample.title}
              heading={text.previewSampleHeading}
              badge={text.previewSampleBadge}
              subtitle={text.previewSampleNote}
            />
          </Suspense>
        </PreviewBoundary>
      ) : isCustom ? (
        <CustomGamePreviewCard />
      ) : (
        cover
      )}
      {sample?.howToPlay ? (
        <figcaption className="text-xs font-bold text-ink">{sample.howToPlay}</figcaption>
      ) : (
        <figcaption className="text-xs font-semibold text-ink-soft">
          {isCustom ? text.customPreviewNote : text.previewCoverNote}
        </figcaption>
      )}
    </figure>
  )
}
