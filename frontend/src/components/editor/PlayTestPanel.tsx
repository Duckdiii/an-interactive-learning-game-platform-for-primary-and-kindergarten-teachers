import { useEffect, useMemo, useReducer, useRef } from 'react'
import { viText } from '../../constants/viText'
import type { GameDsl } from '../../types/game-dsl.types'
import { resolveUiProfile } from '../../player/profile/resolveUiProfile'
import { UiProfileProvider } from '../../player/profile/UiProfileContext'
import { summarizeQuestions } from '../../utils/questionSummary'
import { resolveTheme } from '../../player/theme/resolveTheme'
import { ThemeProvider } from '../../player/theme/ThemeContext'
import { PresentationProvider } from '../../player/theme/PresentationContext'
import { resolvePresentation } from '../../utils/presentation'
import Button from '../Button'
import Icon from '../ui/Icon'
import { PLAY_TEST_RENDERERS } from './play/playTestRegistry'
import { SceneContext, sceneFor } from '../../games/common/sceneContext'
import DeviceFrame from './DeviceFrame'
import PlayerShell from '../../player/shells/PlayerShell'
import JourneyTrack from '../../player/theme/JourneyTrack'
import LivelyMascot from '../../player/theme/LivelyMascot'
import StreakCelebration from '../../player/theme/StreakCelebration'
import { playerRootVars } from '../../player/theme/playerRootVars'
import type { CSSProperties } from 'react'
import MusicToggle from '../../player/audio/MusicToggle'
import { useBackgroundMusic } from '../../player/audio/useBackgroundMusic'
import PlayTestSummary from './PlayTestSummary'
import { createPlayTestState, playTestReducer } from './playTestReducer'
import UnsupportedPlayTest from './UnsupportedPlayTest'
import { usePlayTestNarrationAudio } from './usePlayTestNarrationAudio'
import { CloudFeedbackContext } from '../../games/common/useAnswerAudio'
import type { PlayTestQuestionNarration } from './usePlayTestNarrationAudio'

interface PlayTestPanelProps {
  // Bản đang soạn (kể cả phần chưa lưu): chơi thử đúng thứ giáo viên thấy trên màn hình.
  game: GameDsl
  /** Dùng game id để giữ cách trình bày ổn định nếu game chưa lưu lựa chọn. */
  seed?: string
  gameId?: string
  questionNarrations?: Readonly<Record<string, PlayTestQuestionNarration>>
  savedQuestionIds?: ReadonlySet<string>
  onExit: () => void
  onAnswer?: () => void
}

// PlayTest uses real renderers in `preview` mode. It may fetch narration URLs only; it never creates or stores sessions, answers, scores, or results.
export default function PlayTestPanel({ game, seed, gameId, questionNarrations, savedQuestionIds, onExit, onAnswer }: PlayTestPanelProps) {
  const text = viText.editor.play
  const Player = PLAY_TEST_RENDERERS[game.gameType]
  const total = game.questions.length
  const [state, dispatch] = useReducer(playTestReducer, total, createPlayTestState)
  const summaries = useMemo(() => summarizeQuestions(game), [game])
  const feedbackRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const question = game.questions[state.index]
  const lastResult = state.results[state.index]
  // Số câu đúng liền nhau tính tới câu đang chơi, để cô thấy đúng hiệu ứng trẻ sẽ thấy.
  const streak = state.answered ? state.index - state.results.slice(0, state.index + 1).findLastIndex((value) => value !== true) : 0
  const questionNarration = question ? questionNarrations?.[question.id] : undefined
  const narrationAudio = usePlayTestNarrationAudio({
    enabled: Boolean(Player) && !state.finished,
    gameId,
    subject: game.metadata.subject,
    questionKey: question ? `${question.id}:${state.attempt}` : 'empty',
    question: question ? { id: question.id, audioText: question.audioText, audioUrl: question.audioUrl,
      saved: savedQuestionIds?.has(question.id) } : undefined,
    narration: questionNarration,
    answered: state.answered,
    isCorrect: state.answered ? lastResult : null,
  })
  const theme = resolveTheme({
    themeId: game.metadata.presentation?.world,
    subject: game.metadata.subject,
    gameType: game.gameType,
    topic: game.metadata.topic,
  })
  const presentation = resolvePresentation(game.metadata.presentation, theme.id, seed ?? game.metadata.title)
  // Cùng khung và cảnh với xem thử và màn học sinh, để giáo viên thấy đúng thứ bé sẽ thấy.
  const scene = sceneFor(game.gameType, theme.id)
  // Chơi thử có nhạc như màn học sinh; dừng khi xong bài hoặc game chưa chơi thử được.
  const music = useBackgroundMusic(Boolean(Player) && !state.finished, theme.id, game.metadata.presentation?.music)

  // Mở màn chơi thử, sang câu khác hoặc thử lại câu: đưa tiêu điểm về đầu màn (nút vừa bấm đã bị gỡ khỏi trang nên nếu không
  // người dùng bàn phím và trình đọc màn hình sẽ rơi về đầu trang). Không cuộn để câu hỏi giữ nguyên chỗ.
  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true })
  }, [state.index, state.attempt])

  // Trả lời xong thì đưa tiêu điểm tới thanh phản hồi để tới ngay nút "Câu tiếp theo"; chỉ cuộn đủ để thanh hiện ra, không
  // đẩy bàn cờ (đáp án đúng đang được đánh dấu) ra khỏi màn hình hơn mức cần.
  useEffect(() => {
    const bar = feedbackRef.current

    if (!state.answered || !bar) return

    bar.focus({ preventScroll: true })
    bar.scrollIntoView?.({ block: 'nearest' })
  }, [state.answered])

  if (!Player) return <UnsupportedPlayTest game={game} onExit={onExit} />

  if (state.finished) {
    return (
      <PlayTestSummary
        summaries={summaries}
        results={state.results}
        onPlayAgain={() => dispatch({ type: 'restart' })}
        onExit={onExit}
      />
    )
  }

  const isLast = state.index + 1 >= total
  const feedbackAudioStatus = narrationAudio.playbackError
    ?? (state.answered
      ? narrationAudio.feedbackError
        ?? (narrationAudio.feedbackLoading ? 'Đang tải giọng đọc phản hồi…' : undefined)
      : undefined)
  const playQuestionAudio = narrationAudio.questionAudioAvailable
    ? narrationAudio.replayQuestion
    : question?.audioUrl?.trim() ? undefined : () => undefined
  const needsGeneratedNarration = Boolean(question?.audioText?.trim())
    && !question?.audioUrl?.trim()
    && !narrationAudio.questionAudioAvailable

  return (
    <UiProfileProvider profile={resolveUiProfile({ gradeLevel: game.metadata.gradeLevel })}>
    <ThemeProvider theme={theme}>
    <PresentationProvider presentation={presentation}>
    <section ref={panelRef} tabIndex={-1} aria-label={text.panelLabel} className="space-y-4 focus:outline-none">
      <StreakCelebration active={state.answered && lastResult === true} streak={streak}
        vars={playerRootVars(resolveUiProfile({ gradeLevel: game.metadata.gradeLevel })).vars as CSSProperties} />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-ink/10 bg-white p-3 sm:p-4">
        <p className="text-lg font-extrabold" aria-live="polite">
          {text.questionProgress} {state.index + 1} {text.of} {total}
        </p>
        <div className="flex items-center gap-2">
          {music.available ? <MusicToggle on={music.on} onToggle={music.toggle} /> : null}
          <Button type="button" variant="secondary" onClick={onExit}>
            {text.exit}
          </Button>
        </div>
      </div>

          {/* Dựng lại renderer từ đầu khi sang câu khác hoặc thử lại câu này trong khung thế giới game */}
          {scene ? (
            <div key={`${state.index}-${state.attempt}`} data-testid="play-test-scene" className="mx-auto h-[min(80dvh,40rem)] w-full max-w-3xl overflow-hidden lg:h-[clamp(36rem,calc(100dvh-7rem),50rem)] lg:max-w-6xl rounded-3xl border-4 border-ink"
              style={playerRootVars(resolveUiProfile({ gradeLevel: game.metadata.gradeLevel })).vars as CSSProperties}>
              <DeviceFrame>
              <PlayerShell embedded scene={scene} title={game.metadata.title} progress={{ current: state.index + 1, total }} answered={state.answered} cheer={state.answered && lastResult === true} encourage={state.answered && lastResult === false} voice>
                <div className="flex w-full flex-1 flex-col justify-center">
                  <SceneContext.Provider value={scene}>
                    <CloudFeedbackContext.Provider value={narrationAudio.feedbackAvailable}>
                      <Player
                        question={question}
                        subject={game.metadata.subject}
                        onResult={(isCorrect) => {
                          dispatch({ type: 'answered', isCorrect })
                          onAnswer?.()
                        }}
                        playQuestionAudio={playQuestionAudio}
                        playPairFeedback={narrationAudio.feedbackAvailable ? narrationAudio.playPairFeedback : undefined}
                      />
                    </CloudFeedbackContext.Provider>
                  </SceneContext.Provider>
                </div>
              </PlayerShell>
              </DeviceFrame>
            </div>
          ) : (
          <div
            className="relative mx-auto w-full max-w-3xl overflow-hidden rounded-3xl border-4 border-amber-900/15 bg-cover bg-center p-3 sm:p-5 shadow-xl"
            style={{ backgroundImage: theme.bgUrl ? `url(${theme.bgUrl})` : undefined }}
          >
            <JourneyTrack done={state.index + (state.answered ? 1 : 0)} total={total} cheer={state.answered && lastResult === true} />
            {/* key ở khung: sang câu khác hoặc thử lại thì khung dựng lại nên hiệu ứng question-in chạy lại. */}
            <div key={`${state.index}-${state.attempt}`} className="question-in relative z-10 rounded-2xl bg-white/95 p-3 sm:p-4 shadow-sm backdrop-blur-xs">
              <CloudFeedbackContext.Provider value={narrationAudio.feedbackAvailable}>
                <Player
                question={question}
                subject={game.metadata.subject}
                onResult={(isCorrect) => {
                  dispatch({ type: 'answered', isCorrect })
                  onAnswer?.()
                }}
                  playQuestionAudio={playQuestionAudio}
                  playPairFeedback={narrationAudio.feedbackAvailable ? narrationAudio.playPairFeedback : undefined}
                />
              </CloudFeedbackContext.Provider>
            </div>

            <LivelyMascot key={`${state.index}-${state.attempt}`} answered={state.answered} cheer={state.answered && lastResult === true} encourage={state.answered && lastResult === false} voice
              className="absolute bottom-2 right-2 z-20 text-center" />
          </div>
          )}

      {narrationAudio.questionAudioAvailable ? (
        <div className="flex justify-center">
          <Button type="button" variant="secondary" onClick={narrationAudio.replayQuestion}>
            Nghe lại câu hỏi
          </Button>
        </div>
      ) : null}
      {needsGeneratedNarration ? (
        <p role="note" className="text-center text-sm text-ink-soft">
          {narrationAudio.questionStatus ?? 'Chưa có giọng đọc cho câu hỏi này. Hãy tạo giọng đọc trong phần chỉnh sửa để nghe câu hỏi.'}
        </p>
      ) : null}
      {feedbackAudioStatus ? (
        <p aria-live="polite" className="rounded-xl bg-paper px-4 py-2 text-sm text-ink-soft">
          {feedbackAudioStatus}
        </p>
      ) : null}

      {state.answered ? (
        <div
          ref={feedbackRef}
          tabIndex={-1}
          role="status"
          className={[
            'space-y-3 rounded-2xl border-2 p-4 focus:outline-none',
            lastResult ? 'border-brand/40 bg-brand-soft' : 'border-sun bg-sun-soft',
          ].join(' ')}
        >
          <p className="flex items-start gap-2 text-lg font-bold">
            <Icon name={lastResult ? 'check' : 'info'} className="mt-1 h-5 w-5 shrink-0" />
            <span>{lastResult ? text.correct : text.wrong}</span>
          </p>
          {question?.explanation?.trim() ? (
            <p className="rounded-xl border border-ink/10 bg-white/80 px-3 py-2 text-base text-ink">
              <span className="font-bold">{text.explanationLabel}: </span>
              <span>{question.explanation.trim()}</span>
            </p>
          ) : null}
          {lastResult !== null ? (
            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="secondary" disabled={!narrationAudio.feedbackAvailable}
                onClick={narrationAudio.replayFeedback}>
                Nghe lại phản hồi
              </Button>
              {narrationAudio.feedbackError || narrationAudio.playbackError ? (
                <Button type="button" variant="secondary" onClick={narrationAudio.retryFeedback}>
                  Thử tải lời đọc lại
                </Button>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button type="button" onClick={() => dispatch({ type: 'next' })}>
              {isLast ? text.showResult : text.nextQuestion}
            </Button>
            <Button type="button" variant="secondary" onClick={() => dispatch({ type: 'retryQuestion' })}>
              {text.retryQuestion}
            </Button>
          </div>
        </div>
      ) : null}
    </section>
    </PresentationProvider>
    </ThemeProvider>
    </UiProfileProvider>
  )
}
