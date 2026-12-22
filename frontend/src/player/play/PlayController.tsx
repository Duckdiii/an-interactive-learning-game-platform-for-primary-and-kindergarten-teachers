import axios from 'axios'
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { viText } from '../../constants/viText'
import type { PlayerSession, PublishInfo, StudentGame } from '../../types/game-student.types'
import { getPlayerApi } from '../api'
import type { PlayerApi } from '../api'
import { RealPlayerApi } from '../api/realPlayerApi'
import { isAudioLocked, unlockAudio } from '../audio/audioLock'
import MusicToggle from '../audio/MusicToggle'
import { useTheme } from '../theme/useTheme'
import TapToStart from '../audio/TapToStart'
import { useBackgroundMusic } from '../audio/useBackgroundMusic'
import { playOrchardCue } from '../../games/common/orchardCues'
import { ERROR_SCREENS } from '../errors'
import { errorCodeOf } from '../errors/errorCode'
import { INTROS } from '../intro'
import NicknameScreen from '../intro/NicknameScreen'
import { useUiProfile } from '../profile/useUiProfile'
import RotatePrompt, { PORTRAIT_PHONE_QUERY } from '../device/RotatePrompt'
import { useMediaQuery } from '../device/useMediaQuery'
import { PLAYABLE_ORIENTATION, getPlayableRenderer } from '../renderers'
import { RESULTS } from '../result'
import EggReward from '../stickers/EggReward'
import { buildReviewItems } from '../review/reviewItems'
import StudentReview from '../review/StudentReview'
import { publishErrorKind } from '../join/joinCode'
import { PlayStarting } from './PlayScreens'
import { initialPlayState, playReducer } from './playReducer'
import QuestionStage from './QuestionStage'
import QuestionTransition from './QuestionTransition'
import { clearSession, loadSession, saveProgress, saveSession } from './sessionStore'
import type { StoredProgress, StoredSession } from './sessionStore'

interface PlayControllerProps {
  shareCode: string
  info: PublishInfo
  covered?: boolean
  /** Dòng chữ của phòng chơi chung (mã trên TV): nằm trong thanh trên, không đẩy sân chơi ra ngoài màn. */
  /** Phòng chơi: báo bạn này đã nộp xong, để đóng phòng không xóa màn kết quả. */
  onFinished?: () => void
  badge?: ReactNode
  room?: { session: PlayerSession; game: StudentGame; progress?: StoredProgress }
}

// Biệt danh tự sinh cho khung không hỏi biệt danh: không tên thật, 1 đến 20 ký tự.
const autoNickname = () => `Bạn nhỏ ${Math.floor(1000 + Math.random() * 9000)}`

const NICKNAME_REJECT_CODES = new Set(['UNSAFE_CONTENT', 'VALIDATION_ERROR'])

// Máy chủ từ chối biệt danh khi tạo phiên (từ không phù hợp hoặc sai luật). Thiếu lời nhắn thì dùng câu mặc định.
const rejectedMessage = (error: unknown) => {
  const body = axios.isAxiosError(error) ? (error.response?.data as { error?: { code?: string; message?: string } } | undefined)?.error : undefined

  if (!body?.code || !NICKNAME_REJECT_CODES.has(body.code)) return null

  return body.message || viText.player.nickname.rejected
}

// Phiên đã lưu mà máy chủ không còn (hết hạn, đã xóa): bỏ phiên cũ và tạo phiên mới.
const isSessionGone = (error: unknown) => axios.isAxiosError(error) && [404, 409, 410].includes(error.response?.status ?? 0)

// Chỉ sessionId được dùng sau khi vào chơi; các trường còn lại của PlayerSession không cần lưu.
const sessionFromStored = (stored: StoredSession): PlayerSession => ({ ...stored, sessionType: 'SELF', status: 'ACTIVE', expiresAt: '' })

/** Nối PlayerApi với renderer: biệt danh, màn vào theo khung, vào chơi (tạo phiên, tải câu hỏi), từng câu, màn xong. Chạy bên trong UiProfileProvider. */
export default function PlayController({ onFinished, shareCode, info, room, covered = false, badge }: PlayControllerProps) {
  const profile = useUiProfile()
  const theme = useTheme()
  const [state, dispatch] = useReducer(playReducer, room, (joined) => joined
    ? playReducer({ phase: 'starting' }, { type: 'STARTED', ...joined })
    : initialPlayState)
  const [transitioning, setTransitioning] = useState(false)
  // Mã phiên của lượt đang chơi: tải lại trang dùng lại phiên nên vẫn một quả trứng, chơi lại là phiên mới.
  const [playKey, setPlayKey] = useState(room?.session.sessionId ?? '')
  const endTransition = useCallback(() => setTransitioning(false), [])
  // Chỉ chạy khi máy không bật "giảm chuyển động".
  const motionAllowed = useMediaQuery('(prefers-reduced-motion: no-preference)')
  const Renderer = getPlayableRenderer(info.gameType)
  const [api, setApi] = useState<PlayerApi | undefined>(() => room ? new RealPlayerApi(room.session.participantId) : undefined)
  const { askNickname } = profile.interaction
  // null = chưa có biệt danh (khung hỏi biệt danh); khung kia dùng biệt danh tự sinh.
  // Có phiên đã lưu (tải lại trang giữa chừng) thì dùng lại biệt danh đó, không hỏi lại.
  const [nickname, setNickname] = useState<string | null>(() => room?.session.nickname ?? loadSession(shareCode)?.nickname ?? (askNickname ? null : autoNickname()))
  const [startError, setStartError] = useState<unknown>(null)
  const [draft, setDraft] = useState('')
  const [nicknameError, setNicknameError] = useState<string | null>(null)
  const [autoRead, setAutoRead] = useState(profile.audio.autoReadPrompt || info.gameType === 'AUDIO_VISUAL_MATCH')
  const [tapPending, setTapPending] = useState(false)
  const [musicPaused, setMusicPaused] = useState(false)
  const music = useBackgroundMusic(state.phase === 'playing' && !musicPaused, theme.id, info.music)
  const previousPhase = useRef(state.phase)
  useEffect(() => {
    if (previousPhase.current === 'playing' && state.phase === 'finished') playOrchardCue('finish')
    previousPhase.current = state.phase
  }, [state.phase])
  // Khi chọn chơi dọc, ẩn gợi ý trong lượt chơi này.
  const [stayPortrait, setStayPortrait] = useState(false)
  const portraitPhone = useMediaQuery(PORTRAIT_PHONE_QUERY)
  const touchDevice = useMediaQuery('(pointer: coarse)')
  // Tự chơi, còn câu sau: chen màn chuyển cảnh. Phòng chơi chung chưa có.
  const transitionNext = motionAllowed && !room && state.phase === 'playing' && state.index + 1 < state.game.questions.length
  const nextQuestion = useCallback(() => {
    if (transitionNext) setTransitioning(true)
    dispatch({ type: 'NEXT' })
  }, [transitionNext])
  const blocksForRotation = !covered && touchDevice && portraitPhone && !stayPortrait
    && PLAYABLE_ORIENTATION[info.gameType] === 'landscape'

  // `online` và nút "Thử lại" có thể cùng lúc: chỉ một lượt vào chơi chạy, nếu không sẽ tạo hai phiên và lưu nhầm phiên thứ hai.
  const starting = useRef(false)

  const start = async (tapped = false) => {
    if (nickname === null || starting.current) return

    starting.current = true

    try {
      await startOnce(nickname, tapped)
    } finally {
      starting.current = false
    }
  }

  const startOnce = async (nickname: string, tapped: boolean) => {
    dispatch({ type: 'START' })

    const fail = (error: unknown) => {
      setStartError(error)
      dispatch({ type: 'START_FAILED' })
    }
    let loaded: PlayerApi
    let session: PlayerSession
    let game: StudentGame | undefined
    let progress: StoredProgress | undefined

    // Chỉ lỗi của bước tạo phiên mới có thể là "biệt danh bị từ chối"; lỗi tải câu hỏi là lỗi thường.
    try {
      loaded = await getPlayerApi()
      setApi(loaded)

      const stored = loadSession(shareCode)

      if (stored) {
        try {
          game = await loaded.getGameForStudent(stored.sessionId)
          session = sessionFromStored(stored)
          progress = stored.progress
        } catch (error) {
          if (!isSessionGone(error)) throw error

          clearSession(shareCode)
        }
      }

      if (game === undefined) {
        session = await loaded.createSession(shareCode, nickname)
        saveSession(shareCode, { sessionId: session.sessionId, participantId: session.participantId, nickname })
      }
    } catch (error) {
      const rejected = askNickname ? rejectedMessage(error) : null

      if (rejected === null) return fail(error)

      setDraft(nickname)
      setNickname(null)
      setNicknameError(rejected)
      dispatch({ type: 'START_REJECTED' })

      return
    }

    try {
      game ??= await loaded.getGameForStudent(session!.sessionId)

      setTapPending(!tapped && autoRead && isAudioLocked())
      setPlayKey(session!.sessionId)
      dispatch({ type: 'STARTED', session: session!, game, progress })
    } catch (error) {
      fail(error)
    }
  }

  // Lưu bộ đếm sau mỗi câu đã chấm để tải lại trang vẫn ra đúng số câu đúng ở màn kết quả.
  const answered = state.phase === 'playing' && state.result !== null ? state : null

  useEffect(() => {
    if (answered) saveProgress(shareCode, { score: answered.score, correctCount: answered.correctCount, streak: answered.streak, bestStreak: answered.bestStreak })
  }, [answered, shareCode])

  const finished = state.phase === 'finished'

  useEffect(() => {
    if (finished) onFinished?.()
  }, [finished, onFinished])

  // Mạng về trong lúc đang ở màn lỗi vào chơi thì tự thử lại.
  useEffect(() => {
    if (state.phase !== 'start-failed') return

    const retry = () => void start()

    window.addEventListener('online', retry)

    return () => window.removeEventListener('online', retry)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ gắn lại khi đổi pha; start chỉ dùng shareCode và nickname, hai giá trị này không đổi khi đang ở màn lỗi
  }, [state.phase])

  const replay = () => {
    clearSession(shareCode)
    setStayPortrait(false)
    dispatch({ type: 'RESTART' })
  }

  if (nickname === null) {
    return (
      <NicknameScreen
        info={info}
        initialValue={draft}
        serverError={nicknameError}
        onSubmit={(value) => {
          setNicknameError(null)
          setNickname(value)
        }}
      />
    )
  }

  switch (state.phase) {
    case 'intro': {
      const Intro = INTROS[profile.band]

      return (
        <Intro
          info={info}
          playable={Renderer !== undefined}
          autoRead={autoRead}
          onAutoReadChange={setAutoRead}
          onStart={() => {
            void unlockAudio()
            void start(true)
          }}
        />
      )
    }
    case 'starting':
      return <PlayStarting />
    case 'start-failed': {
      const ErrorScreen = ERROR_SCREENS[profile.band]

      return <ErrorScreen kind={publishErrorKind(startError)} code={errorCodeOf(startError)} onRetry={() => void start()} />
    }
    case 'finished': {
      const Result = RESULTS[profile.band]

      return (
        <Result
          info={info}
          nickname={nickname}
          correctCount={state.correctCount}
          total={state.total}
          score={state.score}
          bestStreak={state.bestStreak}
          reward={<>{badge}<EggReward playKey={playKey} /></>}
          onReplay={room ? undefined : replay}
          // Không có gì để xem lại (tiếp tục phiên đã nộp hết từ trước khi tải lại trang) thì không mở màn xem lại.
          onReview={state.history.length > 0 ? () => dispatch({ type: 'OPEN_REVIEW' }) : undefined}
        />
      )
    }
    case 'review':
      return <StudentReview items={buildReviewItems(state.game, state.history)} onBack={() => dispatch({ type: 'CLOSE_REVIEW' })} onReplay={room ? undefined : replay} />
    case 'playing': {
      if (!api) return <PlayStarting />

      if (tapPending) {
        return (
          <TapToStart
            onTap={() => {
              void unlockAudio().then(() => setTapPending(false))
            }}
          />
        )
      }

      const total = state.game.questions.length
      const question = state.game.questions[state.index]

      if (transitioning) {
        return <QuestionTransition current={state.index + 1} total={total} mascot={profile.tokens.decoration} onDone={endTransition} />
      }

      // Câu luôn giữ key theo id, kể cả khi gợi ý xuất hiện hoặc biến mất.
      return (
        <>
        {blocksForRotation ? <RotatePrompt onStayPortrait={() => setStayPortrait(true)} /> : null}
        <QuestionStage
          onHaltedChange={setMusicPaused}
          extraControls={badge || music.available ? <>{badge}{music.available ? <MusicToggle on={music.on} onToggle={music.toggle} /> : null}</> : undefined}
          gameType={info.gameType}
          subject={info.metadata.subject}
          covered={blocksForRotation || covered}
          // Cả lớp chơi cùng lúc: linh vật chỉ hiện chữ để hàng chục máy không cùng phát tiếng.
          silentMascot={Boolean(room)}
          key={question.id}
          api={api}
          sessionId={state.session.sessionId}
          title={state.game.metadata.title}
          timerEnabled={state.game.metadata.timerEnabled !== false}
          question={question}
          Renderer={Renderer!}
          progress={{ current: state.index + 1, total }}
          score={state.score}
          streak={state.streak}
          result={state.result}
          isLast={state.index + 1 >= total}
          autoRead={autoRead}
          // Mầm non chưa đọc được nút: tự chuyển câu ở mọi chỗ chơi.
          autoAdvance={profile.band === 'be' || (!room && state.session.sessionType === 'SELF' && touchDevice)}
          onAnswered={(result, answer) => dispatch({ type: 'ANSWERED', questionId: question.id, answer, result })}
          onNext={nextQuestion}
        />
        </>
      )
    }
  }
}
