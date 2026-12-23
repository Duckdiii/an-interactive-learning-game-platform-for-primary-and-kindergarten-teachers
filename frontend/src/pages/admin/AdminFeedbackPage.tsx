import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { listFeedback, updateFeedbackStatus } from '../../api/feedbackApi'
import Button from '../../components/Button'
import LoadingSpinner from '../../components/LoadingSpinner'
import Card from '../../components/ui/Card'
import ErrorNotice from '../../components/ui/ErrorNotice'
import FormField from '../../components/ui/FormField'
import { inputClass } from '../../components/ui/formStyles'
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES } from '../../constants/feedback'
import type { FeedbackCategory, FeedbackStatus } from '../../constants/feedback'
import { usePageTitle } from '../../hooks/usePageTitle'
import { parseApiError } from '../../utils/apiError'

const queryKey = ['admin', 'feedback'] as const
const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
})

export default function AdminFeedbackPage() {
  usePageTitle('Góp ý người dùng')
  const [category, setCategory] = useState<FeedbackCategory | ''>('')
  const [status, setStatus] = useState<FeedbackStatus | ''>('')
  const [page, setPage] = useState(0)
  const [message, setMessage] = useState('')
  const cache = useQueryClient()
  const query = useQuery({ queryKey: [...queryKey, category, status, page], queryFn: () => listFeedback(category, status, page) })
  const update = useMutation({
    mutationFn: ({ id, next }: { id: string; next: FeedbackStatus }) => updateFeedbackStatus(id, next),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey })
      setMessage('Đã cập nhật trạng thái.')
    },
  })

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <h1 className="font-display text-3xl font-extrabold">Góp ý người dùng</h1>
      <Card className="grid gap-4 sm:grid-cols-2">
        <FormField id="admin-feedback-category" label="Loại góp ý">
          <select id="admin-feedback-category" className={inputClass(false)} value={category}
            onChange={(event) => { setCategory(event.target.value as FeedbackCategory | ''); setPage(0) }}>
            <option value="">Tất cả loại</option>
            {Object.entries(FEEDBACK_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </FormField>
        <FormField id="admin-feedback-status" label="Lọc theo trạng thái">
          <select id="admin-feedback-status" className={inputClass(false)} value={status}
            onChange={(event) => { setStatus(event.target.value as FeedbackStatus | ''); setPage(0) }}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(FEEDBACK_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </FormField>
      </Card>
      {query.isPending ? <LoadingSpinner label="Đang tải góp ý" /> : null}
      {query.isError ? <ErrorNotice message="Chưa tải được góp ý."
        action={<Button variant="secondary" onClick={() => void query.refetch()}>Thử lại</Button>} /> : null}
      {update.isError ? <ErrorNotice message={parseApiError(update.error, 'Chưa cập nhật được trạng thái.').message} /> : null}
      {message ? <p role="status">{message}</p> : null}
      {query.data?.items.length === 0 ? <p>Chưa có góp ý phù hợp.</p> : null}
      {query.data?.items.map((item) => (
        <Card key={item.id} as="article">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h2 className="text-lg font-bold">{FEEDBACK_CATEGORIES[item.category]}</h2>
            <time dateTime={item.createdAt} className="text-sm text-ink-soft">{dateFormat.format(new Date(item.createdAt))}</time>
            {item.fromTeacher ? <span className="rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand-strong">Giáo viên</span> : null}
            {item.rating != null ? <span className="text-sm font-semibold">{item.rating}/5 sao</span> : null}
          </div>
          <p className="my-3 whitespace-pre-wrap break-words">{item.message}</p>
          {item.imageUrls?.length ? (
            <ul className="mb-3 flex flex-wrap gap-3">
              {item.imageUrls.map((url, index) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noreferrer">
                    <img src={url} alt={`Ảnh đính kèm ${index + 1}, mở trong thẻ mới`} loading="lazy"
                      className="h-28 w-40 rounded-xl border-2 border-line object-cover" />
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          <label className="block max-w-56 text-sm font-semibold">
            Trạng thái xử lý
            <select className={inputClass(false)} value={item.status} disabled={update.isPending}
              onChange={(event) => {
                setMessage('')
                update.mutate({ id: item.id, next: event.target.value as FeedbackStatus })
              }}>
              {Object.entries(FEEDBACK_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </Card>
      ))}
      {query.data && (page > 0 || query.data.totalPages > 1) ? (
        <nav aria-label="Phân trang góp ý" className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</Button>
          <span>Trang {page + 1}</span>
          <Button variant="secondary" disabled={page + 1 >= query.data.totalPages} onClick={() => setPage(page + 1)}>Trang sau</Button>
        </nav>
      ) : null}
    </div>
  )
}
