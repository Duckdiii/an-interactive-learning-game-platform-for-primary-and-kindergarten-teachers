import { useAddressed } from '../../hooks/useAddressed'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { gameTypeLabel } from '../../constants/labels'
import { viText } from '../../constants/viText'
import { useIsDesktop } from '../../hooks/useIsDesktop'
import type { GameTypeSuggestion } from '../../types/game-suggestion.types'
import { TOP_FIT_SCORE } from '../../services/gameTypeSuggestionService'
import Button from '../Button'
import GameTypePreview from './GameTypePreview'
import Dialog from '../ui/Dialog'
import ErrorNotice from '../ui/ErrorNotice'
import GameTypeCover from '../ui/GameTypeCover'

interface GameTypeSuggestionStepProps {
  status: 'pending' | 'error' | 'success'
  suggestions: ReadonlyArray<GameTypeSuggestion>
  subject: string
  // Dòng tóm tắt bài dưới tiêu đề: "Toán · Mầm non · mô tả" hoặc câu của chế độ ngẫu nhiên.
  context: string
  errorMessage?: string
  // Chọn một kiểu là bắt đầu soạn ngay (phương án rẻ của F5: đề xuất trước, soạn sau).
  onUse: (type: string) => void
  onBack: () => void
  onRetry: () => void
}

const text = viText.generator
// Mỗi lần hiện 3 thẻ như wireframe; còn đề xuất thì "Xem kiểu khác" lật sang 3 thẻ tiếp theo (không gọi lại AI).
const PAGE_SIZE = 3

// Màn F5: AI đề xuất kiểu chơi kèm lý do, thẻ đầu (điểm đủ cao) là "Phù hợp nhất". Tiêu đề bước nằm ở trang (h1).
export default function GameTypeSuggestionStep({
  status,
  suggestions,
  subject,
  context,
  errorMessage,
  onUse,
  onBack,
  onRetry,
}: GameTypeSuggestionStepProps) {
  const sampleNote = useAddressed(text.suggestSampleNote)
  const [page, setPage] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const desktop = useIsDesktop()
  const pageCount = Math.ceil(suggestions.length / PAGE_SIZE)
  const shown = suggestions.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
  // Chưa chọn (hoặc kiểu đã chọn không còn trong trang này) thì xem kiểu đầu trang.
  const selected = shown.find((suggestion) => suggestion.type === picked) ?? shown[0]
  const selectedLabel = selected ? selected.title || gameTypeLabel(selected.type) : ''
  const useAction = selected ? (
    <Button
      type="button"
      variant={selected === suggestions[0] && selected.fitScore >= TOP_FIT_SCORE ? 'primary' : 'secondary'}
      fullWidth={!desktop}
      className={desktop ? 'ml-auto' : undefined}
      aria-label={`${text.suggestUse}: ${selectedLabel}`}
      onClick={() => onUse(selected.type)}
    >
      {text.suggestUse}
    </Button>
  ) : null

  return (
    <section aria-label={text.suggestPick} className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 text-base font-bold text-ink-soft [overflow-wrap:anywhere]">{context}</p>
        <span className="inline-flex items-center rounded-full bg-sun-soft px-3 py-1 text-sm font-bold text-ink ring-1 ring-sun">{sampleNote}</span>
      </div>

      {status === 'pending' ? <SuggestionSkeleton /> : null}

      {status === 'error' ? (
        <ErrorNotice
          title={text.suggestErrorTitle}
          message={errorMessage || text.suggestErrorFallback}
          action={
            <Button variant="secondary" onClick={onRetry}>
              {text.suggestRetry}
            </Button>
          }
        />
      ) : null}

      {status === 'success' && suggestions.length === 0 ? (
        <div className="rounded-card border-2 border-dashed border-line bg-surface p-6 text-center">
          <p className="text-lg font-bold">{text.suggestEmptyTitle}</p>
          <p className="mx-auto mt-2 max-w-md text-base leading-7 text-ink-soft">{text.suggestEmpty}</p>
        </div>
      ) : null}

      <div role="group" aria-label="Thao tác chọn kiểu chơi" className="sticky top-[4.5rem] z-10 flex flex-wrap items-center gap-2 rounded-xl bg-paper p-2 text-base font-bold text-ink-soft lg:top-0">
        {pageCount > 1 ? (
          <Button type="button" variant="secondary" onClick={() => {
              setPage((page + 1) % pageCount)
              setPicked(null)
            }}>
            {text.suggestMore}
          </Button>
        ) : null}
        <Button type="button" variant="secondary" onClick={onBack}>
          {text.suggestBack}
        </Button>
        {desktop ? useAction : null}
      </div>

      {shown.length > 0 ? (
        <div className="page-in grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
          <fieldset className="min-w-0 space-y-3 lg:sticky lg:top-20">
            <legend className="sr-only">{text.suggestPick}</legend>
            {shown.map((suggestion) => {
              const best = suggestion === suggestions[0] && suggestion.fitScore >= TOP_FIT_SCORE
              const label = suggestion.title || gameTypeLabel(suggestion.type)
              const active = suggestion === selected

              return (
                <label
                  key={suggestion.type}
                  className={`flex cursor-pointer items-center gap-3 rounded-card bg-surface p-3 shadow-card transition has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand ${
                    active ? 'ring-4 ring-brand' : 'hover:bg-brand-soft'
                  }`}
                >
                  <input
                    type="radio"
                    name="suggested-game-type"
                    value={suggestion.type}
                    checked={active}
                    onChange={() => setPicked(suggestion.type)}
                    className="sr-only"
                  />
                  <span aria-hidden="true" className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                    <GameTypeCover gameType={suggestion.type} subject={subject} compact />
                  </span>
                  <span className="flex min-w-0 flex-col items-start gap-1">
                    <span className="font-display text-xl font-extrabold leading-tight">{label}</span>
                    {best ? <span className="rounded-lg bg-sun px-2 py-0.5 text-sm font-black text-sun-ink">{text.suggestTopPick}</span> : null}
                  </span>
                </label>
              )
            })}
          </fieldset>

          {selected ? (
            <SuggestionDetail
              key={`${selected.type}:${desktop}`}
              suggestion={selected}
              label={selectedLabel}
              subject={subject}
              desktop={desktop}
              action={desktop ? null : useAction}
            />
          ) : null}
        </div>
      ) : null}

    </section>
  )
}

// Khung bên phải: kiểu đang chọn kèm lý do, cách chơi và câu mẫu chơi thử ngay (kiểu chưa có câu mẫu thì hiện hình minh họa).
function SuggestionDetail({ suggestion, label, subject, desktop, action }: {
  suggestion: GameTypeSuggestion
  label: string
  subject: string
  desktop: boolean
  action: ReactNode
}) {
  const [previewOpen, setPreviewOpen] = useState(false)
  const preview = <GameTypePreview gameType={suggestion.type} label={label} subject={subject} />
  const closePreview = () => setPreviewOpen(false)

  return (
    <article aria-label={label} className="min-w-0 space-y-4 overflow-hidden rounded-card bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="font-display text-2xl font-extrabold">{label}</h2>
        {suggestion.track === 'CPF' && (
          <span className="rounded-lg border border-purple-200 bg-purple-100 px-2.5 py-0.5 text-xs font-black text-purple-700">Phản xạ & Vận động</span>
        )}
        {suggestion.track === 'CPF' && (
          <span className="rounded-xl bg-purple-600 px-2.5 py-1 text-xs font-black text-white shadow-xs">🎮 Tương tác Vận động</span>
        )}
      </div>
      {action}
      {desktop ? (
        <div role="region" aria-label="Chơi thử kiểu đang chọn" tabIndex={0}
          className="max-h-[45dvh] overflow-auto rounded-2xl focus-visible:outline-2 focus-visible:outline-brand">
          {preview}
        </div>
      ) : (
        <>
          <Button type="button" variant="secondary" aria-haspopup="dialog" onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true })
            setPreviewOpen(true)
          }}>
            Chơi thử mẫu
          </Button>
          {previewOpen ? (
            <Dialog title={`Chơi thử mẫu: ${label}`} fullScreen onEscape={closePreview}>
              <Button type="button" variant="secondary" className="my-3 self-end" onClick={closePreview}>
                Đóng
              </Button>
              <div
                role="region"
                aria-label="Chơi thử kiểu đang chọn"
                tabIndex={0}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:outline-brand"
              >
                {preview}
              </div>
            </Dialog>
          ) : null}
        </>
      )}
      <p className="text-base font-semibold leading-7 text-ink">{suggestion.reason}</p>
      <p className="self-start rounded-xl bg-paper px-3 py-1.5 text-sm font-bold text-ink-soft">
        {text.suggestHowToPlay}: {suggestion.description}
      </p>
    </article>
  )
}

function SuggestionSkeleton() {
  return (
    <div role="status">
      <div aria-hidden="true" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="h-24 animate-pulse rounded-card bg-ink/5 motion-reduce:animate-none" />
          ))}
        </div>
        <div className="h-96 animate-pulse rounded-card bg-ink/5 motion-reduce:animate-none" />
      </div>
      <span className="sr-only">{viText.generator.suggestLoading}</span>
    </div>
  )
}
