import { useState } from 'react'
import { gameTypeLabel } from '../../constants/labels'
import { viText } from '../../constants/viText'
import type { GameTypeSuggestion } from '../../types/game-suggestion.types'
import { TOP_FIT_SCORE } from '../../services/gameTypeSuggestionService'
import Button from '../Button'
import GameTypePreview from './GameTypePreview'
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
  const [page, setPage] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const pageCount = Math.ceil(suggestions.length / PAGE_SIZE)
  const shown = suggestions.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
  // Chưa chọn (hoặc kiểu đã chọn không còn trong trang này) thì xem kiểu đầu trang.
  const selected = shown.find((suggestion) => suggestion.type === picked) ?? shown[0]

  return (
    <section aria-label={text.suggestPick} className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 text-base font-bold text-ink-soft [overflow-wrap:anywhere]">{context}</p>
        <span className="inline-flex items-center rounded-full bg-sun-soft px-3 py-1 text-sm font-bold text-ink ring-1 ring-sun">{text.suggestSampleNote}</span>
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

      <div className="sticky top-[4.5rem] z-10 flex flex-wrap items-center gap-2 rounded-xl bg-paper p-2 text-base font-bold text-ink-soft lg:top-0">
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
      </div>

      {shown.length > 0 ? (
        <div className="page-in grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
          <fieldset className="min-w-0 space-y-3 lg:sticky lg:top-4">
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

          {selected ? <SuggestionDetail key={selected.type} suggestion={selected} subject={subject} onUse={onUse} best={selected === suggestions[0] && selected.fitScore >= TOP_FIT_SCORE} /> : null}
        </div>
      ) : null}

    </section>
  )
}

// Khung bên phải: kiểu đang chọn kèm lý do, cách chơi và câu mẫu chơi thử ngay (kiểu chưa có câu mẫu thì hiện hình minh họa).
function SuggestionDetail({ suggestion, subject, best, onUse }: { suggestion: GameTypeSuggestion; subject: string; best: boolean; onUse: (type: string) => void }) {
  const [previewOpen, setPreviewOpen] = useState(false)
  const label = suggestion.title || gameTypeLabel(suggestion.type)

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
      <Button type="button" variant={best ? 'primary' : 'secondary'} fullWidth aria-label={`${text.suggestUse}: ${label}`} onClick={() => onUse(suggestion.type)}>
        {text.suggestUse}
      </Button>
      <Button type="button" variant="secondary" className="lg:hidden" aria-expanded={previewOpen}
        aria-controls="suggestion-type-preview" onClick={() => setPreviewOpen((open) => !open)}>
        {previewOpen ? 'Thu gọn phần chơi thử' : 'Chơi thử mẫu'}
      </Button>
      <div id="suggestion-type-preview" role="region" aria-label="Chơi thử kiểu đang chọn" tabIndex={0}
        className={`max-h-[45dvh] overflow-auto rounded-2xl focus-visible:outline-2 focus-visible:outline-brand ${previewOpen ? 'block' : 'hidden lg:block'}`}>
        <GameTypePreview gameType={suggestion.type} label={label} subject={subject} />
      </div>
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
