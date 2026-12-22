import { feedbackSound } from '../../services/pipeline/soundCatalog'
import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { viText } from '../../constants/viText'
import { useGame } from '../../hooks/useGame'
import { usePageTitle } from '../../hooks/usePageTitle'
import { liveArenaPresentationPath, localPresentPath, roomHostPath, ROUTES } from '../../routes/paths'
import PlayerLoading from '../components/PlayerLoading'
import { playSound } from '../../games/common/sound'
import { isCpfGameResponse, type GameResponse } from '../../types/game-response.types'
import PresentLobby from '../present/PresentLobby'
import PresentPlay from '../present/PresentPlay'
import { useFullscreen } from '../present/useFullscreen'
import { usePresentKeys } from '../present/usePresentKeys'
import { everyoneDone } from '../room/everyoneDone'
import { canHostRoom } from '../room/canHostRoom'
import { controlLiveRoom, findOpenLiveRoom, getLiveRoom, liveRoomError } from '../room/liveRoomApi'
import { primaryButton, quietButton } from '../present/presentStyles'
import { PROFILES } from '../profile/profiles'
import { resolveUiProfile } from '../profile/resolveUiProfile'
import { UiProfileProvider } from '../profile/UiProfileContext'
import PresentShell from '../shells/PresentShell'
import { resolveTheme } from '../theme/resolveTheme'
import { ThemeProvider } from '../theme/ThemeContext'
import { PresentationProvider } from '../theme/PresentationContext'
import { resolvePresentation } from '../../utils/presentation'
import { usePlayerRootStyle } from '../theme/usePlayerRootStyle'

const text = viText.present
// Âm ngắn có sẵn của phần chơi: đủ để biết loa tivi đã kêu chưa.
const SOUND_CHECK = feedbackSound('correct')

// 'play' gồm cả màn kết quả: PresentPlay giữ trạng thái từng câu nên tự chuyển sang kết quả.
type Phase = 'lobby' | 'play'

// Phần có trạng thái của buổi trình chiếu (sảnh chờ → chơi → kết quả), tách khỏi trang để hook không nằm sau các lệnh return sớm.
function PresentSession({ game, end, onLeave }: { game: GameResponse; end: ReactNode; onLeave: () => void }) {
  const [phase, setPhase] = useState<Phase>('lobby')
  const fullscreen = useFullscreen()
  const start = () => setPhase('play')
  const startButton = (
    <button type="button" onClick={start} className={`${primaryButton} w-full sm:w-auto`}>
      <span aria-hidden="true">▶ </span>
      {text.start}
    </button>
  )

  usePresentKeys({
    ' ': () => (phase === 'lobby' ? start() : false),
    Escape: () => phase === 'lobby' ? fullscreen.exitWithEscape() : false,
  })

  if (phase === 'lobby') {
    return (
      <PresentShell
        keepControlsVisible
        fullscreen={fullscreen}
        fullscreenActions={<div className="shrink-0 px-3 py-2 text-center">{startButton}</div>}
        hint={text.lobbyHint}
        controls={
          <>
            {startButton}
            <button type="button" onClick={fullscreen.toggle} className={quietButton}>
              {text.fullscreen}
            </button>
            <button type="button" onClick={() => playSound(SOUND_CHECK)} className={quietButton}>
              {text.soundCheck}
            </button>
            {end}
          </>
        }
      >
        <PresentLobby game={game} />
      </PresentShell>
    )
  }

  // "Kết thúc" trên thanh chơi sang màn kết quả; chỉ màn kết quả mới cho rời trang.
  return <PresentPlay game={game} onLeave={onLeave} fullscreen={fullscreen} />
}

// 4xx là kết quả chắc chắn (không có game này, hoặc không phải game của cô); mạng hay máy chủ lỗi thì thử lại được.
const isMissing = (error: unknown) => axios.isAxiosError(error) && (error.response?.status ?? 0) >= 400 && (error.response?.status ?? 0) < 500

// "Trình chiếu" một game đã đăng: phòng đang mở thì vào màn chờ có mã QR, chưa có thì chọn lớp, chế độ rồi mới mở phòng.
function InviteClass({ gameId }: { gameId: string }) {
  usePlayerRootStyle(PROFILES.hocSinh)
  // Dùng query thay cho effect để StrictMode không mở hai phòng.
  const room = useQuery({
    queryKey: ['present-room', gameId],
    // Phòng cũ mọi bạn đã chơi xong thì đóng lại và mở phòng mới, không nhảy vào bảng của phòng cũ.
    queryFn: async () => {
      const open = await findOpenLiveRoom(gameId)
      if (open?.status !== 'ACTIVE' || !everyoneDone(await getLiveRoom(open.sessionId))) return open
      await controlLiveRoom(open.sessionId, 'close')
      return null
    },
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  if (room.data) {
    return <Navigate replace to={`${liveArenaPresentationPath(room.data.sessionId)}?game=${encodeURIComponent(gameId)}`} />
  }
  if (room.data === null) return <Navigate replace to={roomHostPath(gameId)} />
  // Mất mạng thì query đứng ở 'paused': vẫn phải có lối sang chơi chung.
  if (!room.isError && room.fetchStatus !== 'paused') return <PlayerLoading />
  return (
    <main className="grid min-h-dvh place-items-center bg-play-night p-8 text-center text-white">
      <div className="space-y-6">
        <h1 role="alert" className="text-3xl font-extrabold">{liveRoomError(room.error, text.roomFailed)}</h1>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => void room.refetch()} className={primaryButton}>{text.retry}</button>
          <Link to={localPresentPath(gameId)} className={`${quietButton} inline-flex items-center`}>{text.playLocal}</Link>
        </div>
      </div>
    </main>
  )
}

// Trình chiếu trên tivi lớp (P4): chạy hết ở máy giáo viên từ bản game đầy đủ, chấm tại chỗ, không lưu gì lên máy chủ (PLAN Q5).
export default function PresentPage() {
  usePageTitle(text.title)
  const { gameId = '' } = useParams()
  const query = useGame(gameId)
  const local = useSearchParams()[0].has('local')
  const navigate = useNavigate()
  const isCpf = query.data !== undefined && isCpfGameResponse(query.data)
  // Trình chiếu chạy renderer DSL; game tự do (CPF) chưa trình chiếu được.
  const game = query.data && !isCpfGameResponse(query.data) ? query.data : undefined
  const profile = resolveUiProfile({ gradeLevel: game?.metadata.gradeLevel })
  const theme = resolveTheme({
    themeId: game?.metadata.presentation?.world ?? null,
    gameType: game?.gameType,
    subject: game?.metadata.subject,
  })

  usePlayerRootStyle(profile)

  if (query.isPending) return <PlayerLoading />
  if (!local && query.data?.status === 'PUBLISHED' && canHostRoom(query.data)) return <InviteClass gameId={gameId} />

  const leave = () => navigate(ROUTES.workspace)
  const end = (
    <button type="button" onClick={leave} className={quietButton}>
      {text.end}
    </button>
  )

  return (
    <UiProfileProvider profile={profile}>
      <ThemeProvider theme={theme}>
        {game ? (
          <PresentationProvider presentation={resolvePresentation(game.metadata.presentation, theme.id, game.metadata.title)}>
            <PresentSession game={game} end={end} onLeave={leave} />
          </PresentationProvider>
        ) : (
          <PresentShell
            keepControlsVisible
            controls={isMissing(query.error) ? (
              <Link to={ROUTES.workspace} className={`${primaryButton} inline-flex items-center justify-center`}>
                {text.backToShelf}
              </Link>
            ) : (
              <>
                <button type="button" onClick={() => void query.refetch()} className={primaryButton}>
                  {text.retry}
                </button>
                {end}
              </>
            )}
          >
            <h1 className="m-auto max-w-4xl px-12 text-center text-6xl font-extrabold">
              {isCpf ? text.cpfUnsupported : isMissing(query.error) ? text.notFound : text.loadFailed}
            </h1>
          </PresentShell>
        )}
      </ThemeProvider>
    </UiProfileProvider>
  )
}
