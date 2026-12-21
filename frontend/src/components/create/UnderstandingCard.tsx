import { useState } from 'react'
import type { ReactNode } from 'react'
import { GAME_TYPE_VALUES, gameTypeLabel } from '../../constants/labels'
import { viText } from '../../constants/viText'
import type { GameUnderstanding, UnderstandingLimits } from '../../types/understanding.types'
import Button from '../Button'
import GameTypePreview from './GameTypePreview'
import Icon from '../ui/Icon'

export type UnderstandingPanelSize = 'collapsed' | 'split' | 'expanded'

interface UnderstandingCardProps {
  understanding: GameUnderstanding | null
  /** Gợi ý số câu và ngân sách thời gian; chưa có thì chỉ hiện số câu, không cho chỉnh. */
  limits?: UnderstandingLimits | null
  pending: boolean
  // Trợ lý còn câu hỏi chưa được trả lời: chưa cho tạo game để thẻ không thiếu thông tin.
  awaitingAnswer: boolean
  // Môn của bài, để hình minh họa kiểu chơi hợp chủ đề khi chưa có câu mẫu.
  subject?: string
  /** Ý tưởng ban đầu giáo viên đã nhập, hiển thị để đối chiếu trực tiếp với phần AI hiểu. */
  originalIdea?: string
  /** Kích thước bảng theo 3 chế độ (Thu gọn · Chia đôi · Phóng to). */
  size?: UnderstandingPanelSize
  onSizeChange?: (next: UnderstandingPanelSize) => void
  onChange: (next: GameUnderstanding) => void
  onConfirm: () => void
}

const text = viText.chat.card

// Giới hạn cứng của schema DSL; gợi ý theo tuổi (limits) chỉ cảnh báo, không chặn.
const QUESTION_COUNT_MAX = 20

type TextField = 'learningGoal' | 'childAction' | 'setting'

interface CardFieldProps {
  id: string
  label: string
  value: string
  disabled: boolean
  multiline?: boolean
  hint?: string
  icon: ReactNode
  onCommit: (next: string) => void
}

/**
 * Ô chỉnh sửa tại chỗ kiểu tài liệu (Canvas/Notion): mặc định gọn nhẹ dễ đọc, di chuột hoặc bấm vào sẽ nổi khung để sửa ngay.
 * Nơi dùng đặt `key={value}` nên thẻ mới từ trợ lý dựng lại ô với giá trị mới mà không cần đồng bộ bằng effect.
 */
function CardField({ id, label, value, disabled, multiline = false, hint, icon, onCommit }: CardFieldProps) {
  const [draft, setDraft] = useState(value)
  const fieldClass =
    'w-full rounded-xl border border-transparent bg-paper/55 px-3 py-2 text-sm font-semibold leading-relaxed text-ink transition hover:border-line hover:bg-paper focus:border-brand focus:bg-surface focus:outline-none disabled:cursor-not-allowed disabled:opacity-65'
  const common = {
    id,
    value: draft,
    disabled,
    'aria-describedby': hint ? `${id}-hint` : undefined,
    onBlur: () => draft !== value && onCommit(draft),
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-ink-soft">
          <span aria-hidden="true" className="text-brand-strong">{icon}</span>
          {label}
        </label>
        <span aria-hidden="true" className="text-[11px] font-semibold text-ink-soft/75">Bấm để sửa</span>
      </div>
      {multiline ? (
        <textarea {...common} rows={3} onChange={(event) => setDraft(event.target.value)} className={`${fieldClass} resize-y`} />
      ) : (
        <input {...common} maxLength={200} onChange={(event) => setDraft(event.target.value)} className={fieldClass} />
      )}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs font-medium text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

/** Số câu, thời gian chơi ước tính và công tắc đếm ngược; limits chỉ để nhắc mềm về thời gian chơi theo tuổi, không chặn. */
function PlayBudgetBlock({ card, limits, disabled, onChange }: {
  card: GameUnderstanding
  limits: UnderstandingLimits | null
  disabled: boolean
  onChange: (next: GameUnderstanding) => void
}) {
  const count = card.questionCount
  if (!count) return null
  const max = QUESTION_COUNT_MAX
  const minutes = limits ? Math.max(1, Math.ceil((count * limits.secondsPerQuestion) / 60)) : null
  const step = (delta: number) => onChange({ ...card, questionCount: Math.min(max, Math.max(1, count + delta)) })
  const timerOn = card.timerEnabled !== false
  const stepBtn =
    'grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-lg font-extrabold text-ink transition hover:border-brand/50 hover:bg-brand-soft/50 disabled:cursor-not-allowed disabled:opacity-50'

  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-ink-soft">{text.questionCount}</p>
          <p className="mt-0.5 text-sm font-bold text-ink">
            {count} câu{minutes ? ` · khoảng ${minutes} phút` : ''}
          </p>
        </div>
        <div role="group" aria-label={text.questionCount} className="flex items-center gap-2">
          <button type="button" className={stepBtn} aria-label={text.fewer} disabled={disabled || count <= 1} onClick={() => step(-1)}>−</button>
          <span aria-live="polite" className="min-w-8 text-center text-base font-extrabold text-ink">{count}</span>
          <button type="button" className={stepBtn} aria-label={text.more} disabled={disabled || count >= max} onClick={() => step(1)}>+</button>
        </div>
      </div>
      {limits ? (
        minutes !== null && minutes > limits.budgetMinutes ? (
          <p role="status" className="mt-1.5 text-xs font-semibold text-warn-ink">
            {text.overHint.replace('{m}', String(limits.budgetMinutes)).replace('{x}', String(minutes))}
          </p>
        ) : (
          <p className="mt-1.5 text-xs font-medium text-ink-soft">
            {text.suggestHint.replace('{m}', String(limits.budgetMinutes))}
          </p>
        )
      ) : null}
      <label className="mt-3 flex items-center gap-2 text-sm font-semibold text-ink">
        <input
          type="checkbox"
          checked={!timerOn}
          disabled={disabled}
          onChange={(event) => onChange({ ...card, timerEnabled: !event.target.checked })}
          className="h-4 w-4 accent-brand"
        />
        {text.noTimer}
      </label>
    </div>
  )
}

const toLines = (raw: string) =>
  raw.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 20).map((line) => line.slice(0, 100))

function SizeControls({ size, onSizeChange }: { size: UnderstandingPanelSize; onSizeChange?: (next: UnderstandingPanelSize) => void }) {
  if (!onSizeChange) return null
  const btnBase =
    'inline-flex min-h-8 items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-bold text-ink-soft transition hover:border-brand/50 hover:bg-brand-soft/50 hover:text-brand-strong focus-visible:outline-2 focus-visible:outline-brand-strong'

  return (
    <div role="group" aria-label="Kích thước bảng tóm tắt" className="flex flex-wrap items-center gap-1.5">
      {size !== 'collapsed' ? (
        <button type="button" onClick={() => onSizeChange('collapsed')} className={btnBase} title="Thu gọn bảng để ưu tiên khung chat">
          <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M3 8h10" />
          </svg>
          Thu gọn
        </button>
      ) : (
        <button type="button" onClick={() => onSizeChange('split')} className={`${btnBase} border-brand/40 bg-brand-soft/60 text-brand-strong`}>
          <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="3" width="12" height="10" rx="2" />
            <path d="M8 3v10" />
          </svg>
          Mở chia đôi
        </button>
      )}
      {size === 'expanded' ? (
        <button type="button" onClick={() => onSizeChange('split')} className={btnBase} title="Quay về chế độ chia đôi cùng khung chat">
          <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 2v4H2M10 14v-4h4M14 6h-4V2M2 10h4v4" />
          </svg>
          Chia đôi
        </button>
      ) : (
        <button type="button" onClick={() => onSizeChange('expanded')} className={btnBase} title="Phóng to bảng để xem và chỉnh sửa thoải mái">
          <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 2h4v4M6 14H2v-4M14 2l-4.5 4.5M2 14l4.5-4.5" />
          </svg>
          Phóng to
        </button>
      )}
    </div>
  )
}

/**
 * Bảng Canvas "AI hiểu ý cô thế này": đối chiếu rõ ý tưởng gốc với phần AI hiểu, phần tự gợi ý thêm và phần làm thay.
 * Hỗ trợ 3 kích thước: Thu gọn (thanh tóm tắt mỏng), Chia đôi (song song khung chat), Phóng to (toàn chiều ngang).
 */
export default function UnderstandingCard({
  understanding,
  limits = null,
  pending,
  awaitingAnswer,
  subject = '',
  originalIdea,
  size = 'split',
  onSizeChange,
  onChange,
  onConfirm,
}: UnderstandingCardProps) {
  const [showAllTypes, setShowAllTypes] = useState(false)
  const [pinned, setPinned] = useState<{ signature: string; order: string[] } | null>(null)
  const statusPill = pending ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-sun-soft px-2.5 py-0.5 text-xs font-extrabold text-sun-ink">
      <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-sun-base motion-reduce:animate-none" />
      Đang cập nhật
    </span>
  ) : !understanding ? (
    <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-bold text-ink-soft">Chờ phân tích</span>
  ) : awaitingAnswer ? (
    <span className="rounded-full bg-sun-soft px-2.5 py-0.5 text-xs font-extrabold text-sun-ink">Cần cô trả lời thêm</span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-extrabold text-brand-strong">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand" />
      Sẵn sàng tạo game
    </span>
  )

  const typeLabel = (type: string) => (type === 'CUSTOM' ? text.customLabel : gameTypeLabel(type))

  // Chế độ Thu gọn: 1 thanh tóm tắt mỏng gọn, nhường toàn bộ không gian cho khung chat AI.
  if (size === 'collapsed') {
    return (
      <section
        aria-labelledby="understanding-title"
        className="results-fade-up flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-brand/25 bg-surface px-4 py-3 shadow-card"
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
            <Icon name="sparkles" className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="understanding-title" className="font-display text-base font-extrabold text-ink">
                {text.title}
              </h2>
              {statusPill}
              {understanding ? (
                <span className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-extrabold text-ink">
                  {typeLabel(understanding.gameType)}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-xs font-semibold text-ink-soft">
              {understanding
                ? understanding.learningGoal
                : pending
                  ? text.waiting
                  : text.empty}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SizeControls size="collapsed" onSizeChange={onSizeChange} />
          {understanding ? (
            <Button
              type="button"
              disabled={pending || awaitingAnswer}
              onClick={onConfirm}
              className="gap-1.5 !min-h-10 !px-4 !text-sm"
            >
              <Icon name="check" className="h-4 w-4" />
              {text.confirm}
            </Button>
          ) : null}
        </div>
      </section>
    )
  }

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 bg-paper/55 px-4 py-3 sm:px-5">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-strong">
          <Icon name="sparkles" className="h-4 w-4" />
        </span>
        <h2 id="understanding-title" className="font-display text-lg font-extrabold text-ink">
          {text.title}
        </h2>
        {statusPill}
      </div>
      <SizeControls size={size} onSizeChange={onSizeChange} />
    </div>
  )

  if (!understanding) {
    return (
      <section aria-labelledby="understanding-title" className="overflow-hidden rounded-3xl border border-line/80 bg-surface shadow-card">
        {header}
        <div className="space-y-3 p-5">
          {originalIdea?.trim() ? <OriginalIdeaStrip idea={originalIdea} /> : null}
          <p className="rounded-2xl border border-dashed border-line bg-paper/60 p-4 text-sm font-semibold text-ink-soft">
            {pending ? text.waiting : text.empty}
          </p>
        </div>
      </section>
    )
  }

  const card = understanding
  // Thứ tự cố định: các kiểu AI gợi ý xếp trước (theo thứ tự GAME_TYPE_VALUES, kiểu lạ như CUSTOM cuối nhóm gợi ý),
  // sau đó là các kiểu chuẩn còn lại. Khi cô bấm đổi kiểu, giữ nguyên thứ tự đã ghim để nút không nhảy chỗ.
  const rank = (type: string) => {
    const index = GAME_TYPE_VALUES.indexOf(type)
    return index === -1 ? GAME_TYPE_VALUES.length : index
  }
  const recommended = [...new Set([card.gameType, ...card.alternativeGameTypes])].sort((a, b) => rank(a) - rank(b))
  const recommendedSignature = recommended.join(',')
  const defaultOrder = [...recommended, ...GAME_TYPE_VALUES.filter((type) => !recommended.includes(type))]
  // Chỉ giữ thứ tự đã ghim khi tập gợi ý AI vẫn cùng phiên chọn; nếu AI trả về gợi ý mới, tự sắp xếp lại theo AI.
  const activePinnedOrder = pinned?.signature === recommendedSignature ? pinned.order : null
  const allOptions = activePinnedOrder
    ? [...activePinnedOrder, ...defaultOrder.filter((type) => !activePinnedOrder.includes(type))]
    : defaultOrder
  const TOP_TYPE_COUNT = 5
  const hiddenCount = Math.max(0, allOptions.length - TOP_TYPE_COUNT)
  const topOptions = allOptions.slice(0, TOP_TYPE_COUNT)
  const visibleOptions = showAllTypes
    ? allOptions
    : topOptions.includes(card.gameType)
      ? topOptions
      : [...topOptions.slice(0, TOP_TYPE_COUNT - 1), card.gameType]
  const setField = (field: TextField, value: string) => onChange({ ...card, [field]: value.trim() })
  const contentValue = card.content.join('\n')
  const chooseType = (type: string) => {
    const nextAlternatives = recommended.filter((option) => option !== type)
    const nextSignature = [...new Set([type, ...nextAlternatives])].sort((a, b) => rank(a) - rank(b)).join(',')
    setPinned({ signature: nextSignature, order: allOptions })
    onChange({ ...card, gameType: type, alternativeGameTypes: nextAlternatives })
  }

  const expanded = size === 'expanded'

  const summaryColumn = (
    <div className="space-y-4">
      {originalIdea?.trim() ? <OriginalIdeaStrip idea={originalIdea} /> : null}

      {/* Khối cốt lõi: AI đang hiểu ý cô thành 4 mục rõ ràng, bấm sửa ngay tại chỗ */}
      <div className="rounded-2xl border border-brand/20 bg-surface p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-line/60 pb-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-brand-strong">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand" />
            {text.lessonNote}
          </span>
          <span className="text-xs font-semibold text-ink-soft">Sửa trực tiếp nếu chưa đúng ý</span>
        </div>
        <div className="space-y-3">
          <CardField
            key={`goal:${card.learningGoal}`}
            id="card-goal"
            label={text.learningGoal}
            value={card.learningGoal}
            disabled={pending}
            onCommit={(value) => setField('learningGoal', value)}
            icon={
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="8" cy="8" r="6" />
                <circle cx="8" cy="8" r="2.2" fill="currentColor" />
              </svg>
            }
          />
          <CardField
            key={`action:${card.childAction}`}
            id="card-action"
            label={text.childAction}
            value={card.childAction}
            disabled={pending}
            onCommit={(value) => setField('childAction', value)}
            icon={
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 3.5 12 8 5 12.5v-9Z" />
              </svg>
            }
          />
          <CardField
            key={`content:${contentValue}`}
            id="card-content"
            label={text.content}
            value={contentValue}
            disabled={pending}
            multiline
            hint={text.contentHint}
            onCommit={(value) => onChange({ ...card, content: toLines(value) })}
            icon={
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M3 4h10M3 8h10M3 12h6" />
              </svg>
            }
          />
          <CardField
            key={`setting:${card.setting}`}
            id="card-setting"
            label={text.setting}
            value={card.setting}
            disabled={pending}
            onCommit={(value) => setField('setting', value)}
            icon={
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12l3.5-4.5 2.5 3 2-2.5L14 12H2Z" />
              </svg>
            }
          />
        </div>
      </div>

      <PlayBudgetBlock card={card} limits={limits} disabled={pending} onChange={onChange} />

      {/* Đối chiếu phần AI tự suy luận thêm */}
      {card.assumptions.length > 0 ? (
        <div className="rounded-2xl border border-eng-mark/25 bg-eng-soft/55 p-3.5 text-eng-ink">
          <p className="text-xs font-extrabold uppercase tracking-wide">{text.guessNote}</p>
          <p className="mt-1 text-sm font-bold text-ink">{text.assumptions}</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm font-semibold text-ink">
            {card.assumptions.map((item, index) => (
              <li key={`${index}-${item}`}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Đối chiếu phần hệ thống làm thay */}
      {card.unsupported.length > 0 ? (
        <div className="rounded-2xl border border-journey-review/30 bg-warn-soft/80 p-3.5 text-warn-ink">
          <p className="text-xs font-extrabold uppercase tracking-wide">{text.swapNote}</p>
          <p className="mt-1 text-sm font-bold text-ink">{text.unsupported}</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            {card.unsupported.map((item, index) => (
              <li key={`${index}-${item.need}`} className="rounded-xl bg-surface/85 px-3 py-2 text-ink shadow-xs">
                <span className="font-extrabold text-warn-ink">{item.need}</span>
                <span aria-hidden="true" className="mx-1.5 font-bold text-ink-soft">→</span>
                <span className="font-semibold">{item.fallback}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )

  const gameTypeColumn = (
    <div className="space-y-4 rounded-2xl border border-line/80 bg-paper/45 p-4">
      <fieldset className="space-y-2">
        <legend className="text-xs font-extrabold uppercase tracking-wide text-ink-soft">{text.gameType}</legend>
        <div className="flex flex-wrap gap-2">
          {visibleOptions.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={type === card.gameType}
              disabled={pending}
              onClick={() => chooseType(type)}
              className={[
                'min-h-10 rounded-xl border-2 px-3 text-sm font-extrabold transition',
                type === card.gameType
                  ? 'border-brand bg-brand-soft text-brand-strong shadow-xs'
                  : 'border-line bg-surface text-ink hover:border-brand/40',
              ].join(' ')}
            >
              {typeLabel(type)}
            </button>
          ))}
          {hiddenCount > 0 ? (
            <button
              type="button"
              aria-expanded={showAllTypes}
              disabled={pending}
              onClick={() => setShowAllTypes((open) => !open)}
              className="inline-flex min-h-10 items-center gap-1 rounded-xl border-2 border-dashed border-line bg-surface px-3 text-sm font-bold text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft/40 hover:text-brand-strong"
            >
              <Icon
                name="chevronDown"
                className={`h-4 w-4 transition-transform ${showAllTypes ? 'rotate-180' : ''}`}
              />
              {showAllTypes ? text.showLessTypes : text.showMoreTypes.replace('{n}', String(hiddenCount))}
            </button>
          ) : null}
        </div>
      </fieldset>

      <GameTypePreview gameType={card.gameType} label={typeLabel(card.gameType)} subject={subject} />
    </div>
  )

  return (
    <section
      aria-labelledby="understanding-title"
      className={[
        'results-fade-up flex min-h-0 flex-col overflow-hidden rounded-3xl border border-line/80 bg-surface shadow-card',
        expanded ? '' : 'lg:h-full',
      ].join(' ')}
    >
      {header}

      <div
        className={[
          'p-4 sm:p-5',
          expanded
            ? 'grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start'
            : 'min-h-0 flex-1 space-y-4 overflow-y-auto max-h-[62vh] lg:max-h-none [scrollbar-width:thin]',
        ].join(' ')}
      >
        {summaryColumn}
        {gameTypeColumn}
      </div>

      {/* Thanh hành động cố định ở đáy bảng để luôn bấm tạo game nhanh */}
      <div className="space-y-2 border-t border-line/70 bg-paper/55 px-4 py-3.5 sm:px-5">
        {awaitingAnswer && !pending ? (
          <p id="card-confirm-hint" className="text-xs font-bold text-sun-ink">
            {text.answerFirst}
          </p>
        ) : null}
        <Button
          type="button"
          size="lg"
          fullWidth
          disabled={pending || awaitingAnswer}
          aria-describedby={awaitingAnswer && !pending ? 'card-confirm-hint' : undefined}
          onClick={onConfirm}
          className="gap-2"
        >
          <Icon name="check" />
          {text.confirm}
        </Button>
      </div>
    </section>
  )
}

function OriginalIdeaStrip({ idea }: { idea: string }) {
  return (
    <div className="rounded-2xl border border-line/80 bg-paper/75 px-3.5 py-2.5">
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-ink-soft">Ý tưởng ban đầu của cô</p>
      <p className="mt-1 line-clamp-3 text-sm font-semibold italic leading-relaxed text-ink">“{idea.trim()}”</p>
    </div>
  )
}
