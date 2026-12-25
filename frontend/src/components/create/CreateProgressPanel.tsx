import { useAddressed } from '../../hooks/useAddressed'
import { forwardRef, useEffect, useId, useState } from 'react'
import { gameTypeLabel, gradeLevelLabel } from '../../constants/labels'
import { viText } from '../../constants/viText'
import { estimateProgress } from '../../utils/estimatedProgress'
import Button from '../Button'

interface CreateProgressPanelProps {
  idea: string
  gradeLevel: string
  types: ReadonlyArray<string>
  onCancel: () => void
}

const sectionText = viText.generator
const TICK_MS = 500
const QUOTE_MAX = 90
// Tờ đề minh họa: số dòng và độ dài vạch chỉ để tạo cảm giác "đang hiện dần", không phải số câu hay nội dung thật.
const SHEET_BAR_WIDTHS = ['78%', '64%', '86%', '56%']
// Các dòng của tờ đề lần lượt "xong" trong khoảng tiến độ này (bắt đầu từ bước Soạn câu hỏi, hết ở bước Gắn hình).
const SHEET_FROM = 25
const SHEET_TO = 85

// Màn F4 "AI đang soạn": dải bước ngang, tờ đề hiện dần và thanh tiến độ chạy theo thời gian ước tính (xem estimatedProgress), có nút Hủy.
// `forwardRef` để trang đưa tiêu điểm vào đây ngay khi bắt đầu tạo (nút Tạo vừa biến mất).
const CreateProgressPanel = forwardRef<HTMLElement, CreateProgressPanelProps>(function CreateProgressPanel(
  { idea, gradeLevel, types, onCancel },
  ref,
) {
  const text = useAddressed(sectionText)
  const titleId = useId()
  const [startedAt] = useState(() => Date.now())
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setElapsed(Date.now() - startedAt), TICK_MS)

    return () => clearInterval(timer)
  }, [startedAt])

  const { percent, step } = estimateProgress(elapsed)
  const quote = idea.length > QUOTE_MAX ? `${idea.slice(0, QUOTE_MAX).trimEnd()}…` : idea
  const title = gradeLevel ? text.progressTitleFor.replace('{grade}', gradeLevelLabel(gradeLevel)) : text.progressTitle
  const written = Math.floor(Math.min(1, Math.max(0, (percent - SHEET_FROM) / (SHEET_TO - SHEET_FROM))) * SHEET_BAR_WIDTHS.length)

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <section
        ref={ref}
        tabIndex={-1}
        role="group"
        aria-labelledby={titleId}
        className="page-in w-full max-w-xl space-y-4 rounded-card bg-surface p-6 shadow-card outline-none sm:p-8"
      >
        <h1 id={titleId} className="font-display text-3xl font-extrabold leading-tight">
          {title}
        </h1>
        {quote ? <p className="text-base font-bold text-ink-soft">“{quote}”</p> : null}
        {types.length > 1 ? (
          <p className="text-sm font-semibold text-ink-soft">
            {text.progressTypes.replace('{n}', String(types.length)).replace('{types}', types.map(gameTypeLabel).join(', '))}
          </p>
        ) : null}

        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
          {text.progressSteps.map((item, index) => {
            const done = index < step
            const doing = index === step

            return (
              <li key={item.title} aria-current={doing ? 'step' : undefined} className="flex items-center gap-1.5">
                {index > 0 ? <span aria-hidden="true" className="h-0.5 w-3 bg-ink/20" /> : null}
                <span
                  className={`rounded-full px-3 py-1 text-sm font-black ${
                    done ? 'bg-brand text-white' : doing ? 'bg-sun text-sun-ink' : 'bg-paper text-ink-soft'
                  }`}
                >
                  <span aria-hidden="true">
                    {done ? '✓ ' : ''}
                    {item.short}
                    {doing ? '…' : ''}
                  </span>
                  <span className="sr-only">
                    {item.title}
                    {done ? ` (${text.stepDone})` : doing ? ` (${text.stepDoing})` : ''}
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
        <p className="text-sm font-semibold text-ink-soft">{text.progressSteps[step].detail}</p>
        {/* Chỉ đọc to khi sang bước mới, không đọc từng % */}
        <p aria-live="polite" className="sr-only">
          {text.progressSteps[step].title}
        </p>

        <div aria-hidden="true" className="space-y-3 rounded-2xl border-2 border-dashed border-ink/15 bg-paper/50 p-4">
          <p className="text-xs font-bold text-ink-soft">{text.progressSheetLabel}</p>
          {SHEET_BAR_WIDTHS.map((width, index) => {
            const isWritten = index < written

            return (
              <div key={width} className="flex items-center gap-3">
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-black motion-safe:transition-colors motion-safe:duration-500 ${
                    isWritten ? 'bg-brand text-white' : 'bg-paper text-ink-soft'
                  }`}
                >
                  {isWritten ? '✓' : index + 1}
                </span>
                <span
                  style={{ width }}
                  className={`h-3 rounded-full motion-safe:transition-colors motion-safe:duration-500 ${isWritten ? 'bg-brand/30' : 'bg-paper'}`}
                />
              </div>
            )
          })}
        </div>

        <div
          role="progressbar"
          aria-label={text.progressLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-3 overflow-hidden rounded-full bg-paper"
        >
          <div className="h-full bg-brand motion-safe:transition-[width] motion-safe:duration-500" style={{ width: `${percent}%` }} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-ink-soft">{text.progressEstimateNote}</p>
          <Button type="button" variant="secondary" onClick={onCancel}>
            {text.cancelCreate}
          </Button>
        </div>
      </section>
    </div>
  )
})

export default CreateProgressPanel
