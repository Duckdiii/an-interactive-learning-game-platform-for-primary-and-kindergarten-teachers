import { useRef, useState } from 'react'
import { soundBus } from '../../services/pipeline/soundBus'
import type { AnswerResult } from '../../types/game-student.types'
import { deduceThemeFromText, resolveAssetUrl } from '../../utils/assetResolver'
import type { PlayableRendererProps } from './types'

/**
 * Trình dựng trò chơi Tìm mục tiêu trong tranh (SPOT_THE_TARGET) cho K-5:
 * - Hiển thị bức tranh thế giới sống động (Theme Background hoặc Illustration)
 * - Lời nhắc tìm kiếm có biểu tượng kính lúp 🔍
 * - Bé chạm trực tiếp vào bức tranh tại vị trí mục tiêu
 * - Khi chạm đúng: hiệu ứng ngôi sao lấp lánh và âm thanh chiến thắng
 * - Khi chạm sai: hiển thị vị trí đã chạm và khoanh vùng vị trí đáp án đúng
 */
/** Ảnh hẹp hơn mức này coi là sprite (ảnh Kenney ~150px), không đủ nét để làm cả bức tranh. */
const SPRITE_MAX_WIDTH = 600

export default function SpotTheTargetPlayable({
  question,
  onSubmit,
}: PlayableRendererProps<'SPOT_THE_TARGET'>) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [clickCoord, setClickCoord] = useState<{ x: number; y: number } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<AnswerResult | null>(null)

  // Suy luận ảnh nền phù hợp theo chủ đề nếu câu hỏi chưa gắn imageUrl
  const deduced = deduceThemeFromText(
    `${question.targetDescription ?? ''} ${question.visualPrompt ?? ''}`
  )
  const backgroundUrl =
    (question as { imageUrl?: string }).imageUrl ||
    deduced.background ||
    '/assets/themes/farm/bg-farm.svg'

  const themeBackground = deduced.background || '/assets/themes/farm/bg-farm.svg'
  const [imageState, setImageState] = useState<'loading' | 'sprite' | 'scene' | 'failed'>('loading')
  const [imageAttempt, setImageAttempt] = useState(0)
  // Đổi URL lần tải lại với asset nội bộ, giữ nguyên URL ngoài có thể chứa chữ ký.
  const imageUrl = imageAttempt > 0 && backgroundUrl.startsWith('/assets/')
    ? `${backgroundUrl.split('#')[0]}${backgroundUrl.includes('?') ? '&' : '?'}retry=${imageAttempt}`
    : backgroundUrl
  const ready = imageState === 'sprite' || imageState === 'scene'
  const canPick = ready && !submitting && result === null

  const targetIcon = resolveAssetUrl(question.targetDescription)

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canPick) return

    const container = containerRef.current
    if (!container) return

    const rect = container.getBoundingClientRect()
    const width = rect.width > 0 ? rect.width : 100
    const height = rect.height > 0 ? rect.height : 100
    const clientX = typeof e.clientX === 'number' ? e.clientX : 50
    const clientY = typeof e.clientY === 'number' ? e.clientY : 50
    const rawX = (clientX - (rect.left || 0)) / width
    const rawY = (clientY - (rect.top || 0)) / height
    const x = Number.isFinite(rawX) ? Math.max(0, Math.min(1, rawX)) : 0.5
    const y = Number.isFinite(rawY) ? Math.max(0, Math.min(1, rawY)) : 0.5

    void pick(x, y)
  }

  const pick = async (x: number, y: number) => {
    if (!canPick) return
    setClickCoord({ x, y })
    setSubmitting(true)
    soundBus.playPop()

    try {
      const res = await onSubmit({ x, y })
      setResult(res)
      if (res.isCorrect) {
        soundBus.playCorrect()
      } else {
        soundBus.playWrong()
      }
    } catch {
      // Khung xử lý lỗi mạng
    } finally {
      setSubmitting(false)
    }
  }

  // Toạ độ vùng đúng từ máy chủ sau khi chấm
  const correctRegion = result?.correctAnswer as
    | { x: number; y: number; radius: number }
    | undefined

  return (
    <div className="landscape-spot flex h-full w-full flex-col items-center justify-between p-3 sm:p-5 select-none">
      {/* Tiêu đề & Lời nhắc tìm kiếm */}
      <div className="landscape-spot-title flex items-center gap-3 bg-play-surface px-5 py-2.5 rounded-2xl border-2 border-play-outline shadow-sm mb-3">
        <span className="text-2xl sm:text-3xl" aria-hidden="true">
          🔍
        </span>
        <div className="text-left">
          <h2 className="text-base sm:text-xl font-black text-play-ink">
            Bé hãy tìm: <span className="text-play-primary">{question.targetDescription}</span>
          </h2>
          <p className="text-xs font-semibold text-play-ink-soft">
            Chạm vào vật trong tranh.
          </p>
        </div>
        {targetIcon && (
          <img
            src={targetIcon}
            alt=""
            aria-hidden="true"
            className="h-9 w-9 sm:h-11 sm:w-11 object-contain ml-2 drop-shadow-xs"
          />
        )}
      </div>

      {/* Khung tranh tương tác */}
      <div
        ref={containerRef}
        role="button"
        tabIndex={0}
        aria-label={`Bức tranh tìm kiếm ${question.targetDescription}`}
        aria-disabled={!canPick}
        onClick={handleContainerClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            void pick(0.5, 0.5)
          }
        }}
        className="landscape-spot-scene relative aspect-[16/9] w-[min(100%,56rem,calc(55dvh*16/9))] rounded-3xl overflow-hidden border-4 border-play-outline shadow-xl cursor-crosshair bg-play-surface my-auto select-none"
      >
        {/* Ảnh nhỏ (sprite như ảnh Kenney) đặt trên nền chủ đề. */}
        {imageState === 'sprite' ? (
          <img src={themeBackground} alt="" className="absolute inset-0 h-full w-full object-cover pointer-events-none" />
        ) : null}
        {/* Mọi ảnh phủ khung 16:9 bằng object-contain như ở trình soạn (SpotTheTargetForm) để tọa độ chạm khớp hitRegion;
            ẩn tới khi biết kích thước để không nháy từ ảnh kéo giãn sang nền chủ đề. */}
        <img
          key={imageAttempt}
          src={imageUrl}
          alt=""
          data-testid="spot-target-image"
          onLoad={(e) => setImageState(e.currentTarget.naturalWidth < SPRITE_MAX_WIDTH ? 'sprite' : 'scene')}
          onError={() => setImageState('failed')}
          className={[
            'absolute inset-0 h-full w-full pointer-events-none',
            'object-contain',
            imageState === 'sprite' ? '[image-rendering:pixelated]' : '',
            !ready ? 'invisible' : '',
          ].join(' ')}
        />

        {/* Điểm bé vừa chạm */}
        {clickCoord && (
          <div
            style={{
              left: `${clickCoord.x * 100}%`,
              top: `${clickCoord.y * 100}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-20"
          >
            {result?.isCorrect ? (
              <div className="landscape-pop flex h-12 w-12 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-emerald-400/90 text-white font-black text-2xl shadow-xl ring-4 ring-emerald-200">
                ⭐
              </div>
            ) : (
              <div className="landscape-shake flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-amber-300 text-play-ink font-black text-lg shadow-md ring-2 ring-white">
                ✕
              </div>
            )}
          </div>
        )}

        {/* Vòng khoanh đáp án đúng nếu bé chạm sai */}
        {result && !result.isCorrect && correctRegion && (
          <div
            style={{
              left: `${correctRegion.x * 100}%`,
              top: `${correctRegion.y * 100}%`,
              width: `${Math.max(correctRegion.radius * 2 * 100, 16)}%`,
              height: `${Math.max(correctRegion.radius * 2 * 100, 16)}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-dashed border-emerald-400 bg-emerald-300/30 motion-safe:animate-pulse pointer-events-none z-10"
          />
        )}
      </div>

      {/* Thanh phản hồi kết quả */}
      <div className="landscape-spot-feedback min-h-11 flex items-center justify-center mt-2">
        {imageState === 'failed' && (
          <div className="grid gap-1 text-center text-sm font-bold text-play-ink">
            <p role="status">Chưa tải được tranh.</p>
            <button type="button" className="landscape-tile min-h-16 rounded-xl bg-play-surface px-2"
              onClick={() => { setImageState('loading'); setImageAttempt((attempt) => attempt + 1) }}>
              Tải lại tranh
            </button>
          </div>
        )}
        {result && (
          <p
            className={[
              'text-base sm:text-lg font-black',
              result.isCorrect ? 'text-play-primary' : 'text-amber-800',
            ].join(' ')}
          >
            {result.isCorrect
              ? '✨ Giỏi quá! Bé đã tìm thấy mục tiêu rồi!'
              : '🌱 Chưa đúng chỗ rồi. Hãy nhìn vị trí khoanh viền xanh nhé!'}
          </p>
        )}
      </div>
    </div>
  )
}
