import { useEffect, useReducer, useRef } from 'react'
import type { ComponentProps } from 'react'
import { viText } from '../../constants/viText'
import { toPreviewStudentQuestion } from '../../components/editor/preview/previewModel'
import { usePreviewGrader } from '../../components/editor/preview/usePreviewGrader'
import { usePlayTestNarrationAudio } from '../../components/editor/usePlayTestNarrationAudio'
import { CloudFeedbackContext } from '../../games/common/useAnswerAudio'
import { ExternalSceneryContext } from '../../games/common/externalSceneryContext'
import { useCompactLandscape } from '../../games/common/useCompactLandscape'
import { playOrchardCue } from '../../games/common/orchardCues'
import { useBackgroundMusic } from '../audio/useBackgroundMusic'
import MusicToggle from '../audio/MusicToggle'
import type { AnswerPayload, AnswerResult } from '../../types/game-student.types'
import type { GameResponse } from '../../types/game-response.types'
import { feedbackRules } from '../policies/feedback'
import PauseOverlay from '../play/PauseOverlay'
import { useUiProfile } from '../profile/useUiProfile'
import { getPlayableRenderer } from '../renderers'
import type { AnyPlayableRenderer } from '../renderers'
import PresentShell from '../shells/PresentShell'
import Mascot from '../theme/Mascot'
import { mascotStateFor } from '../theme/mascotState'
import { useTheme } from '../theme/useTheme'
import PlayScenery from '../theme/PlayScenery'
import { currentId, initialPresentState, isLastQuestion, presentReducer, recordOf } from './presentReducer'
import { usePresentKeys } from './usePresentKeys'
import type { PresentFullscreen } from './useFullscreen'
import FitToHeight from './FitToHeight'
import PresentResult from './PresentResult'
import { barButton, primaryButton, quietButton } from './presentStyles'

const text = viText.present.play

// Kết quả chấm chỉ để chọn câu nói và nhân vật: tivi không có điểm.
const verdict = (isCorrect: boolean): AnswerResult => ({ status: isCorrect ? 'CORRECT' : 'INCORRECT', isCorrect, pointsEarned: 0, totalScore: 0, correctAnswer: null })

// Renderer là hàng tra sẵn trong bảng đăng ký, không phải component tạo lúc render; bọc lại để lint không nhầm.
function PlayableQuestion({ Renderer, ...props }: { Renderer: AnyPlayableRenderer } & ComponentProps<AnyPlayableRenderer>) {
  return <Renderer {...props} />
}

interface PresentPlayProps {
  game: GameResponse
  /** Rời trang trình chiếu, từ nút ở màn kết quả. */
  onLeave: () => void
  fullscreen?: PresentFullscreen
}

// Tv-Play (SPEC A2): cô điều khiển bằng chuột/bàn phím, chạy và chấm tại chỗ, không lưu gì. Hết câu thì sang Tv-Result.
export default function PresentPlay({ game, onLeave, fullscreen }: PresentPlayProps) {
  const profile = useUiProfile()
  const theme = useTheme()
  const [state, dispatch] = useReducer(presentReducer, game.questions, (questions) => initialPresentState(questions.map((question) => question.id)))
  const music = useBackgroundMusic(state.phase === 'play' && !state.paused, theme.id, game.metadata.presentation?.music)
  const completionPlayed = useRef(false)
  const finishedAll = state.phase === 'result' && state.ids.length > 0 && state.ids.every((id) => recordOf(state, id).answered)
  useEffect(() => {
    if (state.phase === 'play') completionPlayed.current = false
    if (finishedAll && !completionPlayed.current) {
      completionPlayed.current = true
      playOrchardCue('finish')
    }
  }, [finishedAll, state.phase])
  const question = game.questions[state.index]
  const grade = usePreviewGrader(game.gameType, question, `${state.phase}:${state.attempt}`)
  const Renderer = getPlayableRenderer(game.gameType)
  const isAudioVisual = game.gameType === 'AUDIO_VISUAL_MATCH'
  const fullGame = fullscreen?.active === true
  const compactFullscreen = useCompactLandscape() && fullGame
  const record = recordOf(state, currentId(state))
  const revisitingAnswer = record.answered && !state.answeredHere
  const narrationAudio = usePlayTestNarrationAudio({
    enabled: Boolean(Renderer && question) && state.phase === 'play' && !state.paused,
    gameId: game.gameId,
    subject: game.metadata.subject,
    questionKey: question ? `${question.id}:${state.attempt}` : 'empty',
    question: question ? { id: question.id, audioText: question.audioText, audioUrl: question.audioUrl, saved: true } : undefined,
    answered: record.answered,
    isCorrect: record.answered ? record.lastCorrect : null,
  })
  const replay = narrationAudio.replayQuestion
  const result = record.answered ? verdict(record.lastCorrect) : null
  const last = isLastQuestion(state)
  const canAct = Renderer !== undefined && !state.paused
  const retryBlocked = !canAct || !record.answered
  // Phím chạy khi không tạm dừng. Space cố ý không làm gì ở pha chơi: tránh bấm nhầm khi đang chỉ bảng.
  const whenPlaying = (action: () => void) => () => {
    if (state.paused) return false
    action()
  }

  usePresentKeys({
    ArrowLeft: whenPlaying(() => dispatch({ type: 'prev' })),
    ArrowRight: whenPlaying(() => dispatch({ type: 'next' })),
    r: whenPlaying(replay),
    Escape: () => {
      if (state.phase !== 'play') return false
      if (!state.paused) return fullscreen?.exitWithEscape() ?? false
      dispatch({ type: 'resume' })
    },
  })

  if (state.phase === 'result') {
    return <PresentResult game={game} state={state} supported={Renderer !== undefined} onReplay={() => dispatch({ type: 'restart' })} onLeave={onLeave} fullscreen={fullscreen} />
  }

  const onSubmit = async (answer: AnswerPayload) => {
    const graded = grade(answer)

    if (!graded.retryable) dispatch({ type: 'answered', isCorrect: graded.isCorrect })

    return graded
  }

  const bubble = result
    ? feedbackRules('garden').message(result, 0)
    : state.hint === 1
      ? text.hintByType[game.gameType]
      : state.hint === 2
        ? text.hintReread
        : text.ask
  const replayButton = (
    <button
      type="button"
      onClick={replay}
      className={`${barButton} shrink-0 bg-play-surface text-play-ink ring-2 ring-play-outline`}
      style={fullGame ? {
        minWidth: 'calc(44px / var(--present-scale))',
        minHeight: 'max(3.5rem, calc(44px / var(--present-scale)))',
      } : undefined}
    >
      <span aria-hidden="true">🔊 </span>
      {text.replay}
    </button>
  )

  const controls = (
    <>
      <button type="button" onClick={() => dispatch({ type: 'prev' })} disabled={state.index === 0} className={quietButton}>
        <span aria-hidden="true">← </span>
        {text.prev}
      </button>
      {/* aria-disabled thay vì disabled: nút vẫn nhận tiêu điểm để trình đọc màn hình đọc được lý do. */}
      <button
        type="button"
        onClick={() => {
          if (!retryBlocked) dispatch({ type: 'retry' })
        }}
        aria-disabled={retryBlocked}
        aria-describedby={retryBlocked ? 'present-retry-reason' : undefined}
        title={retryBlocked ? text.retryReason : undefined}
        className={quietButton}
      >
        {text.retry}
      </button>
      <span id="present-retry-reason" hidden>
        {text.retryReason}
      </span>
      <button
        type="button"
        onClick={() => {
          dispatch({ type: 'hint' })
          if (state.hint >= 1) replay()
        }}
        disabled={!canAct || record.answered}
        className={quietButton}
      >
        {text.hint}
      </button>
      <button type="button" onClick={() => dispatch({ type: 'next' })} className={primaryButton}>
        {last ? text.seeResult : text.next}
        {last ? null : <span aria-hidden="true"> →</span>}
      </button>
      <button type="button" aria-label={text.pause} onClick={() => dispatch({ type: 'pause' })} className={quietButton}>
        <span aria-hidden="true">⏸</span>
      </button>
      {fullscreen ? (
        <button type="button" onClick={fullscreen.toggle} className={quietButton}>
          {viText.present.fullscreen}
        </button>
      ) : null}
      <button type="button" onClick={() => dispatch({ type: 'end' })} className={quietButton}>
        {viText.present.end}
      </button>
    </>
  )

  return (
    <PresentShell
      controls={controls}
      controlsDisabled={state.paused}
      hint={text.keysHint}
      fullscreen={fullscreen}
      fullscreenGame={fullGame}
      fullscreenActions={record.answered && !state.paused ? (
        <div className="shrink-0 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center sm:[@media(pointer:fine)]:hidden">
          <button type="button" onClick={() => dispatch({ type: 'next' })} className={`${primaryButton} w-full max-w-xs`}>
            {last ? text.seeResult : text.next}
          </button>
        </div>
      ) : null}
    >
      <div inert={state.paused} data-play-world={theme.id}
        className={`relative isolate flex min-h-0 flex-1 flex-col ${fullGame ? '' : 'gap-4 px-10 py-6'}`}>
        {theme.id === 'farm' ? <PlayScenery /> : null}
        {!fullGame ? <div className="flex items-center gap-6">
          <h1 className="font-display text-4xl font-extrabold leading-tight">{text.progress(state.index + 1, state.ids.length)}</h1>
          <p role="img" aria-label={text.progress(state.index + 1, state.ids.length)} className="flex flex-1 flex-wrap gap-1 text-3xl text-play-accent">
            {state.ids.map((id) => (
              <span key={id} aria-hidden="true">
                {recordOf(state, id).answered || recordOf(state, id).correct ? theme.progress.filled : theme.progress.empty}
              </span>
            ))}
          </p>
          {replayButton}
          {music.available ? <MusicToggle on={music.on} onToggle={music.toggle} /> : null}
        </div> : null}
        <div className="flex min-h-0 flex-1 gap-6">
          <section aria-label={fullGame ? text.progress(state.index + 1, state.ids.length) : undefined}
            className={`flex min-w-0 flex-1 flex-col overflow-hidden bg-play-surface ${game.gameType === 'QUIZ' ? 'orchard-present-board' : ''} ${fullGame ? 'p-2' : 'rounded-3xl p-4'}`}>
            {fullGame ? (
              <div className={`flex shrink-0 items-center gap-4 px-4 py-2 max-sm:portrait:pr-14 ${compactFullscreen ? 'landscape-present-hud' : ''}`}>
                {/* Nghe chọn hình dùng nút trong canvas khi câu còn hiển thị. */}
                {!isAudioVisual || revisitingAnswer ? replayButton : null}
                {music.available ? <MusicToggle on={music.on} onToggle={music.toggle} /> : null}
                <p role="status" className="text-2xl font-bold max-sm:portrait:text-sm">{result ? bubble : ''}</p>
              </div>
            ) : null}
            {/* Chỉ khóa vùng đáp án, để cô vẫn đọc lại được câu đã trả lời. */}
            <div inert={record.answered && !isAudioVisual} className="min-h-0 flex-1 overflow-hidden">
              {revisitingAnswer ? (
                // Quay lại câu đã trả lời: không dựng lại renderer trống (bé bấm được mà không chấm), chỉ báo và mời "Cho thử lại".
                <div className="grid h-full place-items-center text-center">
                  <p className="text-3xl font-extrabold">{text.answeredBefore}</p>
                </div>
              ) : Renderer && question ? (
                <FitToHeight key={`${question.id}-${state.attempt}`} centered={fullGame} nativeLayout={compactFullscreen}>
                  <div className="question-in h-full w-full">
                    <CloudFeedbackContext.Provider value={narrationAudio.feedbackAvailable}>
                      <ExternalSceneryContext.Provider value={theme.id === 'farm'}>
                        <PlayableQuestion Renderer={Renderer} question={toPreviewStudentQuestion(game.gameType, question)} profile={profile}
                          subject={game.metadata.subject} onSubmit={onSubmit} playAudio={isAudioVisual ? replay : undefined} />
                      </ExternalSceneryContext.Provider>
                    </CloudFeedbackContext.Provider>
                  </div>
                </FitToHeight>
              ) : (
                <div className="grid h-full place-items-center text-center">
                  <div className="space-y-2">
                    <p className="text-3xl font-extrabold">{text.unsupported}</p>
                    <p className="text-xl">{text.unsupportedSkip}</p>
                  </div>
                </div>
              )}
            </div>
          </section>
          {!fullGame ? <div className="flex w-64 shrink-0 flex-col items-center justify-end gap-3">
            <p role="status" className="w-full rounded-3xl bg-play-surface p-4 text-center text-2xl font-bold ring-2 ring-play-outline">
              {bubble}
            </p>
            <Mascot state={result ? mascotStateFor(result) : state.hint > 0 ? 'speak' : 'ask'} className="text-7xl" />
          </div> : null}
        </div>
      </div>
      {state.paused ? <PauseOverlay onResume={() => dispatch({ type: 'resume' })} /> : null}
    </PresentShell>
  )
}
