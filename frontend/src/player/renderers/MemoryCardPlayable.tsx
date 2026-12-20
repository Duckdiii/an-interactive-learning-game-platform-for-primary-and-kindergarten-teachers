import { feedbackSound } from '../../services/pipeline/soundCatalog'
import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { playSound } from '../../games/common/sound'
import { playOrchardCue } from '../../games/common/orchardCues'
import OrchardProgress from '../../games/common/OrchardProgress'
import PlayButton from '../components/PlayButton'
import type { PairSide } from '../../types/game-dsl.types'
import { cardStyleOf } from '../../utils/presentation'
import { usePresentation } from '../theme/usePresentation'
import { useTheme } from '../theme/useTheme'
import MemoryCardFaces from './MemoryCardFaces'
import type { PlayableRendererProps } from './types'

const FLIP_MS = 450

interface CardItem {
  id: string
  pairId: string
  content: PairSide
}

/**
 * Trình dựng trò chơi Lật Thẻ Nhớ (MEMORY_CARD) cho Bé và Học Sinh.
 * Thiết kế theo phong cách Đồ họa Kẹo ngọt (Candy Gloss / Toy Palette):
 * - Thẻ có hiệu ứng lật vui mắt, viền bo tròn thân thiện mầm non
 * - Mặt úp mang biểu tượng và màu của thế giới (cardStyleOf); lật thẻ xoay 3D, các thẻ xuất hiện lần lượt
 * - Mặt ngửa là hình vẽ Vector SVG ngộ nghĩnh kèm chữ số/tên gọi to rõ
 * - Tự động phát âm thanh khi tìm đúng cặp và khi hoàn thành
 */
export default function MemoryCardPlayable({ question, profile, onSubmit, answerDisabled }: PlayableRendererProps<'MEMORY_CARD'>) {
  const [flippedCardIds, setFlippedCardIds] = useState<string[]>([])
  // Thẻ đang úp lại: giữ nội dung tới khi xoay xong (khớp thời gian .flip-inner) để trẻ thấy hình đang úp xuống.
  const [hidingCardIds, setHidingCardIds] = useState<string[]>([])
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([])
  const [flips, setFlips] = useState(0)
  const [wrongPairs, setWrongPairs] = useState<[string, string][]>([])
  const [isLocked, setIsLocked] = useState(false)
  const [submitFailed, setSubmitFailed] = useState(false)
  const cardStyle = cardStyleOf(usePresentation()?.world)
  const orchard = useTheme().id === 'farm'

  // Nhân đôi các cặp thành 2 thẻ và xáo bài theo id câu hỏi
  const cards = useMemo<CardItem[]>(() => {
    const list: CardItem[] = []
    for (const pair of question.pairs) {
      list.push({ id: `${pair.pairId}-a`, pairId: pair.pairId, content: pair.content })
      list.push({ id: `${pair.pairId}-b`, pairId: pair.pairId, content: pair.content })
    }

    let seed = 0
    for (let i = 0; i < question.id.length; i++) {
      seed = (seed * 31 + question.id.charCodeAt(i)) & 0xffffffff
    }

    return [...list].sort((a, b) => {
      const valA = (a.id.charCodeAt(0) * 17 + a.id.charCodeAt(a.id.length - 1) + seed) % 23
      const valB = (b.id.charCodeAt(0) * 17 + b.id.charCodeAt(b.id.length - 1) + seed) % 23
      return valA - valB
    })
  }, [question.id, question.pairs])

  const submitAnswer = async (matched: string[], flipCount: number) => {
    setSubmitFailed(false)
    try {
      const result = await onSubmit({ matchedPairIds: matched, flips: flipCount, wrongPairs })
      if (result.isCorrect) playSound(feedbackSound('correct'))
    } catch {
      setSubmitFailed(true)
    }
  }

  const handleCardClick = (card: CardItem) => {
    if (answerDisabled || isLocked) return
    if (matchedPairIds.includes(card.pairId)) return
    if (flippedCardIds.includes(card.id)) return
    playOrchardCue('paper')

    const nextFlips = flips + 1
    setFlips(nextFlips)

    if (flippedCardIds.length === 0) {
      setFlippedCardIds([card.id])
      return
    }

    if (flippedCardIds.length === 1) {
      const firstId = flippedCardIds[0]
      const firstCard = cards.find((c) => c.id === firstId)
      if (!firstCard) return

      setFlippedCardIds([firstId, card.id])

      if (firstCard.pairId === card.pairId) {
        // Khớp cặp!
        playSound(feedbackSound('pair-matched'))
        const nextMatched = [...matchedPairIds, card.pairId]
        setMatchedPairIds(nextMatched)
        setFlippedCardIds([])

        if (nextMatched.length === question.pairs.length) {
          void submitAnswer(nextMatched, nextFlips)
        }
      } else {
        // Chưa khớp, đợi 800ms để bé nhìn rồi úp lại
        const pair: [string, string] = firstCard.pairId < card.pairId
          ? [firstCard.pairId, card.pairId]
          : [card.pairId, firstCard.pairId]
        setWrongPairs((current) => current.some(([a, b]) => a === pair[0] && b === pair[1]) ? current : [...current, pair])
        setIsLocked(true)
        setTimeout(() => {
          setFlippedCardIds([])
          setHidingCardIds([firstId, card.id])
          setIsLocked(false)
          setTimeout(() => setHidingCardIds([]), FLIP_MS)
        }, 800)
      }
    }
  }

  return (
    <div className="landscape-memory flex h-full w-full flex-col items-center justify-center p-4">
      {/* Lời nhắc hoặc số cặp đã tìm thấy */}
      <div className="mb-4 flex items-center justify-between w-full max-w-2xl px-2">
        {orchard ? <OrchardProgress kind="flowers" earned={matchedPairIds.length} total={question.pairs.length}
          label={`Đã tìm được: ${matchedPairIds.length} / ${question.pairs.length} cặp`} /> : <span className="text-sm font-bold text-play-ink-soft">
          Đã tìm được: <strong className="text-play-primary">{matchedPairIds.length}</strong> / {question.pairs.length} cặp
        </span>}
        <span className="text-sm font-semibold text-play-ink-soft">
          Số lần lật: <strong className="text-play-ink">{flips}</strong>
        </span>
      </div>

      {/* Lưới các thẻ nhớ */}
      {/* Số cột theo bề rộng thật của khung (cột 64px đến 112px): khung hẹp ở trình soạn thì xuống hàng, thẻ không đè nhau và không nhỏ hơn 64px. */}
      <div
        className="landscape-memory-grid grid gap-3 sm:gap-4 max-w-3xl w-full justify-center items-center"
        style={{ '--landscape-memory-cols': Math.max(1, question.pairs.length) } as CSSProperties}
      >
        {cards.map((card, index) => {
          const isMatched = matchedPairIds.includes(card.pairId)
          const isFlipped = isMatched || flippedCardIds.includes(card.id)
          const showContent = isFlipped || hidingCardIds.includes(card.id)

          return (
            <button
              key={card.id}
              type="button"
              disabled={answerDisabled || isMatched || isLocked}
              onClick={() => handleCardClick(card)}
              style={{
                minWidth: Math.min(profile.tokens.minTouch, 72),
                minHeight: Math.min(profile.tokens.minTouch, 72),
                borderRadius: cardStyle.radius,
                animationDelay: `${index * 60}ms`,
              }}
              aria-label={
                isFlipped
                  ? `Thẻ ${index + 1}: ${card.content.text ?? 'Hình minh họa'}`
                  : `Thẻ chưa lật số ${index + 1}`
              }
              className={[
                'flip-card card-in relative aspect-[4/5] w-full select-none focus:outline-none focus-visible:ring-4 focus-visible:ring-play-primary',
                'transition-transform',
                isMatched && 'landscape-pop',
                isFlipped ? (isMatched ? 'scale-95' : '-translate-y-1') : 'cursor-pointer hover:scale-105 active:scale-95',
              ].filter(Boolean).join(' ')}
            >
              <MemoryCardFaces content={card.content} cardStyle={cardStyle} flipped={isFlipped} showContent={showContent} matched={isMatched} />
            </button>
          )
        })}
      </div>
      {submitFailed && !answerDisabled ? (
        <PlayButton type="button" className="mt-4" onClick={() => void submitAnswer(matchedPairIds, flips)}>
          Gửi lại
        </PlayButton>
      ) : null}
    </div>
  )
}
