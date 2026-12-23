import { useMemo, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, ReactNode } from 'react'
import { sendFeedback } from '../api/feedbackApi'
import type { FeedbackInput } from '../api/feedbackApi'
import FeedbackImagePicker from '../components/feedback/FeedbackImagePicker'
import { uploadMedia } from '../services/mediaService'
import Button from '../components/Button'
import Card from '../components/ui/Card'
import ErrorNotice from '../components/ui/ErrorNotice'
import FormField from '../components/ui/FormField'
import { describedBy, textareaClass } from '../components/ui/formStyles'
import { FEEDBACK_CATEGORIES, FEEDBACK_MAX_LENGTH } from '../constants/feedback'
import type { FeedbackCategory } from '../constants/feedback'
import { usePageTitle } from '../hooks/usePageTitle'
import { parseApiError } from '../utils/apiError'

function newRequestId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

interface CategoryMeta {
  description: string
  placeholder: string
  activeClass: string
  iconClass: string
  tags: readonly string[]
  icon: ReactNode
}

const CATEGORY_META: Record<FeedbackCategory, CategoryMeta> = {
  BUG: {
    description: 'Gặp sự cố khi tạo, sửa hoặc trình chiếu game',
    placeholder: 'Mô tả ngắn gọn màn hình gặp lỗi, thao tác đã thực hiện và điều xảy ra…',
    activeClass: 'border-journey-review bg-warn-soft/80 ring-2 ring-journey-review/25',
    iconClass: 'bg-journey-review/15 text-journey-review-edge',
    tags: [
      'Lỗi hiển thị',
      'Không lưu được',
      'Bấm nút không phản hồi',
      'Âm thanh / hình ảnh',
      'Trình chiếu bị giật',
      'Lỗi trên điện thoại',
    ],
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 9h8v5a4 4 0 0 1-8 0V9Z" />
        <path d="M9 9V7a3 3 0 0 1 6 0v2M4 11h4M16 11h4M5 15l3-1M19 15l-3-1M6 7l2 2M18 7l-2 2" />
      </svg>
    ),
  },
  SUGGESTION: {
    description: 'Ý tưởng mới giúp tiết học thú vị và nhanh hơn',
    placeholder: 'Chia sẻ tính năng hoặc cải tiến thầy cô mong muốn có thêm cho lớp học…',
    activeClass: 'border-sun bg-sun-soft/85 ring-2 ring-sun/35',
    iconClass: 'bg-sun/25 text-sun-ink',
    tags: [
      'Thêm loại trò chơi mới',
      'Kho hình phong phú hơn',
      'Gợi ý bám sát SGK',
      'Xuất báo cáo kết quả',
      'Chỉnh sửa nhanh hơn',
      'Chia sẻ với đồng nghiệp',
    ],
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.8c.7.5 1 1.2 1 2.2h5c0-1 .3-1.7 1-2.2A6 6 0 0 0 12 3Z" />
      </svg>
    ),
  },
  GENERAL: {
    description: 'Cảm nhận chung và trải nghiệm khi sử dụng',
    placeholder: 'Thầy cô thấy điểm nào hữu ích hoặc cần điều chỉnh để dễ dùng hơn?',
    activeClass: 'border-brand bg-brand-soft/80 ring-2 ring-brand/25',
    iconClass: 'bg-brand/15 text-brand-strong',
    tags: [
      'Giao diện thân thiện',
      'Học sinh rất thích',
      'Tạo game nhanh',
      'Dễ thao tác',
      'Cần hướng dẫn rõ hơn',
      'Tốc độ phản hồi',
    ],
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 8.3 8.3 0 0 1-3.8-.9L3 21l1.9-5.7a8.3 8.3 0 0 1-.9-3.8 8.5 8.5 0 0 1 8.5-8.5h.5A8.5 8.5 0 0 1 21 11v.5Z" />
      </svg>
    ),
  },
}

const FEEDBACK_AREAS = [
  'Trang chủ',
  'Tạo game AI',
  'Kệ trò chơi',
  'Trình chiếu / Chơi lớp',
  'Kết quả',
  'Hồ sơ & Lớp học',
  'Khác',
] as const

const RATING_LABELS: Record<number, { label: string; emoji: string; tone: string }> = {
  1: { label: 'Chưa hài lòng', emoji: '😕', tone: 'bg-warn-soft text-warn-ink' },
  2: { label: 'Cần cải thiện thêm', emoji: '🙂', tone: 'bg-warn-soft text-warn-ink' },
  3: { label: 'Khá ổn', emoji: '😊', tone: 'bg-sun-soft text-sun-ink' },
  4: { label: 'Rất tốt', emoji: '😄', tone: 'bg-brand-soft text-brand-strong' },
  5: { label: 'Tuyệt vời!', emoji: '🤩', tone: 'bg-brand-soft text-brand-strong' },
}

const BUG_TEMPLATE = 'Màn hình gặp lỗi:\nCác bước thao tác:\nKết quả mong muốn:'

interface SentRecord {
  id: string
  category: FeedbackCategory
  rating: number | null
  area: string | null
  tags: string[]
  excerpt: string
  sentAt: string
}

function buildContextPrefix(area: string | null, tags: readonly string[]) {
  const parts: string[] = []
  if (area) parts.push(`[Khu vực: ${area}]`)
  if (tags.length > 0) parts.push(`[Điểm ghi nhận: ${tags.join(', ')}]`)
  return parts.join(' ')
}

function composeFeedbackMessage(rawMessage: string, area: string | null, tags: readonly string[]) {
  const body = rawMessage.trim()
  const prefix = buildContextPrefix(area, tags)
  if (!prefix) return body
  return body ? `${prefix}\n${body}` : prefix
}

export default function SendFeedbackPage() {
  usePageTitle('Gửi góp ý')
  const [category, setCategory] = useState<FeedbackCategory>('GENERAL')
  const [area, setArea] = useState<string | null>(null)
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [rating, setRating] = useState<number | null>(null)
  const [hoveredRating, setHoveredRating] = useState<number | null>(null)
  const [pending, setPending] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [sentHistory, setSentHistory] = useState<SentRecord[]>([])
  const [images, setImages] = useState<File[]>([])
  const [fromTeacher, setFromTeacher] = useState(false)
  const uploaded = useRef(new Map<File, string>())
  const sending = useRef(false)
  const lastAttempt = useRef<FeedbackInput | null>(null)

  const categoryMeta = CATEGORY_META[category]
  const composedPreview = useMemo(() => composeFeedbackMessage(message, area, selectedTags), [message, area, selectedTags])
  const composedLength = composedPreview.length
  const overLimit = composedLength > FEEDBACK_MAX_LENGTH
  const lengthRatio = Math.min(100, Math.round((composedLength / FEEDBACK_MAX_LENGTH) * 100))
  const displayRating = hoveredRating ?? rating

  const handleCategoryChange = (next: FeedbackCategory) => {
    setCategory(next)
    setSelectedTags([])
    setSuccess(false)
  }

  const toggleTag = (tag: string) => {
    setSuccess(false)
    setSelectedTags((current) => (current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag]))
  }

  const insertBugTemplate = () => {
    setSuccess(false)
    setMessage((current) => (current.trim() ? `${current.trim()}\n\n${BUG_TEMPLATE}` : BUG_TEMPLATE))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending.current || !message.trim() || overLimit) return

    sending.current = true
    setPending(true)
    setError('')
    setSuccess(false)
    try {
      const text = composeFeedbackMessage(message, area, selectedTags)
      // Giữ mediaUrl đã tải để gửi lại không tải trùng và vẫn dùng đúng requestId cũ.
      const imageUrls: string[] = []
      for (const file of images) {
        let url = uploaded.current.get(file)
        if (!url) {
          url = (await uploadMedia(file, 'image')).mediaUrl
          uploaded.current.set(file, url)
        }
        imageUrls.push(url)
      }
      const last = lastAttempt.current
      const requestId = last?.category === category && last.message === text && last.rating === rating
        && last.imageUrls?.join() === imageUrls.join()
        && last.fromTeacher === fromTeacher
        ? last.requestId : newRequestId()
      const input: FeedbackInput = { category, message: text, rating, requestId, imageUrls, fromTeacher }
      lastAttempt.current = input
      await sendFeedback(input)
      lastAttempt.current = null

      const nowLabel = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
      setSentHistory((previous) => [
        {
          id: requestId,
          category,
          rating,
          area,
          tags: [...selectedTags],
          excerpt: message.trim(),
          sentAt: nowLabel,
        },
        ...previous,
      ])

      setMessage('')
      setImages([])
      setFromTeacher(false)
      uploaded.current.clear()
      setRating(null)
      setHoveredRating(null)
      setArea(null)
      setSelectedTags([])
      setCategory('GENERAL')
      setSuccess(true)
    } catch (caught) {
      const parsed = parseApiError(caught, 'Chưa gửi được góp ý. Bạn hãy thử lại.')
      setError(parsed.code === 'RATE_LIMITED' ? 'Bạn đã gửi nhiều góp ý. Hãy thử lại sau ít phút.' : parsed.message)
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Banner đầu trang với minh họa hộp thư & máy bay giấy chuyển động nhẹ */}
      <header className="results-fade-up relative overflow-hidden rounded-card border-2 border-brand/20 bg-gradient-to-r from-brand-soft/80 via-surface to-sun-soft/80 p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl space-y-1.5">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1 text-xs font-extrabold text-brand-strong shadow-xs">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand" />
              Hộp thư lắng nghe giáo viên
            </p>
            <h1 className="font-display text-3xl font-extrabold text-ink sm:text-4xl">Gửi góp ý</h1>
            <p className="text-base font-semibold text-ink-soft">
              Mọi báo lỗi, đề xuất hay cảm nhận của thầy cô đều giúp nền tảng ngày càng dễ dùng và thú vị hơn cho các em.
            </p>
          </div>
          <FeedbackHeroIllustration />
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19.5rem] lg:items-start">
        <Card className="results-fade-up" style={{ '--stagger-delay': '70ms' } as CSSProperties}>
          <form onSubmit={submit} noValidate>
            <fieldset disabled={pending} className="space-y-5">
              {/* 1. Loại góp ý dạng 3 thẻ trực quan */}
              <div className="space-y-2">
                <p id="feedback-category-label" className="text-base font-extrabold text-ink">
                  Loại góp ý
                </p>
                <div role="group" aria-labelledby="feedback-category-label" className="grid gap-2.5 sm:grid-cols-3">
                  {(Object.entries(FEEDBACK_CATEGORIES) as Array<[FeedbackCategory, string]>).map(([value, label]) => {
                    const meta = CATEGORY_META[value]
                    const active = category === value
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleCategoryChange(value)}
                        className={[
                          'group relative flex flex-col items-start gap-2 rounded-2xl border-2 p-3.5 text-left transition duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-brand-strong motion-reduce:transition-none motion-reduce:hover:translate-y-0',
                          active ? meta.activeClass : 'border-line bg-surface hover:border-brand/40 hover:bg-paper/60',
                        ].join(' ')}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span aria-hidden="true" className={`grid h-9 w-9 place-items-center rounded-xl transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none ${meta.iconClass}`}>
                            {meta.icon}
                          </span>
                          {active ? (
                            <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-full bg-brand text-white">
                              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M3.5 8.5 6.5 11.5 12.5 5" />
                              </svg>
                            </span>
                          ) : null}
                        </div>
                        <div>
                          <span className="block font-display text-base font-extrabold text-ink">{label}</span>
                          <span className="mt-0.5 block text-xs font-semibold leading-snug text-ink-soft">{meta.description}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 2. Khu vực / màn hình liên quan (tùy chọn) */}
              <div className="space-y-2">
                <p id="feedback-area-label" className="text-sm font-extrabold text-ink">
                  Khu vực liên quan <span className="font-semibold text-ink-soft">(tùy chọn)</span>
                </p>
                <div role="group" aria-labelledby="feedback-area-label" className="flex flex-wrap gap-2">
                  {FEEDBACK_AREAS.map((item) => {
                    const active = area === item
                    return (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setArea(active ? null : item)
                          setSuccess(false)
                        }}
                        className={[
                          'inline-flex min-h-9 items-center rounded-full border-2 px-3 py-1 text-xs font-extrabold transition sm:text-sm',
                          active
                            ? 'border-brand bg-brand text-white shadow-xs'
                            : 'border-line bg-paper/70 text-ink-soft hover:border-brand/40 hover:bg-brand-soft/40 hover:text-ink',
                        ].join(' ')}
                      >
                        {item}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 3. Chọn nhanh điểm ghi nhận theo đúng loại góp ý (tùy chọn) */}
              <div className="space-y-2">
                <p id="feedback-tags-label" className="text-sm font-extrabold text-ink">
                  Chọn nhanh điểm muốn ghi nhận <span className="font-semibold text-ink-soft">(tùy chọn)</span>
                </p>
                <div role="group" aria-labelledby="feedback-tags-label" className="flex flex-wrap gap-2">
                  {categoryMeta.tags.map((tag) => {
                    const active = selectedTags.includes(tag)
                    return (
                      <button
                        key={tag}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleTag(tag)}
                        className={[
                          'inline-flex min-h-9 items-center gap-1 rounded-full border-2 px-3 py-1 text-xs font-bold transition sm:text-sm',
                          active
                            ? 'border-sun-base bg-sun-soft text-sun-ink shadow-xs'
                            : 'border-line/80 bg-surface text-ink-soft hover:border-sun hover:bg-sun-soft/40 hover:text-ink',
                        ].join(' ')}
                      >
                        <span aria-hidden="true">{active ? '✓' : '+'}</span>
                        {tag}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 4. Nội dung chi tiết + chèn mẫu mô tả lỗi + thanh đếm ký tự */}
              <FormField
                id="feedback-message"
                label="Nội dung"
                required
                hint="Vui lòng tránh ghi tên học sinh hoặc thông tin cá nhân."
                aside={
                  <div className="flex items-center gap-2">
                    {category === 'BUG' ? (
                      <button
                        type="button"
                        onClick={insertBugTemplate}
                        className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-extrabold text-brand-strong transition hover:border-brand/50 hover:bg-brand-soft"
                      >
                        + Mẫu mô tả lỗi
                      </button>
                    ) : null}
                    <span className={`text-xs font-extrabold sm:text-sm ${overLimit ? 'text-rose-700' : 'text-ink-soft'}`}>
                      {composedLength}/{FEEDBACK_MAX_LENGTH}
                    </span>
                  </div>
                }
              >
                <textarea
                  id="feedback-message"
                  className={textareaClass(overLimit)}
                  rows={5}
                  required
                  maxLength={FEEDBACK_MAX_LENGTH}
                  placeholder={categoryMeta.placeholder}
                  aria-describedby={describedBy('feedback-message', { hint: true })}
                  aria-invalid={overLimit || undefined}
                  value={message}
                  onChange={(event) => {
                    setMessage(event.target.value)
                    setSuccess(false)
                  }}
                />
                <div aria-hidden="true" className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-line/60">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${overLimit ? 'bg-rose-600' : lengthRatio > 85 ? 'bg-sun' : 'bg-brand'}`}
                    style={{ width: `${lengthRatio}%` }}
                  />
                </div>
                {overLimit ? (
                  <p role="alert" className="mt-1 text-sm font-bold text-rose-700">
                    Nội dung kèm thông tin đã chọn vượt quá {FEEDBACK_MAX_LENGTH} ký tự. Hãy rút gọn bớt nhé.
                  </p>
                ) : null}
              </FormField>

              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-extrabold text-ink">
                <input type="checkbox" checked={fromTeacher} className="size-5 accent-brand-strong"
                  onChange={(event) => { setFromTeacher(event.target.checked); setSuccess(false) }} />
                Tôi là giáo viên
              </label>

              <FeedbackImagePicker files={images} onChange={(next) => { setImages(next); setSuccess(false) }} />

              {/* 5. Đánh giá trải nghiệm 1-5 sao tương tác có cảm xúc */}
              <div className="space-y-2 rounded-2xl border border-line/80 bg-paper/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p id="feedback-rating-label" className="text-sm font-extrabold text-ink">
                    Đánh giá trải nghiệm <span className="font-semibold text-ink-soft">(tùy chọn)</span>
                  </p>
                  {rating !== null ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRating(null)
                        setHoveredRating(null)
                      }}
                      className="text-xs font-bold text-ink-soft underline underline-offset-4 hover:text-ink"
                    >
                      Bỏ chấm
                    </button>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div
                    role="group"
                    aria-labelledby="feedback-rating-label"
                    className="flex items-center gap-1"
                    onMouseLeave={() => setHoveredRating(null)}
                  >
                    {[1, 2, 3, 4, 5].map((score) => {
                      const lit = displayRating !== null && score <= displayRating
                      const selected = rating === score
                      return (
                        <button
                          key={score}
                          type="button"
                          aria-label={`${score} sao`}
                          aria-pressed={selected}
                          onMouseEnter={() => setHoveredRating(score)}
                          onClick={() => {
                            setRating(score)
                            setSuccess(false)
                          }}
                          className="grid h-11 w-11 place-items-center rounded-xl transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-brand-strong motion-reduce:transition-none motion-reduce:hover:scale-100"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            className={`h-8 w-8 transition-colors duration-150 ${lit ? 'feedback-star-active fill-sun text-sun-base' : 'fill-surface text-line'}`}
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinejoin="round"
                          >
                            <path d="M12 2.7 14.9 8.6l6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.7Z" />
                          </svg>
                        </button>
                      )
                    })}
                  </div>
                  {displayRating !== null ? (
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-extrabold ${RATING_LABELS[displayRating].tone}`}>
                      <span aria-hidden="true">{RATING_LABELS[displayRating].emoji}</span>
                      {RATING_LABELS[displayRating].label}
                    </span>
                  ) : (
                    <span className="text-sm font-semibold text-ink-soft">Chạm vào ngôi sao để chấm điểm</span>
                  )}
                </div>
              </div>

              {error ? <ErrorNotice message={error} /> : null}

              {success ? (
                <div
                  role="status"
                  className="results-fade-up flex items-start gap-3 rounded-2xl border-2 border-brand/40 bg-brand-soft/80 p-4 text-brand-strong"
                >
                  <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-white">
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                      <path className="feedback-check-path" d="M5 13l4 4L19 7" />
                    </svg>
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-display text-lg font-extrabold">Đã nhận góp ý của bạn.</p>
                    <p className="text-sm font-semibold text-ink">
                      Cảm ơn thầy cô đã dành thời gian chia sẻ! Bạn có thể tiếp tục gửi thêm góp ý khác nếu cần.
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs font-semibold text-ink-soft">
                  {area || selectedTags.length > 0
                    ? 'Khu vực & điểm ghi nhận sẽ được đính kèm tự động cùng nội dung.'
                    : 'Chỉ cần nhập nội dung là thầy cô có thể gửi ngay.'}
                </p>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={!message.trim() || pending || overLimit}
                  className="group min-w-40"
                >
                  <span className="inline-flex items-center gap-2">
                    <svg
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      className={`h-5 w-5 transition-transform duration-200 motion-reduce:transition-none ${pending ? 'animate-pulse' : 'group-hover:translate-x-0.5 group-hover:-translate-y-0.5'}`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M22 2 11 13" />
                      <path d="M22 2 15 22l-4-9-9-4 20-7Z" />
                    </svg>
                    {pending ? 'Đang gửi…' : 'Gửi góp ý'}
                  </span>
                </Button>
              </div>
            </fieldset>
          </form>
        </Card>

        {/* Cột phụ đồng hành: quy trình tiếp nhận + các góp ý vừa gửi trong phiên */}
        <aside className="space-y-4">
          <Card padding="sm" className="results-fade-up border-brand/20 bg-surface" style={{ '--stagger-delay': '140ms' } as CSSProperties}>
            <h2 className="font-display text-lg font-extrabold text-ink">Góp ý của bạn đi đâu?</h2>
            <ol className="mt-3 space-y-3 text-sm font-semibold text-ink-soft">
              <li className="flex items-start gap-2.5">
                <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-extrabold text-brand-strong">1</span>
                <span><strong className="text-ink">Ghi nhận tức thì</strong> kèm phân loại, khu vực và điểm đánh giá.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sun-soft text-xs font-extrabold text-sun-ink">2</span>
                <span><strong className="text-ink">Đội ngũ rà soát</strong> các lỗi ưu tiên và ý tưởng hay từ giáo viên.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-math-soft text-xs font-extrabold text-math-ink">3</span>
                <span><strong className="text-ink">Cập nhật liên tục</strong> để tiết học trên lớp mượt mà hơn.</span>
              </li>
            </ol>
          </Card>

          {sentHistory.length > 0 ? (
            <Card padding="sm" className="results-fade-up border-brand/30 bg-brand-soft/30">
              <h2 className="font-display text-lg font-extrabold text-ink">Vừa gửi trong phiên này</h2>
              <ul className="mt-2.5 space-y-2">
                {sentHistory.map((item) => (
                  <li key={item.id} className="rounded-xl border border-line/70 bg-surface p-3 text-sm shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-extrabold text-brand-strong">
                        {FEEDBACK_CATEGORIES[item.category]}
                      </span>
                      <span className="text-xs font-bold text-ink-soft">{item.sentAt}</span>
                    </div>
                    {item.area ? (
                      <p className="mt-1 text-xs font-bold text-ink-soft">Khu vực: {item.area}</p>
                    ) : null}
                    <p className="mt-1 line-clamp-2 font-semibold text-ink">{item.excerpt}</p>
                    {item.rating !== null ? (
                      <p className="mt-1 text-xs font-extrabold text-sun-ink">
                        {'★'.repeat(item.rating)}{'☆'.repeat(5 - item.rating)} · {RATING_LABELS[item.rating].label}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : (
            <Card padding="sm" className="results-fade-up border-sun/40 bg-sun-soft/45" style={{ '--stagger-delay': '210ms' } as CSSProperties}>
              <h2 className="font-display text-base font-extrabold text-sun-ink">Mẹo viết góp ý nhanh</h2>
              <p className="mt-1 text-sm font-semibold leading-relaxed text-ink-soft">
                Nếu gặp lỗi, thầy cô chọn <strong className="text-ink">Báo lỗi</strong> rồi bấm <strong className="text-ink">+ Mẫu mô tả lỗi</strong> để điền nhanh theo khung sẵn.
              </p>
            </Card>
          )}
        </aside>
      </div>
    </div>
  )
}

function FeedbackHeroIllustration() {
  return (
    <svg aria-hidden="true" viewBox="0 0 140 96" className="hidden h-22 w-32 shrink-0 sm:block">
      <circle cx="24" cy="24" r="14" fill="#fff3b0" />
      <path className="journey-chest-sparkle" d="M114 14 l2.5 -6 l2.5 6 l6 2.5 l-6 2.5 l-2.5 6 l-2.5 -6 l-6 -2.5 z" fill="#f6b93b" />
      <path className="journey-chest-sparkle-delay" d="M22 68 l2 -4.5 l2 4.5 l4.5 2 l-4.5 2 l-2 4.5 l-2 -4.5 l-4.5 -2 z" fill="#0e7a57" fillOpacity="0.6" />
      <path d="M18 76 Q52 62 76 48" fill="none" stroke="#0e7a57" strokeOpacity="0.35" strokeWidth="2.5" strokeDasharray="4 6" strokeLinecap="round" />
      <g className="feedback-plane-float">
        <path d="M62 46 L124 22 L96 72 L83 56 L62 46 Z" fill="#ffffff" stroke="#0e7a57" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M124 22 L83 56 L86 70 L96 59" fill="#e3f3ec" stroke="#0e7a57" strokeWidth="2.2" strokeLinejoin="round" />
      </g>
    </svg>
  )
}
