import { useEffect, useMemo, useRef, useState, useContext } from 'react'
import { Layer } from 'react-konva'
import Text from '../common/CanvasText'
import { useCanvasFont } from '../common/useCanvasFont'
import type { QuizQuestion } from '../../types/game-dsl.types'
import type { StudentQuizQuestion } from '../../types/game-student.types'
import type { AnswerResult } from '../common/answerResult'
import { STAGE_WIDTH } from '../common/mediaLayout'
import { isInsideDialog, isPlainShortcut } from '../common/keyboard'
import { measureWrappedTextHeight } from '../common/measureText'
import OptionButton from '../common/OptionButton'
import { schoolbagChoiceImage, schoolbagQuizScene } from '../../utils/schoolbag'
import QuestionAudioButton from '../common/QuestionAudioButton'
import QuestionIllustration from '../common/QuestionIllustration'
import ResponsiveStage from '../common/ResponsiveStage'
import { SceneContext } from '../common/sceneContext'
import { useCompactLandscape } from '../common/useCompactLandscape'
import CompactQuiz from './CompactQuiz'
import { useFeedback } from '../common/useFeedback'
import { useIllustration } from '../common/useIllustration'
import { useQuestionAudio } from '../common/useQuestionAudio'
import { useAnimationTime } from '../common/useAnimationTime'
import { autoPicturesAllowed, objectKindForTheme, illustrationCount } from '../common/optionVisual'
import { usePresentation } from '../../player/theme/usePresentation'
import SceneBackground, { QuestionPanel } from '../common/SceneBackground'
import { useTheme } from '../../player/theme/useTheme'
import { QUESTION_FONT_SIZE, QUESTION_LEADING, QUESTION_TEXT_WIDTH, computeQuizLayout } from './quizLayout'

/**
 * Prop phụ thuộc `mode` (union) để sai là lỗi lúc build thay vì lỗi lúc chạy:
 * - preview: GV xem trước; component tự so đáp án cục bộ, `onAnswered` chỉ để thông báo (không cần kết quả).
 * - play: cha lo gọi API chấm và PHẢI trả đúng/sai thật (boolean hoặc Promise<boolean>); thiếu thì ô bị
 *   khoá mà không có feedback. Component KHÔNG tự so `question.correctOptionId` ở mode này.
 * - review: xem lại câu đã làm, khoá sẵn. `selectedOptionId` bỏ trống khi câu hết giờ/bỏ qua.
 */
/** `correctAnswer` của QUIZ trong response chấm. */
export interface QuizCorrectAnswer {
  selectedOptionId: string
}

type QuizVerdict = boolean | AnswerResult<QuizCorrectAnswer>

type QuizRendererProps = { audioLanguage?: string; playerReplay?: () => void } & (
  | { mode: 'preview'; question: QuizQuestion; onAnswered?: (optionId: string) => void }
  // question là dạng học sinh (không có correctOptionId). Cha có thể trả kèm correctAnswer để hiện đáp án đúng cho trẻ học khi trả lời sai.
  | { mode: 'play'; question: StudentQuizQuestion; onAnswered: (optionId: string) => QuizVerdict | Promise<QuizVerdict> }
  | { mode: 'review'; question: QuizQuestion; selectedOptionId?: string }
)

function initialLocalState(mode: QuizRendererProps['mode'], selectedOptionId: string | undefined) {
  return {
    chosenId: mode === 'review' ? (selectedOptionId ?? null) : null,
    locked: mode === 'review',
    revealCorrect: mode === 'review',
  }
}

export default function QuizRenderer(props: QuizRendererProps) {
  const { question, mode } = props
  const compact = useCompactLandscape()
  const scene = useContext(SceneContext)
  const selectedOptionId = props.mode === 'review' ? props.selectedOptionId : undefined
  const [chosenId, setChosenId] = useState<string | null>(
    () => initialLocalState(mode, selectedOptionId).chosenId,
  )
  const [locked, setLocked] = useState(() => initialLocalState(mode, selectedOptionId).locked)
  // Đáp án đúng do Backend trả sau khi chấm (mode play); mode preview/review lấy từ question.
  const [revealedCorrectId, setRevealedCorrectId] = useState<string | null>(null)
  const [revealCorrect, setRevealCorrect] = useState(
    () => initialLocalState(mode, selectedOptionId).revealCorrect,
  )
  const { showFeedback } = useFeedback()
  const { image: illustration, reserveSpace: hasIllustration } = useIllustration(question.imageUrl)
  const schoolbag = question.imageUrl === schoolbagQuizScene
  const options = schoolbag
    ? question.options.map((option) => ({ ...option, imageUrl: schoolbagChoiceImage(option.text) }))
    : question.options
  const localReplay = useQuestionAudio(props.playerReplay ? undefined : question.audioUrl, {
    ttsText: !props.playerReplay && (compact || scene || schoolbag) ? question.audioText : undefined,
    ttsLanguage: props.audioLanguage,
  })
  const playAudio = props.playerReplay ?? localReplay
  const theme = useTheme()
  const time = useAnimationTime(mode !== 'review' && !compact && !scene)
  // Lúc bắt đầu phản hồi đúng/sai (theo đồng hồ hoạt ảnh) để vật nảy lên hoặc lắc nhẹ đúng một lần.
  const [reactedAt, setReactedAt] = useState<number | null>(null)
  const [verdict, setVerdict] = useState<boolean | null>(null)
  const timeRef = useRef(time)
  useEffect(() => {
    timeRef.current = time
  }, [time])

  // Đo chiều cao thật của câu hỏi (Konva wrap theo từ nên số dòng khó ước lượng). Đo bằng useMemo,
  // không dùng setState trong effect; đo không được thì layout tự quay về phép ước lượng.
  const font = useCanvasFont()
  const measuredQuestionHeight = useMemo(
    () =>
      measureWrappedTextHeight({
        text: question.questionText,
        fontSize: QUESTION_FONT_SIZE,
        width: QUESTION_TEXT_WIDTH,
        fontFamily: font,
        fontStyle: 'bold',
        lineHeight: QUESTION_LEADING,
      }),
    [question.questionText, font],
  )

  // Vật và bố cục theo cách trình bày của game; chưa có nơi cung cấp (vd. xem trước cũ) thì theo thế giới và lưới cũ.
  const presentation = usePresentation()
  const paintedWood = theme.id === 'farm' && !presentation?.customCarrier
  const optionKind = presentation?.carrier ?? objectKindForTheme(theme.id)
  const autoPictures = useMemo(() => autoPicturesAllowed(question.options), [question.options])
  const optionLayout = presentation?.layout ?? 'row'
  const layout = computeQuizLayout({
    hasIllustration,
    hasAudio: Boolean(question.audioUrl && !props.playerReplay),
    optionCount: question.options.length,
    questionLength: question.questionText.length,
    measuredQuestionHeight,
    optionLayout,
  })

  // Component có thể được cha tái sử dụng cho câu khác hoặc đổi mode mà không unmount (ví dụ GV bấm
  // đổi tab Edit/Preview trong WorkspaceEditor) — phải tự đồng bộ lại trạng thái theo props mới.
  // Cập nhật ngay trong lúc render (theo đúng pattern React khuyến nghị để "reset state khi prop
  // đổi") thay vì trong useEffect, để tránh 1 lượt render thừa sau khi mount/đổi prop.
  const resetKey = `${mode}-${question.id}-${selectedOptionId ?? ''}`
  const [lastResetKey, setLastResetKey] = useState(resetKey)
  if (resetKey !== lastResetKey) {
    setLastResetKey(resetKey)
    const next = initialLocalState(mode, selectedOptionId)
    setChosenId(next.chosenId)
    setLocked(next.locked)
    setRevealCorrect(next.revealCorrect)
    setRevealedCorrectId(null)
    setReactedAt(null)
    setVerdict(null)
  }

  // Đếm số lần "thế hệ" (tăng mỗi lần đổi câu/mode) để huỷ kết quả `onAnswered` cũ nếu nó resolve
  // sau khi đã chuyển sang câu khác — tránh áp nhầm feedback của câu trước vào câu đang hiển thị.
  // Đặt trong effect (chạy sau khi render commit), không mutate ref ngay trong lúc render.
  const generationRef = useRef(0)
  useEffect(() => {
    generationRef.current += 1
  }, [resetKey])

  const handleSelect = async (optionId: string) => {
    if (locked || props.mode === 'review') return
    const myGeneration = generationRef.current
    setChosenId(optionId)
    setLocked(true)

    if (props.mode === 'preview') {
      const isCorrect = optionId === props.question.correctOptionId
      setVerdict(isCorrect)
      setRevealCorrect(true)
      setReactedAt(timeRef.current)
      showFeedback(isCorrect)
      // Kiểu `void` không chặn được cha truyền hàm async; bọc lại để Promise bị reject không thành
      // unhandled rejection.
      Promise.resolve(props.onAnswered?.(optionId)).catch((error) => {
        console.error('QuizRenderer: onAnswered (preview) bị lỗi', error)
      })
      return
    }

    // mode === 'play': Backend chấm đúng/sai thật qua component cha; không tự so đáp án ở đây
    // để tránh dựa vào correctOptionId có thể đã lộ trong payload gửi xuống.
    try {
      const result = await props.onAnswered(optionId)
      if (generationRef.current !== myGeneration) return // đã đổi câu/mode, bỏ qua kết quả cũ
      // Kiểu đã bắt buộc boolean; vẫn kiểm tra lúc chạy phòng cha viết bằng JS hoặc ép kiểu sai.
      const verdict = typeof result === 'boolean' ? { isCorrect: result } : result
      if (typeof verdict?.isCorrect === 'boolean') {
        setRevealedCorrectId(verdict.correctAnswer?.selectedOptionId ?? null)
        setRevealCorrect(true)
        setVerdict(verdict.isCorrect)
        setReactedAt(timeRef.current)
        showFeedback(verdict.isCorrect)
      }
    } catch (error) {
      if (generationRef.current !== myGeneration) return
      console.error('QuizRenderer: onAnswered bị lỗi, mở khoá lại để thử lại', error)
      setChosenId(null)
      setLocked(false)
    }
  }

  // Phím riêng của QUIZ ở mode play: 1…n chạm lựa chọn thứ n, đúng đường nộp như chạm (handleSelect không nộp khi đã khoá).
  const keyTarget = useRef({ select: handleSelect, optionIds: question.options.map((option) => option.id) })
  useEffect(() => {
    keyTarget.current = { select: handleSelect, optionIds: question.options.map((option) => option.id) }
  })
  const isPlay = mode === 'play'
  useEffect(() => {
    if (!isPlay) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || !/^[1-9]$/.test(event.key) || !isPlainShortcut(event) || isInsideDialog(event)) return

      const optionId = keyTarget.current.optionIds[Number(event.key) - 1]

      if (optionId !== undefined) void keyTarget.current.select(optionId)
    }

    window.addEventListener('keydown', onKeyDown)

    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isPlay])

  // Ở mode play CHỈ tin đáp án đúng do máy chủ trả sau khi chấm, kể cả khi cha lỡ truyền cả correctOptionId vào question.
  const correctId = props.mode === 'play' ? revealedCorrectId : props.question.correctOptionId

  if (compact || scene || (schoolbag && mode !== 'review')) {
    const illustrationUrl = schoolbag ? question.imageUrl : hasIllustration ? illustration?.src : undefined

    return <CompactQuiz
      prompt={question.questionText}
      illustration={illustrationUrl}
      illustrationCount={illustrationCount(question.visualPrompt, question.imageUrl)}
      options={options}
      chosenId={chosenId}
      correctId={correctId}
      reveal={revealCorrect}
      verdict={verdict}
      locked={locked}
      autoPictures={autoPictures}
      onListen={props.playerReplay ? (compact ? playAudio : undefined) : question.audioUrl || question.audioText ? playAudio : undefined}
      onSelect={(optionId) => void handleSelect(optionId)}
    />
  }

  return (
    <ResponsiveStage width={STAGE_WIDTH} height={layout.stageHeight} fitHeight={Boolean(props.playerReplay)}>
      <Layer>
        <SceneBackground height={layout.stageHeight} />
        {layout.illustrationY !== null && (
          <QuestionIllustration image={illustration} y={layout.illustrationY} count={illustrationCount(question.visualPrompt, question.imageUrl)} />
        )}

        <QuestionPanel y={layout.questionY} height={layout.questionHeight} />
        <Text
          text={question.questionText}
          fontSize={QUESTION_FONT_SIZE}
          fontStyle="bold"
          lineHeight={QUESTION_LEADING}
          fontFamily={font}
          x={(STAGE_WIDTH - QUESTION_TEXT_WIDTH) / 2}
          y={layout.questionY}
          width={QUESTION_TEXT_WIDTH}
          height={layout.questionHeight}
          align="center"
          verticalAlign="middle"
          listening={false}
        />

        {layout.audioButtonY !== null && (
          <QuestionAudioButton y={layout.audioButtonY} onPress={playAudio} />
        )}

        {options.map((option, index) => (
          <OptionButton
            key={option.id}
            option={option}
            index={index}
            originY={layout.optionsOriginY}
            isSelected={chosenId === option.id}
            isCorrect={revealCorrect && (option.id === correctId || (paintedWood && verdict === true && chosenId === option.id))}
            locked={locked}
            onClick={() => handleSelect(option.id)}
            kind={optionKind}
            paintedWood={paintedWood}
            isWrong={paintedWood ? revealCorrect && chosenId === option.id && (verdict === false || (mode === 'review' && option.id !== correctId)) : undefined}
            layout={optionLayout}
            count={question.options.length}
            time={time}
            reactedAt={reactedAt}
            autoPictures={autoPictures}
          />
        ))}
      </Layer>
    </ResponsiveStage>
  )
}
