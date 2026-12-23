import { useCallback, useEffect, useRef, useState } from 'react'
import { speechLangFor } from '../../utils/speechLang'
import type { ReactNode } from 'react'
import PlayButton from '../components/PlayButton'
import { viText } from '../../constants/viText'
import type { AnswerPayload, AnswerResult, StudentGame } from '../../types/game-student.types'
import type { GameType, Subject } from '../../types/game-dsl.types'
import type { PlayerApi } from '../api'
import { feedbackRules } from '../policies/feedback'
import { interactionRules } from '../policies/interaction'
import { useUiProfile } from '../profile/useUiProfile'
import { SceneContext, sceneFor } from '../../games/common/sceneContext'
import { useTheme } from '../theme/useTheme'
import type { AnyPlayableRenderer } from '../renderers'
import PlayerShell from '../shells/PlayerShell'
import Mascot from '../theme/Mascot'
import { mascotStateFor } from '../theme/mascotState'
import { useAutoReadPrompt } from '../audio/useAutoReadPrompt'
import { optionsSpeechText, speakText, stopSpeech, textOptionsOf } from '../audio/optionSpeech'
import { useQuizSpeech } from '../audio/useQuizSpeech'
import { useQuestionAudio } from '../../games/common/useQuestionAudio'
import { useCompactLandscape } from '../../games/common/useCompactLandscape'
import { TrackAnswerAudioContext } from '../../games/common/useAnswerAudio'
import PauseOverlay from './PauseOverlay'
import { useCountdown } from './useCountdown'
import { usePlayerHotkeys } from './usePlayerHotkeys'
import { submitWithRetry } from './submitWithRetry'
import { useHint } from './useHint'
import StreakCelebration from '../theme/StreakCelebration'
import { soundBus } from '../../games/common/sound'

interface QuestionStageProps {
  onHaltedChange?: (halted: boolean) => void
  gameType?: GameType
  subject?: Subject
  api: PlayerApi
  sessionId: string
  title: string
  /** false: game tắt đếm ngược, không hiện đồng hồ và không tính hết giờ. */
  timerEnabled?: boolean
  question: StudentGame['questions'][number]
  Renderer: AnyPlayableRenderer
  /** Vị trí câu (tính từ 1) và tổng số câu. */
  progress: { current: number; total: number }
  score: number
  /** Số câu đúng liên tiếp tính cả câu này. */
  streak: number
  /** Kết quả chấm của câu này; null = chưa trả lời. */
  result: AnswerResult | null
  isLast: boolean
  onAnswered: (result: AnswerResult, answer: AnswerPayload) => void
  onNext: () => void
  /** Tự đọc đề bài khi vào câu. */
  autoRead: boolean
  autoAdvance?: boolean
  /** Một màn khác đang che câu (nhắc xoay máy): câu vẫn giữ nguyên, đồng hồ dừng, không nhận chạm/phím. */
  covered?: boolean
  /** Phòng thi đấu: linh vật không nói. */
  silentMascot?: boolean
  /** Nút phụ ở thanh đầu khung chơi (nhạc nền); trạng thái do PlayController giữ để không mất khi sang câu mới. */
  extraControls?: ReactNode
}

/**
 * Một câu hỏi trong khung: lo đồng hồ, đo thời gian, nộp lên máy chủ, thanh phản hồi theo kết quả chấm và nút sang câu sau. Renderer chỉ vẽ và gọi `onSubmit`.
 * Dùng với `key` theo id câu hỏi để mỗi câu có đồng hồ và trạng thái mới.
 */
export default function QuestionStage({ gameType, subject, api, sessionId, title, timerEnabled = true, question, Renderer, progress, score, streak, result, isLast, onAnswered, onNext, autoRead, autoAdvance = false, covered = false, silentMascot = false, extraControls, onHaltedChange }: QuestionStageProps) {
  const profile = useUiProfile()
  const compact = useCompactLandscape()
  const isAudioVisual = gameType === 'AUDIO_VISUAL_MATCH'
  const theme = useTheme()
  const scene = sceneFor(gameType, theme.id)
  // Khung gọn (điện thoại xoay ngang, lớp da mới): nút phụ lên thanh đầu, không chiếm chỗ của câu hỏi.
  const toolsInHeader = compact || scene !== undefined
  const isQuiz = gameType === 'QUIZ'
  const quizPrompt = isQuiz && 'questionText' in question ? question.questionText?.trim() || question.audioText : undefined
  useAutoReadPrompt(question.audioUrl, autoRead && !isAudioVisual && !isQuiz)
  // Chỉ câu có lựa chọn bằng chữ (QUIZ) mới có nút đọc đáp án.
  const optionTexts = gameType === 'QUIZ' ? textOptionsOf(question) : []
  const speechLang = subject === 'ENGLISH' ? 'en-US' : 'vi-VN'
  useEffect(() => stopSpeech, [])
  const timerStorageKey = `player:question-start:${sessionId}:${question.id}`
  const [questionClock] = useState(() => restoreQuestionClock(timerStorageKey, question))
  const { startedAt, elapsedAtMountMs } = questionClock
  const [submitFailed, setSubmitFailed] = useState(false)
  // Mất mạng, đang tự nối lại: renderer vẫn khóa (lời nộp chưa xong) và đồng hồ dừng.
  const [retrying, setRetrying] = useState(false)
  // Tạm dừng: đồng hồ và gợi ý dừng, lớp phủ che nên renderer không nhận chạm.
  const [paused, setPaused] = useState(false)
  // Màn khác che câu (ví dụ nhắc xoay máy): giữ câu (không mất cặp đã nối, lần nộp đang chờ) nhưng dừng như tạm dừng.
  const halted = paused || covered
  const clockHalted = halted || retrying
  const feedbackPlaying = useRef<() => boolean>(null)
  const advanced = useRef(false)
  const trackAnswerAudio = useCallback((isPlaying: () => boolean) => { feedbackPlaying.current = isPlaying }, [])
  const advance = useCallback(() => {
    if (!result || result.retryable || clockHalted || advanced.current) return false
    advanced.current = true
    onNext()
    return true
  }, [result, clockHalted, onNext])

  const explanationText = result?.explanation?.trim() || null

  useEffect(() => {
    // Có lời giải thích sư phạm (FLD-13): học sinh tự đọc rồi bấm; khung Bé (chưa đọc được) chỉ chờ lâu hơn rồi vẫn chuyển.
    if (!autoAdvance || !result || result.retryable || clockHalted || (explanationText && profile.band !== 'be')) return

    const delay = explanationText ? 5_000 : 1_500
    const deadline = Date.now() + delay + 2_500
    let timer = window.setTimeout(advanceAfterFeedback, delay)

    function advanceAfterFeedback() {
      const timeLeft = deadline - Date.now()
      if (timeLeft > 0 && feedbackPlaying.current?.()) {
        timer = window.setTimeout(advanceAfterFeedback, Math.min(100, timeLeft))
        return
      }
      advance()
    }

    return () => window.clearTimeout(timer)
  }, [autoAdvance, result, clockHalted, advance, explanationText, profile.band])
  // Thời gian đã dừng không tính vào thời gian làm bài gửi lên máy chủ (điểm theo tốc độ).
  const haltedTotal = useRef(0)
  const haltedSince = useRef<number | null>(null)
  const questionCompleted = useRef(result !== null)

  useEffect(() => {
    if (clockHalted) {
      haltedSince.current = Date.now()

      return
    }

    if (haltedSince.current !== null) haltedTotal.current += Date.now() - haltedSince.current
    haltedSince.current = null
  }, [clockHalted])
  useEffect(() => {
    const persistElapsed = () => {
      if (questionCompleted.current) {
        try { window.sessionStorage.removeItem(timerStorageKey) } catch { /* storage may be unavailable */ }
        return
      }
      const now = Date.now()
      const currentPause = haltedSince.current === null ? 0 : now - haltedSince.current
      const elapsedMs = Math.max(0, now - startedAt - haltedTotal.current - currentPause)
      writeQuestionClock(timerStorageKey, elapsedMs, clockHalted, now)
    }

    persistElapsed()
    if (clockHalted) return

    const interval = window.setInterval(persistElapsed, 1000)
    return () => window.clearInterval(interval)
  }, [clockHalted, startedAt, timerStorageKey])
  const interaction = interactionRules(profile, timerEnabled)
  const restoredElapsedMs = elapsedAtMountMs
  const totalSeconds = interaction.countdownSeconds(question.timeLimitSeconds)
  const remaining = useCountdown(totalSeconds === null ? null : Math.max(0, totalSeconds - Math.ceil(restoredElapsedMs / 1000)), result === null && !retrying && !halted)
  const [activity, setActivity] = useState(0)
  const showHint = useHint(interaction.hintDelayMs, result === null && !submitFailed && !halted, activity)
  const rules = feedbackRules(profile.feedback)
  const [speechUnavailable, setSpeechUnavailable] = useState(false)
  const quizFallback = useCallback((text: string) => {
    setSpeechUnavailable(!speakText(text, speechLang))
  }, [speechLang])
  const promptAudio = useQuestionAudio(question.audioUrl, {
    autoPlayOnMount: autoRead && (isAudioVisual || (isQuiz && Boolean(question.audioUrl))),
    html5: isAudioVisual,
    ttsText: isAudioVisual ? question.audioText : quizPrompt,
    ttsLanguage: speechLang,
    speechFallback: isQuiz ? quizFallback : undefined,
  })
  const stopPrompt = promptAudio.stop
  const { play: playQuiz, stop: stopQuiz } = useQuizSpeech(api, sessionId, question.id)

  useEffect(() => {
    onHaltedChange?.(halted)
    if (isQuiz && halted) {
      stopQuiz()
      stopPrompt()
      stopSpeech()
    }
    return () => onHaltedChange?.(false)
  }, [halted, onHaltedChange, isQuiz, stopQuiz, stopPrompt])

  const replayPrompt = () => {
    setSpeechUnavailable(false)
    stopQuiz()
    stopSpeech()
    if (isQuiz && !question.audioUrl) void playQuiz('prompt', promptAudio)
    else promptAudio()
  }

  usePlayerHotkeys({
    onEnter: advance,
    onReplay: () => {
      if (!halted) replayPrompt()
    },
    onTogglePause: () => {
      if (!covered) setPaused((current) => !current)
    },
  })

  // Lần nộp đang chưa về. Hết giờ đúng lúc đó thì không tự nộp "hết giờ" chen vào; trẻ chạm đáp án khi "hết giờ" đang chờ nối lại
  // thì dùng chung lần nộp đó (không chạy hai vòng nối lại song song làm cờ `retrying` bật/tắt lẫn nhau).
  const inFlight = useRef<Promise<AnswerResult> | null>(null)
  const remainingRef = useRef(remaining)
  const clockHaltedRef = useRef(clockHalted)
  remainingRef.current = remaining
  clockHaltedRef.current = clockHalted
  if (result !== null) questionCompleted.current = true

  // Rời câu (đổi câu, rời trang) thì dừng chờ nối lại.
  const abort = useRef<AbortController>(null)
  useEffect(() => {
    const controller = new AbortController()

    abort.current = controller

    return () => controller.abort()
  }, [])

  const submit = (answer: AnswerPayload): Promise<AnswerResult> => {
    // Nộp lại sau khi đã có kết quả (ví dụ chạm sau khi hết giờ) trả kết quả cũ, như máy chủ.
    if (result) return Promise.resolve(result)
    if (inFlight.current) return inFlight.current
    if (halted) return Promise.reject(new Error('Question is paused'))

    const pending = send(answer).finally(() => {
      inFlight.current = null
      if (remainingRef.current === 0 && !clockHaltedRef.current && !questionCompleted.current && !('outcome' in answer && answer.outcome === 'TIMEOUT')) {
        void submit({ outcome: 'TIMEOUT' }).catch(() => undefined)
      }
    })

    inFlight.current = pending

    return pending
  }

  const send = async (answer: AnswerPayload): Promise<AnswerResult> => {
    setSubmitFailed(false)

    try {
      const now = Date.now()
      const halt = haltedTotal.current + (haltedSince.current === null ? 0 : now - haltedSince.current)
      const spent = interaction.timeSpentMs(now - startedAt - halt, question.timeLimitSeconds)
      const next = await submitWithRetry(() => api.submitInteraction(sessionId, question.id, answer, spent), { signal: abort.current?.signal, onRetrying: setRetrying })

      if (!next.retryable) {
        questionCompleted.current = true
        try { window.sessionStorage.removeItem(timerStorageKey) } catch { /* storage may be unavailable */ }
        const completedImageMapping = next.status === 'CORRECT' && Array.isArray(next.correctAnswer?.placements)
          ? { placements: next.correctAnswer.placements as { blankId: string; optionId: string }[] }
          : answer
        onAnswered(next, completedImageMapping)
      }

      return next
    } catch (error) {
      if (abort.current?.signal.aborted) throw error

      setSubmitFailed(true)
      throw error // renderer tự mở khóa để trẻ thử lại
    }
  }

  // Hết giờ thì nộp "hết giờ" để máy chủ ghi nhận và trả đáp án đúng.
  useEffect(() => {
    if (remaining === 0 && result === null && inFlight.current === null && !clockHalted) void submit({ outcome: 'TIMEOUT' }).catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- khi hết giờ hoặc tiếp tục đồng hồ ở mức 0
  }, [remaining, clockHalted])

  useEffect(() => {
    if (result?.isCorrect) {
      try {
        soundBus.playCorrect()
      } catch {
        // Suppressed safely
      }
    }
  }, [result])

  const feedback = result ? (
    <div className="flex flex-col items-center gap-3">
      <p>{rules.message(result, streak)}</p>
      {explanationText ? (
        <div
          role="note"
          className="w-full max-w-xl rounded-2xl border border-play-outline bg-play-surface px-4 py-3 text-left text-base font-medium text-play-ink"
        >
          <span className="font-bold text-play-primary">{viText.player.explanationLabel}: </span>
          <span>{explanationText}</span>
        </div>
      ) : null}
      <PlayButton onClick={advance}>
        {isLast ? viText.player.seeResult : viText.player.nextQuestion}
        {/* aria-hidden để tên nút vẫn là "Câu tiếp theo"; chỉ thiết bị có chuột mới hiện. */}
        <span aria-hidden="true" className="ml-2 hidden [@media(hover:hover)_and_(pointer:fine)]:inline">{viText.player.hotkeys.nextSuffix}</span>
      </PlayButton>
    </div>
  ) : retrying ? (
    <p>{rules.retrying}</p>
  ) : submitFailed ? (
    <div className="flex flex-col items-center gap-3">
      <p>{viText.player.submitFailed}</p>
      {remaining === 0 ? (
        <PlayButton onClick={() => void submit({ outcome: 'TIMEOUT' }).catch(() => undefined)}>
          {viText.player.retry}
        </PlayButton>
      ) : null}
    </div>
  ) : showHint ? (
    <p>{viText.player.hint}</p>
  ) : null
  const questionControls = (
    <>
      {isQuiz && !compact ? (
        <button type="button" className="quiz-listen" onClick={replayPrompt}>
          <span aria-hidden="true">🔊</span> {viText.player.questionAudioReplay}
        </button>
      ) : null}
      {optionTexts.length > 0 ? (
        <button type="button" className="quiz-listen" onClick={() => {
          stopPrompt()
          stopSpeech()
          setSpeechUnavailable(false)
          void playQuiz('options', () => quizFallback(optionsSpeechText(optionTexts, speechLangFor(optionTexts.join(' '), speechLang) === 'en-US')))
        }}>
          <span aria-hidden="true">🎧</span> {viText.player.optionsReplay}
        </button>
      ) : null}
      {gameType === 'MEMORY_CARD' && question.audioUrl ? (
        <PlayButton onClick={replayPrompt}>{viText.player.questionAudioReplay}</PlayButton>
      ) : null}
    </>
  )

  return (
    <>
      <StreakCelebration active={Boolean(result?.isCorrect)} streak={result?.isCorrect && !result.retryable ? streak : 0} />
      {/* inert khi bị che: Tab không ra nền, renderer không nhận chạm hay phím. */}
      <div inert={halted} data-student-quiz={isQuiz && !toolsInHeader ? '' : undefined}>
      <PlayerShell title={title} progress={progress} answered={Boolean(result && !result.retryable)} cheer={Boolean(result?.isCorrect)} encourage={Boolean(result && !result.retryable && !result.isCorrect)} quiet={halted} voice={!silentMascot} score={rules.showScore ? score : undefined} remainingSeconds={remaining} feedback={feedback}
        scene={scene}
        showHotkeyHint onPause={() => setPaused(true)}
        extraControls={toolsInHeader ? <div className="landscape-tools flex items-center">{extraControls}{questionControls}</div> : extraControls}
        mascot={profile.tokens.decoration ? (
          // Chạm thì nhân vật nhún theo (key đổi để chạy lại); đứng yên lâu thì vẫy gọi.
          <span key={activity} className={showHint ? 'mascot-wave' : activity > 0 && !result ? 'mascot-hop' : undefined}>
            <Mascot state={!result && showHint ? 'greet' : mascotStateFor(result)} />
          </span>
        ) : undefined}>
        {/* QuestionStage dựng lại theo từng câu (key ở cha) nên hiệu ứng question-in chạy mỗi lần sang câu mới. */}
        <div className="question-in flex w-full flex-1 flex-col justify-center" onPointerDownCapture={() => setActivity((count) => count + 1)}>
          <div className={toolsInHeader ? 'hidden' : 'question-controls empty:hidden flex justify-center gap-2 mb-3'}>
            {!toolsInHeader && questionControls}
          </div>
          {speechUnavailable && <p role="status" className="text-center">{viText.player.speechUnavailable}</p>}
          <SceneContext.Provider value={scene}>
          <TrackAnswerAudioContext.Provider value={autoAdvance ? trackAnswerAudio : undefined}>
            <Renderer question={question} profile={profile} subject={subject} onSubmit={submit} playAudio={isAudioVisual || isQuiz ? replayPrompt : undefined}
              answerDisabled={
                halted || (isAudioVisual && (remaining === 0 || result?.status === 'TIMEOUT' || result?.status === 'SKIPPED')) ||
                (gameType === 'MEMORY_CARD' && (remaining === 0 || result !== null))
              } />
          </TrackAnswerAudioContext.Provider>
          </SceneContext.Provider>
        </div>
      </PlayerShell>
      </div>
      {paused ? <PauseOverlay onResume={() => setPaused(false)} /> : null}
    </>
  )
}

function restoreQuestionClock(timerStorageKey: string, question: StudentGame['questions'][number]) {
  const now = Date.now()
  const serverElapsedMs = Math.max(0, 'elapsedTimeMs' in question && typeof question.elapsedTimeMs === 'number' ? question.elapsedTimeMs : 0)

  try {
    const raw = window.sessionStorage.getItem(timerStorageKey)
    const stored = raw ? JSON.parse(raw) as { elapsedMs?: number; updatedAt?: number; paused?: boolean } : null
    const storedElapsedMs = Number.isFinite(stored?.elapsedMs) ? Math.max(0, stored!.elapsedMs!) : 0
    const activeGapMs = stored && stored.paused !== true && Number.isFinite(stored.updatedAt)
      ? Math.max(0, now - stored.updatedAt!)
      : 0
    const elapsedAtMountMs = Math.max(serverElapsedMs, storedElapsedMs + activeGapMs)
    const startedAt = now - elapsedAtMountMs
    writeQuestionClock(timerStorageKey, elapsedAtMountMs, false, now)

    return { startedAt, elapsedAtMountMs }
  } catch {
    return { startedAt: now - serverElapsedMs, elapsedAtMountMs: serverElapsedMs }
  }
}

function writeQuestionClock(timerStorageKey: string, elapsedMs: number, paused: boolean, updatedAt: number) {
  try {
    window.sessionStorage.setItem(timerStorageKey, JSON.stringify({ elapsedMs, paused, updatedAt }))
  } catch { /* storage may be unavailable */ }
}
