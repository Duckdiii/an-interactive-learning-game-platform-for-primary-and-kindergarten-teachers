import { lazy, Suspense } from 'react'
import { viText } from '../../constants/viText'
import PreviewBoundary from '../editor/preview/PreviewBoundary'
import GameTypeCover from '../ui/GameTypeCover'
import { PREVIEW_SAMPLES } from './previewSamples'

// Renderer dùng Konva (nặng): chỉ tải khi cô đã tới bước chọn kiểu chơi.
const LivePreviewPanel = lazy(() => import('../editor/preview/LivePreviewPanel'))

const text = viText.chat.card

// Khung chơi thử cho kiểu chơi đang chọn: kiểu có câu mẫu thì chơi được (mode preview, không lưu gì), kiểu khác hiện hình minh họa.
// Gói Konva tải hỏng hay renderer lỗi thì quay về hình minh họa, không làm sập trang (mất cả cuộc trò chuyện).
export default function GameTypePreview({ gameType, label, subject }: { gameType: string; label: string; subject: string }) {
  const sample = PREVIEW_SAMPLES[gameType]
  const cover = (
    <div className="relative h-40 overflow-hidden rounded-2xl">
      <GameTypeCover gameType={gameType} subject={subject} />
    </div>
  )

  return (
    <figure className="space-y-2" aria-label={`${text.previewTitle}: ${label}`}>
      {sample ? (
        <PreviewBoundary key={gameType} fallback={cover}>
          <Suspense fallback={<div aria-hidden="true" className="h-56 animate-pulse rounded-2xl bg-ink/5 motion-reduce:animate-none" />}>
            <LivePreviewPanel gameType={gameType} currentQuestion={sample} />
          </Suspense>
        </PreviewBoundary>
      ) : (
        cover
      )}
      <figcaption className="text-sm font-semibold text-ink-soft">{sample ? text.previewSampleNote : text.previewCoverNote}</figcaption>
    </figure>
  )
}
