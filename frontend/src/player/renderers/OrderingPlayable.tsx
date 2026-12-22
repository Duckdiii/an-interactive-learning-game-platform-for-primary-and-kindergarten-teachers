import { useState } from 'react'
import type { CSSProperties } from 'react'
import { useDomLayout } from '../../games/common/useDomLayout'
import { useQuestionAudio } from '../../games/common/useQuestionAudio'
import { schoolbagAssets } from '../../utils/schoolbag'
import { handwashingAssets } from '../../utils/handwashing'
import { soundBus } from '../../services/pipeline/soundBus'
import type { AnswerResult } from '../../types/game-student.types'
import { resolveAssetUrl } from '../../utils/assetResolver'
import type { PlayableRendererProps } from './types'

/**
 * Trình dựng trò chơi Sắp xếp (ORDERING) cho học sinh K-5:
 * - Các khối thẻ đồ chơi Toy Blocks / Candy Blocks bo tròn 24px, hiệu ứng 3D vui mắt
 * - Cho phép trẻ chạm vào hai khối để đổi chỗ (tap to swap) hoặc bấm nút mũi tên trái/phải
 * - Mỗi lần di chuyển phát âm thanh bong bóng pop
 * - Nút "Xong rồi!" để nộp bài và nhận phản hồi chấm điểm trực quan
 */
export default function OrderingPlayable({ question, profile, onSubmit, playAudio }: PlayableRendererProps<'ORDERING'>) {
  const compact = useDomLayout()
  const replay = useQuestionAudio(compact ? question.audioUrl : undefined, { ttsText: compact ? question.audioText : undefined })
  const [items, setItems] = useState(() => [...question.steps])
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<AnswerResult | null>(null)
  const [changedIds, setChangedIds] = useState<string[]>([])

  const swap = (idxA: number, idxB: number) => {
    if (idxA < 0 || idxA >= items.length || idxB < 0 || idxB >= items.length || idxA === idxB) return
    const next = [...items]
    const temp = next[idxA]
    next[idxA] = next[idxB]
    next[idxB] = temp
    setItems(next)
    setChangedIds([next[idxA].id, next[idxB].id])
    soundBus.playPop()
    setSelectedIndex(null)
  }

  const handleCardClick = (index: number) => {
    if (submitting || result !== null) return
    setChangedIds([])

    if (selectedIndex === null) {
      setSelectedIndex(index)
      soundBus.playPop()
    } else if (selectedIndex === index) {
      setSelectedIndex(null)
    } else {
      swap(selectedIndex, index)
    }
  }

  const handleMove = (index: number, direction: 'left' | 'right', e: React.SyntheticEvent) => {
    e.stopPropagation()
    if (submitting || result !== null) return
    const targetIdx = direction === 'left' ? index - 1 : index + 1
    swap(index, targetIdx)
  }

  const handleSubmit = async () => {
    if (submitting || result !== null) return
    setSubmitting(true)
    try {
      const order = items.map((item) => item.id)
      const res = await onSubmit({ order })
      setResult(res)
      if (res.isCorrect) {
        soundBus.playCorrect()
      } else {
        soundBus.playWrong()
      }
    } catch {
      // Bỏ qua lỗi mạng cấp khung đã xử lý
    } finally {
      setSubmitting(false)
    }
  }

  const correctOrder = Array.isArray(result?.correctAnswer?.order)
    ? (result.correctAnswer.order as string[])
    : null

  // Thẻ chỉ có số hay phép tính đã tự rõ; hình tự gán (que tính...) làm bé rối.
  const autoImages = items.map((item) =>
    /^[\d\s+\-−×÷:=<>.,]+$/.test(item.text ?? '') ? null : resolveAssetUrl(item.text, item.visualPrompt))
  const autoImagesDistinct = new Set(autoImages).size === autoImages.length && !autoImages.includes(null)

  return (
    <div className="landscape-order @container flex h-full w-full flex-col items-center justify-between p-4 sm:p-6 select-none">
      {/* Tiêu đề / Lời nhắc */}
      <div className="landscape-order-prompt mb-4 flex items-center justify-center gap-2 text-center">
        <div className="min-w-0">
        <h2 className="text-xl sm:text-2xl font-black text-play-ink">
          {question.audioText ?? 'Bé hãy sắp xếp theo thứ tự đúng nhé!'}
        </h2>
        <p className="text-xs sm:text-sm font-semibold text-play-ink-soft mt-1">
          {selectedIndex !== null
            ? '👉 Hãy chạm vào một ô khác để đổi chỗ!'
            : 'Chạm chọn 2 ô để đổi chỗ, hoặc bấm mũi tên ⬅️ ➡️'}
        </p>
        </div>
        {compact && (question.audioText || question.audioUrl) && (
          <button type="button" className="landscape-tile min-h-11 shrink-0 px-3 text-sm font-bold" onClick={playAudio ?? replay}>Đọc lại</button>
        )}
      </div>

      {/* Dãy các khối thẻ đồ chơi (thẻ w-40: hai nút mũi tên mỗi nút rộng khoảng 66px, cao 64px) */}
      <div className={`landscape-order-grid flex flex-wrap items-center justify-center gap-3 sm:gap-4 w-full my-auto py-2 ${items.length === 5 ? 'max-w-5xl' : 'max-w-4xl'} ${items.length === 4 ? 'portrait:@max-[47rem]:max-w-96' : ''}`}
        style={{ '--landscape-order-cols': items.length } as CSSProperties}>
        {items.map((item, index) => {
          const isSelected = selectedIndex === index
          const isLocked = result !== null
          // Hình tự gán trùng nhau giữa các bước ("tay" cho cả 6 bước rửa tay) không giúp bé phân biệt: bỏ.
          const assetUrl = item.imageUrl || (autoImagesDistinct ? autoImages[index] : null)
          const handwashing = item.imageUrl?.startsWith(handwashingAssets)

          let borderBgClasses =
            'border-4 border-play-outline bg-play-surface shadow-md hover:scale-[1.02] active:scale-95'
          if (isSelected) {
            borderBgClasses =
              'border-4 border-play-primary ring-4 ring-play-primary/40 bg-play-surface scale-105 shadow-xl -translate-y-1'
          } else if (result) {
            borderBgClasses = result.isCorrect
              ? 'border-4 border-emerald-400 bg-emerald-50/80 shadow-xs'
              : 'border-4 border-rose-300 bg-rose-50/70 shadow-xs'
          }

          return (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              aria-label={`Vị trí ${index + 1}: ${item.text ?? 'Thẻ'}`}
              aria-pressed={isSelected}
              onClick={() => handleCardClick(index)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleCardClick(index)
                } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault()
                  handleMove(index, e.key === 'ArrowLeft' ? 'left' : 'right', e)
                }
              }}
              style={{
                minWidth: Math.min(profile.tokens.minTouch, 90),
                minHeight: Math.min(profile.tokens.minTouch, 100),
              }}
              className={[
                'landscape-order-card relative flex flex-col items-center justify-between rounded-3xl p-3 sm:p-4 transition-all duration-200 cursor-pointer w-40 md:w-44',
                borderBgClasses,
                changedIds.includes(item.id) ? 'landscape-pop' : '',
                result ? (result.isCorrect ? 'landscape-correct' : 'landscape-wrong') : '',
              ].join(' ')}
            >
              {/* Số thứ tự khối */}
              <div className="flex items-center justify-between w-full">
                <span className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-play-primary font-black text-white text-xs sm:text-sm shadow-xs">
                  {index + 1}
                </span>

              </div>

              {/* Ảnh minh họa vector nếu có */}
              {assetUrl ? (
                <img
                  src={assetUrl}
                  alt=""
                  aria-hidden="true"
                  className={assetUrl.startsWith('/assets/custom/seed-to-fruit-v1/') || assetUrl.startsWith(schoolbagAssets) || handwashing
                    ? 'landscape-order-stage-image h-24 w-auto max-w-full rounded-lg object-contain drop-shadow-xs'
                    : 'my-2 h-12 w-12 object-contain drop-shadow-xs sm:h-16 sm:w-16'}
                />
              ) : null}

              {/* Chữ mô tả */}
              {item.text && !handwashing ? (
                <span className="text-center font-extrabold text-sm sm:text-base text-play-ink line-clamp-2 leading-tight">
                  {item.text}
                </span>
              ) : null}

              {/* Nút mũi tên di chuyển nhanh: cao 64px (cỡ chạm tối thiểu cho trẻ nhỏ), nằm hàng riêng dưới chữ */}
              {!isLocked && (
                <div className="landscape-order-arrows mt-2 flex w-full items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={(e) => handleMove(index, 'left', e)}
                    aria-label="Di chuyển sang trái"
                    className="flex h-16 min-w-16 flex-1 items-center justify-center rounded-xl border border-play-outline bg-play-surface text-play-ink text-lg font-bold transition hover:bg-play-primary hover:text-white disabled:opacity-20 disabled:pointer-events-none"
                  >
                    ⬅️
                  </button>
                  <button
                    type="button"
                    disabled={index === items.length - 1}
                    onClick={(e) => handleMove(index, 'right', e)}
                    aria-label="Di chuyển sang phải"
                    className="flex h-16 min-w-16 flex-1 items-center justify-center rounded-xl border border-play-outline bg-play-surface text-play-ink text-lg font-bold transition hover:bg-play-primary hover:text-white disabled:opacity-20 disabled:pointer-events-none"
                  >
                    ➡️
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Hiển thị đáp án đúng nếu bé xếp sai */}
      {result && !result.isCorrect && correctOrder && (
        <div className="landscape-order-answer mt-2 text-center rounded-2xl bg-amber-50 border-2 border-amber-300 p-3 max-w-lg w-full">
          <p className="text-xs sm:text-sm font-bold text-amber-900 mb-1">
            💡 Thứ tự đúng là:
          </p>
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {correctOrder.map((stepId, i) => {
              const matched = question.steps.find((s) => s.id === stepId)
              // Giữ hình trong đáp án: thẻ gốc có thể bị ẩn trên màn thấp, và bé chưa biết đọc nhận ra bước bằng hình.
              const at = items.findIndex((s) => s.id === stepId)
              const image = matched?.imageUrl || (autoImagesDistinct ? autoImages[at] : null)
              return (
                <span
                  key={stepId}
                  className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1 text-xs font-bold text-play-ink border border-amber-200 shadow-xs"
                >
                  <strong className="text-play-primary">{i + 1}.</strong> 
                  {image ? <img src={image} alt="" aria-hidden="true" className="h-10 w-10 object-contain" /> : null}
                  {matched?.text ?? (image ? null : stepId)}
                </span>
              )
            })}
          </div>
        </div>
      )}

      {/* Nút xác nhận nộp bài */}
      {result === null && (
        <div className="landscape-order-submit mt-4 flex items-center justify-center w-full">
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="inline-flex items-center justify-center rounded-2xl px-8 py-3.5 font-display text-lg font-black text-white bg-play-primary border-b-4 border-play-primary-strong shadow-lg hover:brightness-105 active:translate-y-1 active:border-b-0 cursor-pointer transition-all"
          >
            {submitting ? 'Đang kiểm tra...' : 'Xong rồi! ✨'}
          </button>
        </div>
      )}
    </div>
  )
}
