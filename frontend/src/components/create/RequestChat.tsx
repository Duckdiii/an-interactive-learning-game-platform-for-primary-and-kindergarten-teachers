import { useAddressed } from '../../hooks/useAddressed'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent, ReactNode } from 'react'
import { CHAT_MESSAGE_MAX } from '../../constants/aiLimits'
import { viText } from '../../constants/viText'
import type { ChatTurn, ClarifyingQuestion } from '../../types/understanding.types'
import Button from '../Button'
import Icon from '../ui/Icon'

interface RequestChatProps {
  messages: ChatTurn[]
  question: ClarifyingQuestion | null
  pending: boolean
  error: string | null
  canSend: boolean
  onSend: (text: string) => boolean
  onRetry: () => void
  /** Đổi tiêu đề, lời nhắc và mã phần tử khi dùng ở nơi khác trang tạo game (ví dụ sửa game bằng chat trong trình soạn). */
  labels?: { title: string; placeholder: string; thinking: string; inputLabel: string }
  idPrefix?: string
  /** Nhắn trước tin đầu tiên (ví dụ hướng dẫn cách nhắn). */
  intro?: string
  /** Nhãn ngữ cảnh hiển thị gọn trên thanh đầu (vd. "Toán · Mầm non"). */
  contextBadge?: string
  /** Nút phụ bên phải thanh đầu khung chat (vd. nút mở bảng AI hiểu khi đang thu gọn). */
  headerAction?: ReactNode
  /** Số ký tự tối đa của một tin (mặc định của khung chat tạo game). */
  maxLength?: number
}

const sectionText = viText.chat

function AssistantAvatar({ pulsing = false }: { pulsing?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-strong text-white shadow-xs ${pulsing ? 'animate-pulse motion-reduce:animate-none' : ''}`}
    >
      <Icon name="sparkles" className="h-4 w-4" />
    </span>
  )
}

/** Khung chat trợ lý AI phong cách Gemini/Claude/ChatGPT: luồng hội thoại thoáng, gợi ý nhanh và thanh nhập bo tròn dính đáy. */
export default function RequestChat({
  messages,
  question,
  pending,
  error,
  canSend,
  onSend,
  onRetry,
  labels,
  idPrefix = 'request-chat',
  intro,
  contextBadge,
  headerAction,
  maxLength = CHAT_MESSAGE_MAX,
}: RequestChatProps) {
  const shownError = useAddressed(error)
  const text = useAddressed(sectionText)
  const words = labels ?? { title: text.title, placeholder: text.placeholder, thinking: text.thinking, inputLabel: text.inputLabel }
  const [draft, setDraft] = useState('')
  const endRef = useRef<HTMLLIElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [messages.length, pending])

  // Tự co giãn chiều cao ô nhập theo nội dung giống composer của ChatGPT/Claude (tối đa ~128px).
  const resizeInput = (el: HTMLTextAreaElement | null) => {
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`
  }

  // Nút trả lời nhanh và "Thử lại" biến mất khi đang gửi: đưa tiêu điểm về ô nhập để bàn phím không rơi về đầu trang.
  const send = (value: string) => {
    if (!onSend(value)) return
    setDraft('')
    if (inputRef.current) {
      inputRef.current.style.height = 'auto'
      inputRef.current.focus()
    }
  }

  const retry = () => {
    onRetry()
    inputRef.current?.focus()
  }

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    send(draft)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send(draft)
    }
  }

  const canSubmit = canSend && Boolean(draft.trim())

  return (
    <section
      aria-labelledby={`${idPrefix}-title`}
      className="@container flex h-full min-h-0 flex-col overflow-hidden rounded-3xl border border-line/80 bg-surface shadow-card"
    >
      {/* Thanh đầu khung chat kiểu workspace AI */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 bg-paper/45 px-4 py-3 @sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <AssistantAvatar pulsing={pending} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={`${idPrefix}-title`} className="font-display text-lg font-extrabold leading-tight text-ink">
                {words.title}
              </h2>
              {contextBadge ? (
                <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-bold text-ink-soft">
                  {contextBadge}
                </span>
              ) : null}
            </div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${pending ? 'animate-pulse bg-sun motion-reduce:animate-none' : 'bg-journey-good'}`} />
              {pending ? words.thinking : 'Sẵn sàng trao đổi'}
            </p>
          </div>
        </div>
        {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
      </div>

      {/* Luồng hội thoại chính */}
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-4 @sm:px-5">
        {intro ? (
          <p className="mb-3 rounded-2xl border border-line/60 bg-paper/60 px-3.5 py-2.5 text-sm font-semibold text-ink-soft">
            {intro}
          </p>
        ) : null}

        <ol
          role="log"
          aria-live="polite"
          aria-label={text.logLabel}
          className="min-h-[18rem] max-h-[56vh] flex-1 space-y-4 overflow-y-auto pr-1 lg:max-h-none [scrollbar-width:thin]"
        >
          {messages.map((turn, index) => {
            const isTeacher = turn.role === 'TEACHER'
            return (
              <li
                key={index}
                className={`results-fade-up ${isTeacher ? 'flex justify-end' : 'flex items-start gap-3'}`}
              >
                {isTeacher ? null : <AssistantAvatar />}
                <div className={isTeacher ? 'max-w-[82%]' : 'min-w-0 max-w-[92%] flex-1'}>
                  {isTeacher ? null : (
                    <span aria-hidden="true" className="mb-1 block text-xs font-extrabold text-ink-soft">
                      {text.assistant}
                    </span>
                  )}
                  <p
                    className={[
                      'whitespace-pre-line text-[15px] leading-7',
                      isTeacher
                        ? 'rounded-2xl rounded-tr-sm border border-brand/20 bg-brand-soft/85 px-4 py-2.5 font-semibold text-ink shadow-xs'
                        : 'rounded-2xl rounded-tl-sm border border-line/60 bg-paper/70 px-4 py-3 text-ink',
                    ].join(' ')}
                  >
                    <span className="sr-only">{isTeacher ? text.you : text.assistant}: </span>
                    {turn.text}
                  </p>
                </div>
              </li>
            )
          })}
          {pending ? (
            <li className="results-fade-up flex items-start gap-3">
              <AssistantAvatar pulsing />
              <div className="min-w-0 flex-1">
                <span aria-hidden="true" className="mb-1 block text-xs font-extrabold text-ink-soft">
                  {text.assistant}
                </span>
                <p className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-line/60 bg-paper/70 px-4 py-3 text-sm font-semibold text-ink-soft">
                  {words.thinking}
                  <span aria-hidden="true" className="inline-flex gap-1 align-middle">
                    {[0, 150, 300].map((delay) => (
                      <span
                        key={delay}
                        style={{ animationDelay: `${delay}ms` }}
                        className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand motion-reduce:animate-none"
                      />
                    ))}
                  </span>
                </p>
              </div>
            </li>
          ) : null}
          <li ref={endRef} aria-hidden="true" />
        </ol>
      </div>

      {/* Gợi ý trả lời nhanh + lỗi + thanh nhập bo tròn liền khối dính đáy */}
      <div className="space-y-2.5 border-t border-line/60 bg-surface px-4 pb-3.5 pt-3 @sm:px-5">
        {question && !pending && question.quickReplies.length > 0 ? (
          <div role="group" aria-label={text.quickRepliesLabel} className="flex flex-wrap gap-2">
            {question.quickReplies.map((reply) => (
              <button
                key={reply}
                type="button"
                disabled={!canSend}
                onClick={() => send(reply)}
                className="inline-flex min-h-9 items-center rounded-full border border-brand/35 bg-brand-soft/45 px-3.5 py-1.5 text-sm font-bold text-brand-strong transition hover:-translate-y-0.5 hover:border-brand hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand-strong disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                {reply}
              </button>
            ))}
          </div>
        ) : null}

        {error ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-sun/60 bg-sun-soft/85 px-4 py-2.5 text-sm font-semibold text-sun-ink">
            <Icon name="alert" className="h-5 w-5 shrink-0" />
            <span className="flex-1">{shownError}</span>
            <Button type="button" variant="secondary" onClick={retry}>
              {text.retry}
            </Button>
          </div>
        ) : null}

        <form onSubmit={onSubmit}>
          <label htmlFor={`${idPrefix}-input`} className="sr-only">
            {words.inputLabel}
          </label>
          <div className="flex items-end gap-2 rounded-3xl border-2 border-line bg-paper/55 p-2 pl-4 transition focus-within:border-brand focus-within:bg-surface focus-within:shadow-card">
            <textarea
              id={`${idPrefix}-input`}
              ref={inputRef}
              rows={1}
              value={draft}
              maxLength={maxLength}
              placeholder={canSend || pending ? words.placeholder : text.limitReached}
              disabled={!canSend && !pending}
              onChange={(event) => {
                setDraft(event.target.value)
                resizeInput(event.currentTarget)
              }}
              onKeyDown={onKeyDown}
              className="max-h-32 min-h-[2.5rem] flex-1 resize-none bg-transparent py-2 text-[15px] leading-6 text-ink placeholder:text-ink-soft/80 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />
            <button
              type="submit"
              aria-label={text.send}
              title={text.send}
              disabled={!canSubmit}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white shadow-xs transition hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-strong disabled:cursor-not-allowed disabled:bg-ink/15 disabled:text-ink-soft"
            >
              <svg viewBox="0 0 20 20" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10 15V5M5.5 9.5 10 5l4.5 4.5" />
              </svg>
            </button>
          </div>
          <div className="mt-1.5 flex items-center justify-between px-2 text-[11px] font-semibold text-ink-soft">
            <span>Enter để gửi · Shift + Enter xuống dòng</span>
            {draft.length > 0 ? <span>{draft.length}/{maxLength}</span> : null}
          </div>
        </form>
      </div>
    </section>
  )
}
