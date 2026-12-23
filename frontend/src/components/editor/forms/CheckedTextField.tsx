import { useCallback, useEffect, useRef, useState } from 'react'
import { viText } from '../../../constants/viText'
import { checkTextSafety } from '../../../services/safetyService'
import { parseApiError } from '../../../utils/apiError'
import type { Range } from '../../../utils/questionSpecs'
import Button from '../../Button'
import { usePendingEdits } from './PendingEditsContext'
import { withTimeout } from './safetyTimeout'
import FormField from '../../ui/FormField'
import { describedBy, inputClass, textareaClass } from '../../ui/formStyles'

interface CheckedTextFieldProps {
  id: string
  label: string
  // Nội dung đang có trong cấu hình game.
  value: string
  limits: Range
  // Lỗi từ bộ kiểm tra dữ liệu (độ dài, trùng...), đã ở dạng câu hiển thị.
  error?: string
  // Đánh dấu ô không hợp lệ (viền, aria-invalid) khi lời nhắn lỗi nằm ở chỗ khác (ví dụ lỗi chung của cả một bên của cặp).
  invalid?: boolean
  hint?: string
  multiline?: boolean
  // Trường bắt buộc thì hiện dấu sao; trường tùy chọn cho phép để trống (nội dung rỗng được áp như "bỏ trường").
  required?: boolean
  disabled?: boolean
  // Ô gọn trong một hàng (nhãn ẩn, bộ đếm chỉ hiện gần giới hạn) và chữ mờ gợi ý khi trống.
  compact?: boolean
  placeholder?: string
  onTextChange?: () => void
  // Từ nhiều tiếng: đang gõ dở sau dấu cách thì chưa áp, nếu không nơi nhận cắt mất dấu cách ("bác " rồi "sĩ" thành "bácsĩ").
  waitAfterSpace?: boolean
  onCommit: (text: string) => void
}

type Verdict = 'idle' | 'checking' | 'unsafe' | 'unavailable' | 'rate-limited'

// Thời gian chờ sau lần gõ cuối rồi mới áp nội dung vào game (để màn xem cập nhật ngay mà không kiểm tra từng phím).
const COMMIT_DELAY_MS = 350

// Ô chữ của form sửa tay (UC-05). Giáo viên gõ thì chữ nằm ở ô; ngừng gõ (hoặc rời ô) thì chữ được KIỂM TRA TỪ NGỮ rồi mới áp
// vào cấu hình game. Từ ngữ chưa phù hợp thì dừng cập nhật, GIỮ NGUYÊN nội dung cũ trong game, hiện đúng câu của SRS, và để
// nguyên chữ vừa gõ trong ô cho giáo viên sửa lại.
export default function CheckedTextField({ id, label, value, limits, error, invalid = false, hint, multiline = false, required = true, disabled = false, compact = false, placeholder, onTextChange, waitAfterSpace = false, onCommit }: CheckedTextFieldProps) {
  const text = viText.editor.form
  const [typed, setTyped] = useState<string | null>(null)
  const [verdict, setVerdict] = useState<Verdict>('idle')
  const requestRef = useRef(0)
  // Nội dung ĐÃ gửi đi kiểm tra: hẹn giờ và sự kiện rời ô không được gửi lại đúng nội dung đó (nếu không, lần kiểm tra chạy chậm sẽ bị
  // lần kiểm tra thứ hai xóa kết quả giữa chừng và màn hình nhấp nháy). Gõ thêm thì xóa mốc này.
  const submittedRef = useRef<string | null>(null)
  // Lần kiểm tra đang chạy và chữ đang chờ: để ô bị gỡ khỏi trang (đổi câu, xóa mục) vẫn áp nốt chữ vừa gõ thay vì mất lặng lẽ.
  // Các form áp chữ bằng cập nhật theo mã mục (không theo vị trí), nên áp muộn lên mục đã bị xóa là không làm gì.
  const inflightRef = useRef<Promise<unknown> | null>(null)
  const typedRef = useRef<string | null>(null)
  const { begin } = usePendingEdits()
  const beginRef = useRef(begin)
  const shown = typed ?? value
  // Chữ đã gõ nhưng chưa vào game (đang chờ hẹn giờ hoặc đang kiểm tra): trang phải biết để không Lưu/Chơi thử trên bản cũ.
  // Chữ bị từ chối hoặc chưa kiểm tra được thì KHÔNG tính (nó sẽ không bao giờ vào game nếu giáo viên không làm gì).
  const applying = typed !== null && (verdict === 'idle' || verdict === 'checking')

  const commit = useCallback(
    async (next: string) => {
      requestRef.current += 1

      const request = requestRef.current

      if (next === value) {
        setTyped(null)
        setVerdict('idle')

        return
      }

      submittedRef.current = next
      setVerdict('checking')

      try {
        // Quá thời gian thì coi như chưa kiểm tra được (nhánh `catch`), để không khóa Lưu và Chơi thử mãi.
        const check = withTimeout(checkTextSafety([next]))

        inflightRef.current = check
        const result = await check

        // Có lần gõ hoặc lần kiểm tra mới hơn thì bỏ kết quả cũ.
        if (request !== requestRef.current) return

        if (!result.safe) {
          setVerdict('unsafe')

          return
        }

        onCommit(next)
        setTyped(null)
        setVerdict('idle')
      } catch (error) {
        if (request !== requestRef.current) return

        if (parseApiError(error, '').code === 'RATE_LIMITED') {
          setVerdict('rate-limited')

          return
        }

        // Lỗi kết nối: cho phép thử lại khi rời ô hoặc bấm nút "Kiểm tra lại".
        submittedRef.current = null
        setVerdict('unavailable')
      }
    },
    [value, onCommit],
  )

  // Bản `commit` mới nhất cho bộ hẹn giờ (tránh dựng lại bộ hẹn giờ mỗi lần cha vẽ lại).
  const commitRef = useRef(commit)

  useEffect(() => {
    commitRef.current = commit
  })

  useEffect(() => {
    beginRef.current = begin
    typedRef.current = verdict === 'idle' || verdict === 'checking' ? typed : null
  })

  // Bị gỡ khỏi trang khi còn chữ chờ kiểm tra: không bỏ kết quả mà áp nốt, và giữ trạng thái "đang chờ" của trang tới khi xong.
  useEffect(
    () => () => {
      const pendingText = typedRef.current

      if (pendingText === null) return

      const done = beginRef.current()

      if (submittedRef.current !== pendingText) void commitRef.current(pendingText)

      const settle = () => {
        inflightRef.current = null
        done()
      }

      const inflight = inflightRef.current

      if (inflight) void inflight.then(settle, settle)
      else settle()
    },
    [],
  )

  useEffect(() => {
    if (typed === null || (waitAfterSpace && /\s$/.test(typed))) return

    const timer = setTimeout(() => {
      if (submittedRef.current !== typed) void commitRef.current(typed)
    }, COMMIT_DELAY_MS)

    return () => clearTimeout(timer)
  }, [typed, waitAfterSpace])

  useEffect(() => {
    if (!applying) return

    return begin()
  }, [applying, begin])

  const handleChange = (next: string) => {
    onTextChange?.()
    requestRef.current += 1
    submittedRef.current = null
    setVerdict('idle')
    setTyped(next === value ? null : next)
  }

  // Rời ô thì áp ngay (không đợi hẹn giờ); chữ đã bị từ chối thì không kiểm tra lại cùng một nội dung.
  const handleBlur = () => {
    if (typed !== null && submittedRef.current !== typed) void commit(typed)
  }

  const size = [...shown.trim().normalize('NFC')].length
  const safetyMessage = {
    idle: undefined,
    checking: undefined,
    unsafe: `${text.unsafe} ${text.unsafeKept}`,
    unavailable: text.safetyUnavailable,
    'rate-limited': text.safetyRateLimited,
  }[verdict]
  const shownError = safetyMessage ?? error
  const isInvalid = Boolean(shownError) || invalid
  const common = {
    id,
    value: shown,
    disabled,
    onChange: (event: { target: { value: string } }) => handleChange(event.target.value),
    onBlur: handleBlur,
    'aria-invalid': isInvalid ? (true as const) : undefined,
    'aria-describedby': describedBy(id, { hint: Boolean(hint), error: Boolean(shownError) }),
  }

  // Kiểu gọn cho ô nằm trong một hàng (ví dụ hàng cặp ghép): nhãn chỉ cho trình đọc màn hình, bộ đếm ký tự chỉ hiện khi gần chạm giới hạn.
  if (compact) {
    return (
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <input {...common} type="text" placeholder={placeholder} className={inputClass(isInvalid)} />
        {hint ? (
          <p id={`${id}-hint`} className="sr-only">
            {hint}
          </p>
        ) : null}
        {size > limits.max * 0.8 ? (
          <p className={['mt-1 text-xs', size > limits.max ? 'font-bold text-rose-800' : 'text-ink-soft'].join(' ')}>
            {size}/{limits.max} {text.characters}
          </p>
        ) : null}
        {shownError ? (
          <p id={`${id}-error`} className="mt-1 text-sm font-semibold text-rose-800">
            {shownError}
          </p>
        ) : null}
        <p role="status" className="sr-only">
          {verdict === 'checking' ? text.checking : (safetyMessage ?? '')}
        </p>
        {(verdict === 'unavailable' || verdict === 'rate-limited') && typed !== null ? (
          <Button type="button" variant="secondary" className="mt-2" onClick={() => void commit(typed)}>
            {text.recheck}
          </Button>
        ) : null}
      </div>
    )
  }

  return (
    <div>
      <FormField
        id={id}
        label={label}
        hint={hint}
        error={shownError}
        required={required}
        aside={
          <span className={['text-sm', size > limits.max ? 'font-bold text-rose-800' : 'text-ink-soft'].join(' ')}>
            {size}/{limits.max} {text.characters}
          </span>
        }
      >
        {multiline ? (
          <textarea {...common} rows={3} placeholder={placeholder} className={textareaClass(isInvalid)} />
        ) : (
          <input {...common} type="text" placeholder={placeholder} className={inputClass(isInvalid)} />
        )}
      </FormField>
      <p role="status" className="sr-only">
        {verdict === 'checking' ? text.checking : (safetyMessage ?? '')}
      </p>
      {(verdict === 'unavailable' || verdict === 'rate-limited') && typed !== null ? (
        <Button type="button" variant="secondary" className="mt-2" onClick={() => void commit(typed)}>
          {text.recheck}
        </Button>
      ) : null}
    </div>
  )
}
