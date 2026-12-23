import { feedbackSound } from '../../services/pipeline/soundCatalog'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Layer } from 'react-konva'
import Text from '../common/CanvasText'
import { useCanvasFont } from '../common/useCanvasFont'
import type { MatchingQuestion } from '../../types/game-dsl.types'
import type { MatchingStudentQuestion } from '../../types/game-student.types'
import { measureWrappedTextHeight } from '../common/measureText'
import { STAGE_WIDTH } from '../common/mediaLayout'
import QuestionAudioButton from '../common/QuestionAudioButton'
import QuestionIllustration from '../common/QuestionIllustration'
import ResponsiveStage from '../common/ResponsiveStage'
import OrchardProgress from '../common/OrchardProgress'
import { useTheme } from '../../player/theme/useTheme'
import { playSound } from '../common/sound'
import { useFeedback } from '../common/useFeedback'
import { useGamePalette } from '../common/useGamePalette'
import { useIllustration } from '../common/useIllustration'
import { useQuestionAudio } from '../common/useQuestionAudio'
import SceneBackground, { QuestionPanel } from '../common/SceneBackground'
import { prefersReducedMotion, useAnimationTime, useReducedMotionPreference } from '../common/useAnimationTime'
import { useCompactLandscape } from '../common/useCompactLandscape'
import { useDomLayout } from '../common/useDomLayout'
import MatchingLandscape from './MatchingLandscape'
import MatchingCard, { type MatchingCardState } from './MatchingCard'
import MatchingConfirmButton from './MatchingConfirmButton'
import MatchingLines, { type MatchingLine } from './MatchingLines'
import {
  CARD_FONT_SIZE,
  HEADING_FONT_SIZE,
  HEADING_WIDTH,
  LEFT_X,
  cardContentHeight,
  cardRect,
  cardTextWidth,
  computeMatchingLayout,
  estimateTextHeight,
  lineAnchor,
  minCardHeightFor,
} from './matchingLayout'
import { canSubmit, createMatchingState, matchingReducer } from './matchingReducer'
import { missingCorrectLinks, verdictOfLink, type MatchingResult } from './matchingResult'
import type { MatchingAnswerResult, PairLink } from './matchingTypes'
import { correctLinksOf, isCorrectLocally, sideDisplay, viewOf } from './matchingView'

/**
 * Prop phụ thuộc `mode` (union) để sai là lỗi lúc build thay vì lỗi lúc chạy:
 * - preview: GV xem trước, `question` là dạng giáo viên (có `pairs`). Nối tự do rồi bấm «Xong rồi!»; component
 *   chấm cục bộ. `onAnswered` chỉ để thông báo (không cần kết quả).
 * - play: `question` là dạng học sinh (id mờ, hai cột đã xáo). Cha gọi API chấm và PHẢI trả kết quả
 *   (`MatchingAnswerResult`); thiếu thì ô khoá mà không có feedback. Component không tự chấm. Nên kèm
 *   `correctAnswer.matches` để hiện đáp án đúng cho trẻ học khi trả lời sai.
 * - review: xem lại, `matches` là các cặp học sinh đã nối (rỗng nếu hết giờ/bỏ qua); khoá sẵn, không nút nộp.
 */
type MatchingModeProps =
  | {
      mode: 'preview'
      question: MatchingQuestion
      onAnswered?: (matches: PairLink[]) => void
      /** Ngừng nhận chạm (ví dụ hết giờ, cha đang nộp thay). */
      disabled?: boolean
    }
  | {
      mode: 'play'
      question: MatchingStudentQuestion
      onAnswered: (matches: PairLink[]) => MatchingAnswerResult | Promise<MatchingAnswerResult>
      disabled?: boolean
      /** Tự nộp ngay khi nối xong cặp cuối (khung Bé: chạm là chấm), không cần bấm «Xong rồi!». Lỗi nộp thì chờ trẻ bấm nút, không tự nộp lại. */
      submitOnComplete?: boolean
    }
  | { mode: 'review'; question: MatchingQuestion; matches: PairLink[] }

/**
 * `minTouchPx` (cả 3 mode): vùng chạm tối thiểu SAU khi canvas co theo màn hình; có thì chiều cao hàng được nới để thẻ không thấp hơn số này.
 * Bỏ trống thì bố cục như cũ (trình soạn của giáo viên).
 */
export type MatchingRendererProps = MatchingModeProps & { minTouchPx?: number; onPairLinked?: (correct: boolean) => void }

const PAIR_MATCHED_SOUND = feedbackSound('pair-matched')

const HEADING_PADDING = 8

/** Lớp ngoài chỉ đặt `key`: đổi câu/mode/bài xem lại thì dựng lại toàn bộ state (cách React khuyến nghị). */
export default function MatchingRenderer(props: MatchingRendererProps) {
  const resetKey =
    props.mode === 'review'
      ? `review-${props.question.id}-${JSON.stringify(props.matches)}`
      : `${props.mode}-${props.question.id}`
  return <MatchingBoard key={resetKey} {...props} />
}

function MatchingBoard(props: MatchingRendererProps) {
  const { question } = props
  const domLayout = useDomLayout()
  // Riêng màn thấp xoay ngang mới tắt tự nộp; lớp da chủ đề trên màn rộng vẫn tự nộp như bản khung vẽ.
  const compact = useCompactLandscape()
  const usedCompact = useRef(compact)
  useEffect(() => {
    if (compact) usedCompact.current = true
  }, [compact])
  // Màu đường nối theo ô trái, ổn định khi nối/gỡ; cố ý không có đỏ hay xanh lá (hai màu dành cho kết quả). Xem games/common/palette.ts.
  const { linkColors: LINK_COLORS, correctLine: CORRECT_COLOR, wrongLine: WRONG_COLOR } = useGamePalette()
  const { showFeedback } = useFeedback()
  const { image: illustration, reserveSpace: hasIllustration } = useIllustration(question.imageUrl)
  const playAudio = useQuestionAudio(question.audioUrl)

  const view = useMemo(() => viewOf(question), [question])
  const pairCount = view.leftItems.length

  const [state, dispatch] = useReducer(matchingReducer, props, (initial) =>
    initial.mode === 'review' ? createMatchingState(initial.matches, 'done') : createMatchingState(),
  )
  const [submitted, setSubmitted] = useState<MatchingResult | null>(null)
  // Đồng hồ chỉ chạy lúc thẻ bật vào và ngay sau khi nối/chấm; rảnh thì dừng để màn hình không bị vẽ lại 30 lần/giây.
  const animatedUntil = useRef(0)
  const [wake, setWake] = useState(0)
  const keepAnimating = useCallback((t: number) => t < animatedUntil.current, [])
  const time = useAnimationTime(props.mode !== 'review', keepAnimating, wake)
  const reducedMotion = useReducedMotionPreference()
  const animateFor = (seconds: number) => {
    animatedUntil.current = Math.max(animatedUntil.current, timeRef.current + seconds)
    setWake((n) => n + 1)
  }
  const [lastLink, setLastLink] = useState<{ left: string; right: string; startedAt: number } | null>(null)
  // Thẻ bật vào lần lượt chỉ khi đồng hồ hoạt ảnh chạy; không thì đồng hồ đứng ở 0 và thẻ phải hiện ngay.
  const [entering] = useState(
    () => props.mode !== 'review' && !prefersReducedMotion() && typeof requestAnimationFrame === 'function',
  )
  const appearDelayOf = (order: number) => (entering && !reducedMotion ? order * 0.07 : null)
  if (animatedUntil.current === 0 && entering) animatedUntil.current = pairCount * 2 * 0.07 + 0.6
  // Lúc chấm xong (theo đồng hồ hoạt ảnh): thẻ đúng nảy lên, thẻ sai lắc nhẹ đúng một lần.
  const [reactedAt, setReactedAt] = useState<number | null>(null)
  const timeRef = useRef(time)
  useEffect(() => {
    timeRef.current = time
  }, [time])

  // Xem lại: kết quả suy ra ngay từ các cặp đã nối. Chơi/xem trước: lấy từ lúc chấm.
  const result: MatchingResult | null =
    props.mode === 'review'
      ? {
          isCorrect: isCorrectLocally(props.matches, pairCount),
          correctLinks: correctLinksOf(props.question),
        }
      : submitted

  // Kết quả của lượt chấm bất đồng bộ chỉ áp dụng nếu component còn sống (chưa đổi câu/đóng).
  const activeRef = useRef(true)
  useEffect(() => {
    activeRef.current = true
    return () => {
      activeRef.current = false
    }
  }, [])

  // ---- bố cục (đo chữ thật, đo không được thì ước lượng) ----
  const headingText = question.audioText
  const font = useCanvasFont()
  const headingHeight = useMemo(() => {
    if (!headingText) return 0
    const measured = measureWrappedTextHeight({ text: headingText, fontSize: HEADING_FONT_SIZE, width: HEADING_WIDTH, fontFamily: font })
    return (measured ?? estimateTextHeight(headingText, HEADING_FONT_SIZE, HEADING_WIDTH)) + HEADING_PADDING
  }, [headingText, font])

  // Thẻ có ảnh tải lỗi báo về đây: khi đó thẻ hiện chữ dự phòng (`visualPrompt`) thay ảnh, có thể dài hơn chỗ
  // đã chừa cho ảnh, nên phải tính lại chiều cao hàng. Khoá gồm cả cột vì ở dạng giáo viên hai cột dùng
  // chung `pairId`.
  const [failedImages, setFailedImages] = useState<ReadonlySet<string>>(() => new Set())
  const markImageFailed = useCallback((key: string) => {
    // Trả lại đúng tập cũ nếu đã có để lần báo lặp lại không gây render thừa.
    setFailedImages((previous) => (previous.has(key) ? previous : new Set(previous).add(key)))
  }, [])

  const cardContentHeights = useMemo(
    () =>
      [
        ...view.leftItems.map((item) => ({ item, key: `left-${item.id}` })),
        ...view.rightItems.map((item) => ({ item, key: `right-${item.id}` })),
      ].map(({ item, key }) => {
        const { text, hasImage } = sideDisplay(item.content, failedImages.has(key))
        const width = cardTextWidth(hasImage)
        const textHeight = text
          ? (measureWrappedTextHeight({ text, fontSize: CARD_FONT_SIZE, width, fontStyle: 'bold', fontFamily: font }) ??
            estimateTextHeight(text, CARD_FONT_SIZE, width))
          : 0
        return cardContentHeight({ hasImage, textHeight })
      }),
    [view, failedImages, font],
  )

  // Hệ số co do ResponsiveStage đo (1 trước khi đo xong); chỉ dùng để nới chiều cao hàng theo `minTouchPx`.
  const [scale, setScale] = useState(1)

  const layout = computeMatchingLayout({
    minCardHeight: props.minTouchPx ? minCardHeightFor(props.minTouchPx, scale) : undefined,
    hasIllustration,
    hasAudio: Boolean(question.audioUrl),
    headingHeight,
    pairCount,
    cardContentHeights,
    showConfirmButton: props.mode !== 'review',
  })

  // ---- tương tác ----
  const interactive = props.mode !== 'review' && !props.disabled

  const handleTapLeft = (id: string) => {
    if (!interactive) return
    dispatch({ type: 'tapLeft', id })
  }

  const handleTapRight = (id: string) => {
    if (!interactive) return
    // Âm «nối được» phát đúng lúc một cặp mới được tạo (đang chọn một ô trái và chạm ô phải).
    if (state.phase === 'pairing' && state.selectedLeftId !== null) {
      if (!reducedMotion && timeRef.current > 0) animateFor(0.4)
      if (!reducedMotion && timeRef.current > 0) setLastLink({ left: state.selectedLeftId, right: id, startedAt: timeRef.current })
      if (props.mode === 'preview' && props.onPairLinked) {
        props.onPairLinked(isCorrectLocally([{ leftPairId: state.selectedLeftId, rightPairId: id }], 1))
      } else {
        playSound(PAIR_MATCHED_SOUND)
      }
    }
    dispatch({ type: 'tapRight', id })
  }

  const handleSubmit = async () => {
    if (props.mode === 'review' || !interactive || !canSubmit(state, pairCount)) return
    const links = state.links
    dispatch({ type: 'submitStart', total: pairCount })

    if (props.mode === 'preview') {
      const isCorrect = isCorrectLocally(links, pairCount)
      setSubmitted({ isCorrect, correctLinks: correctLinksOf(props.question) })
      animateFor(2)
      setReactedAt(timeRef.current)
      dispatch({ type: 'submitDone' })
      showFeedback(isCorrect)
      // Kiểu `void` không chặn được cha truyền hàm async; bọc lại để Promise bị reject không thành
      // unhandled rejection.
      Promise.resolve(props.onAnswered?.(links)).catch((error) => {
        console.error('MatchingRenderer: onAnswered (preview) bị lỗi', error)
      })
      return
    }

    // mode === 'play': Backend chấm thật qua component cha; không tự chấm ở đây.
    try {
      const answer = await props.onAnswered(links)
      if (!activeRef.current) return // đã đổi câu/đóng, bỏ qua kết quả cũ
      setSubmitted({ isCorrect: answer.isCorrect, correctLinks: answer.correctAnswer?.matches ?? [] })
      animateFor(2)
      setReactedAt(timeRef.current)
      dispatch({ type: 'submitDone' })
      // Kiểu đã bắt buộc có `isCorrect`; vẫn kiểm tra lúc chạy phòng cha viết bằng JS hoặc ép kiểu sai
      // (khi đó chỉ khoá lại, không phát feedback).
      if (typeof answer.isCorrect === 'boolean') showFeedback(answer.isCorrect)
    } catch (error) {
      if (!activeRef.current) return
      console.error('MatchingRenderer: onAnswered bị lỗi, mở khoá lại để thử lại', error)
      dispatch({ type: 'submitFailed' })
    }
  }

  // Tự nộp một lần mỗi khi vừa nối đủ; sửa lại các cặp (không còn đủ) thì mới tự nộp lại được.
  const autoSubmittedRef = useRef(false)
  const submitOnComplete = props.mode === 'play' && props.submitOnComplete === true && !compact
  const readyToSubmit = interactive && canSubmit(state, pairCount)
  // Chỉ mở lại khi trẻ gỡ bớt cặp: đang nộp hoặc nộp lỗi (vẫn đủ cặp) không được tự nộp lại thành vòng lặp.
  const incomplete = state.links.length < pairCount
  useEffect(() => {
    if (incomplete) autoSubmittedRef.current = false
  }, [incomplete])
  useEffect(() => {
    if (readyToSubmit && submitOnComplete && !usedCompact.current && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true
      void handleSubmit()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ phản ứng khi trạng thái "nối đủ" đổi
  }, [readyToSubmit, submitOnComplete])

  // ---- dữ liệu để vẽ ----
  const leftIndexById = new Map(view.leftItems.map((item, index) => [item.id, index]))
  const rightIndexById = new Map(view.rightItems.map((item, index) => [item.id, index]))

  const lineBetween = (link: PairLink, color: string, dashed: boolean): MatchingLine | null => {
    const leftIndex = leftIndexById.get(link.leftPairId)
    const rightIndex = rightIndexById.get(link.rightPairId)
    if (leftIndex === undefined || rightIndex === undefined) return null
    return {
      key: `${dashed ? 'missing' : 'link'}-${link.leftPairId}-${link.rightPairId}`,
      from: lineAnchor(layout, 'left', leftIndex),
      to: lineAnchor(layout, 'right', rightIndex),
      color,
      dashed,
      drawn: !result && !reducedMotion && lastLink?.left === link.leftPairId && lastLink.right === link.rightPairId
        ? Math.min(1, Math.max(0, (time - lastLink.startedAt) / 0.24))
        : 1,
    }
  }

  const lines: MatchingLine[] = []
  for (const link of state.links) {
    const color = result
      ? verdictOfLink(link, result) === 'correct'
        ? CORRECT_COLOR
        : WRONG_COLOR
      : LINK_COLORS[(leftIndexById.get(link.leftPairId) ?? 0) % LINK_COLORS.length]
    const line = lineBetween(link, color, false)
    if (line) lines.push(line)
  }
  if (result) {
    for (const link of missingCorrectLinks(state.links, result)) {
      const line = lineBetween(link, CORRECT_COLOR, true)
      if (line) lines.push(line)
    }
  }

  const cardState = (link: PairLink | undefined, selected: boolean): MatchingCardState => {
    if (result) {
      if (!link) return 'idle'
      return verdictOfLink(link, result) === 'correct' ? 'correct' : 'wrong'
    }
    if (selected) return 'selected'
    return link ? 'linked' : 'idle'
  }
  const accentOf = (link: PairLink | undefined) =>
    link ? LINK_COLORS[(leftIndexById.get(link.leftPairId) ?? 0) % LINK_COLORS.length] : undefined

  const orchard = useTheme().id === 'farm' && props.mode !== 'review'
  const earned = result && (result.isCorrect || result.correctLinks.length)
    ? state.links.filter((link) => verdictOfLink(link, result) === 'correct').length
    : null
  const gardenProgress = orchard ? (
    <OrchardProgress kind="flowers" earned={result ? earned : 0} total={pairCount}
      label={earned !== null ? `${earned} / ${pairCount} cặp đúng`
        : result ? 'Đã chấm bài' : `${state.links.length} / ${pairCount} cặp đã nối`} />
  ) : null

  if (domLayout && props.mode !== 'review') {
    return <MatchingLandscape view={view} state={state} result={result} progress={gardenProgress}
      heading={headingText} imageUrl={illustration?.src} onReplay={question.audioUrl ? playAudio : undefined}
      disabled={!interactive} linkColors={LINK_COLORS} correctColor={CORRECT_COLOR} wrongColor={WRONG_COLOR}
      onLeft={handleTapLeft} onRight={handleTapRight} onSubmit={handleSubmit} />
  }

  const showConfirm = layout.confirmButtonY !== null && state.phase !== 'done'

  return (
    <>
    {gardenProgress && <div className="orchard-progress-edge">{gardenProgress}</div>}
    <ResponsiveStage width={STAGE_WIDTH} height={layout.stageHeight} onScaleChange={setScale}>
      <Layer>
        <SceneBackground height={layout.stageHeight} />
        {layout.illustrationY !== null && <QuestionIllustration image={illustration} y={layout.illustrationY} />}

        {layout.headingY !== null && headingText ? <QuestionPanel y={layout.headingY} height={headingHeight} /> : null}
        {layout.headingY !== null && headingText && (
          <Text
            text={headingText}
            fontSize={HEADING_FONT_SIZE}
            x={LEFT_X}
            y={layout.headingY}
            width={HEADING_WIDTH}
            height={headingHeight}
            align="center"
            verticalAlign="middle"
            listening={false}
          />
        )}

        {layout.audioButtonY !== null && <QuestionAudioButton y={layout.audioButtonY} onPress={playAudio} />}

        <MatchingLines lines={lines} />

        {view.leftItems.map((item, index) => {
          const link = state.links.find((l) => l.leftPairId === item.id)
          return (
            <MatchingCard
              key={`left-${item.id}`}
              {...cardRect(layout, 'left', index)}
              content={item.content}
              state={cardState(link, state.selectedLeftId === item.id)}
              accent={accentOf(link) ?? LINK_COLORS[index % LINK_COLORS.length]}
              colorIndex={index}
              time={time}
              reactedAt={reducedMotion ? null : reactedAt}
              appearDelay={appearDelayOf(index * 2)}
              onPress={() => handleTapLeft(item.id)}
              onImageFailed={() => markImageFailed(`left-${item.id}`)}
            />
          )
        })}

        {view.rightItems.map((item, index) => {
          const link = state.links.find((l) => l.rightPairId === item.id)
          return (
            <MatchingCard
              key={`right-${item.id}`}
              {...cardRect(layout, 'right', index)}
              content={item.content}
              state={cardState(link, false)}
              accent={accentOf(link)}
              colorIndex={index + 3}
              time={time}
              reactedAt={reducedMotion ? null : reactedAt}
              appearDelay={appearDelayOf(index * 2 + 1)}
              onPress={() => handleTapRight(item.id)}
              onImageFailed={() => markImageFailed(`right-${item.id}`)}
            />
          )
        })}

        {showConfirm && layout.confirmButtonY !== null && (
          <MatchingConfirmButton
            y={layout.confirmButtonY}
            label={state.phase === 'submitting' ? 'Đang chấm…' : 'Xong rồi!'}
            enabled={interactive && canSubmit(state, pairCount)}
            onPress={handleSubmit}
          />
        )}
      </Layer>
    </ResponsiveStage>
    </>
  )
}
