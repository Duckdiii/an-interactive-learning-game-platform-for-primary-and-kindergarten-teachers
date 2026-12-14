import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { sendFeedback } from '../api/feedbackApi'
import type { FeedbackInput } from '../api/feedbackApi'
import Button from '../components/Button'
import Card from '../components/ui/Card'
import ErrorNotice from '../components/ui/ErrorNotice'
import FormField from '../components/ui/FormField'
import { describedBy, inputClass, textareaClass } from '../components/ui/formStyles'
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

export default function SendFeedbackPage() {
  usePageTitle('Gửi góp ý')
  const [category, setCategory] = useState<FeedbackCategory>('GENERAL')
  const [message, setMessage] = useState('')
  const [rating, setRating] = useState<number | null>(null)
  const [pending, setPending] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const sending = useRef(false)
  const lastAttempt = useRef<FeedbackInput | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending.current || !message.trim()) return

    sending.current = true
    setPending(true)
    setError('')
    setSuccess(false)
    try {
      const text = message.trim()
      const last = lastAttempt.current
      const requestId = last?.category === category && last.message === text && last.rating === rating
        ? last.requestId : newRequestId()
      const input = { category, message: text, rating, requestId }
      lastAttempt.current = input
      await sendFeedback(input)
      lastAttempt.current = null
      setMessage('')
      setRating(null)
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
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="font-display text-3xl font-extrabold">Gửi góp ý</h1>
      <Card>
        <form onSubmit={submit}>
          <fieldset disabled={pending} className="space-y-5">
            <FormField id="feedback-category" label="Loại góp ý">
              <select id="feedback-category" className={inputClass(false)} value={category}
                onChange={(event) => setCategory(event.target.value as FeedbackCategory)}>
                {Object.entries(FEEDBACK_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </FormField>
            <FormField id="feedback-message" label="Nội dung" required
              hint="Vui lòng tránh ghi tên học sinh hoặc thông tin cá nhân."
              aside={<span className="text-sm text-ink-soft">{message.length}/{FEEDBACK_MAX_LENGTH}</span>}>
              <textarea id="feedback-message" className={textareaClass()} rows={6} required maxLength={FEEDBACK_MAX_LENGTH}
                aria-describedby={describedBy('feedback-message', { hint: true })} value={message}
                onChange={(event) => { setMessage(event.target.value); setSuccess(false) }} />
            </FormField>
            <FormField id="feedback-rating" label="Đánh giá trải nghiệm (tùy chọn)">
              <select id="feedback-rating" className={inputClass(false)} value={rating ?? ''}
                onChange={(event) => setRating(event.target.value ? Number(event.target.value) : null)}>
                <option value="">Chưa chấm điểm</option>
                {[1, 2, 3, 4, 5].map((score) => <option key={score} value={score}>{score} sao</option>)}
              </select>
            </FormField>
            {error ? <ErrorNotice message={error} /> : null}
            {success ? <p role="status" className="font-semibold text-emerald-800">Đã nhận góp ý của bạn.</p> : null}
            <Button type="submit" disabled={!message.trim() || pending}>{pending ? 'Đang gửi…' : 'Gửi góp ý'}</Button>
          </fieldset>
        </form>
      </Card>
    </div>
  )
}
