import type { PairSide } from '../../types/game-dsl.types'
import { resolveAssetUrl } from '../../utils/assetResolver'
import type { CardStyle } from '../../utils/presentation'

interface MemoryCardFacesProps {
  content: PairSide
  cardStyle: CardStyle
  /** Đang ngửa (xoay 180 độ bằng .flip-inner.is-flipped). */
  flipped: boolean
  /** Có đưa hình và chữ vào DOM không: thẻ úp không được lộ đáp án. */
  showContent: boolean
  matched?: boolean
  /** false: mặt chữ chỉ hiện hình đã gắn, không đoán hình theo từ khóa (cặp hai mặt khác nhau sẽ lộ đáp án). */
  guessPicture?: boolean
}

/**
 * Hai mặt của một thẻ Lật thẻ: mặt úp theo thế giới của game (cardStyleOf) và mặt ngửa có hình + chữ. Dùng chung cho màn
 * chơi (MemoryCardPlayable) và trình soạn của giáo viên, để thẻ giáo viên thấy đúng là thẻ bé sẽ thấy. Bọc ngoài cần
 * class .flip-card (phối cảnh 3D, index.css).
 */
export default function MemoryCardFaces({ content, cardStyle, flipped, showContent, matched = false, guessPicture = true }: MemoryCardFacesProps) {
  const assetUrl = content.imageUrl || (guessPicture || !content.text ? resolveAssetUrl(content.text, content.visualPrompt) : null)
  return (
    <div className={`flip-inner${flipped ? ' is-flipped' : ''}`}>
      <div
        className="flip-face orchard-card-back flex items-center justify-center border-3 border-white/40 text-white shadow-sm"
        style={{ borderRadius: cardStyle.radius, background: `linear-gradient(135deg, ${cardStyle.backFrom}, ${cardStyle.backTo})` }}
      >
        <span aria-hidden="true" className="text-2xl sm:text-3xl select-none">{cardStyle.emblem}</span>
      </div>
      <div
        data-matched={matched || undefined}
        className={[
          'flip-face flip-front flex flex-col items-center justify-center gap-1.5 p-2 border-3',
          matched ? 'border-emerald-400 bg-emerald-50' : 'border-amber-400 bg-white shadow-md',
        ].join(' ')}
        style={{ borderRadius: cardStyle.radius }}
      >
        {matched && <span aria-hidden="true" className="orchard-material-mark">✓</span>}
        {showContent ? (
          <>
            {assetUrl ? (
              <img src={assetUrl} alt="" aria-hidden="true" className="h-12 w-12 sm:h-16 sm:w-16 md:h-20 md:w-20 object-contain drop-shadow-2xs" />
            ) : null}
            {content.text || !assetUrl ? (
              // Không có chữ lẫn hình thì hiện mô tả hình, để thẻ không trắng.
              <span className={`line-clamp-2 text-center ${(content.text?.length ?? 99) <= 8 ? 'text-base sm:text-xl' : 'text-xs sm:text-sm'} font-black text-play-ink leading-tight`}>{content.text || content.visualPrompt}</span>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  )
}
