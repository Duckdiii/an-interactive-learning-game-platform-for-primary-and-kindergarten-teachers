import axios from 'axios'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { viText } from '../../constants/viText'
import { useGame } from '../../hooks/useGame'
import { usePageTitle } from '../../hooks/usePageTitle'
import { ROUTES } from '../../routes/paths'
import PlayerLoading from '../components/PlayerLoading'
import { playSound } from '../../games/common/sound'
import { isCpfGameResponse, type GameResponse } from '../../types/game-response.types'
import PresentLobby from '../present/PresentLobby'
import PresentPlay from '../present/PresentPlay'
import { useFullscreen } from '../present/useFullscreen'
import { usePresentKeys } from '../present/usePresentKeys'
import { primaryButton, quietButton } from '../present/presentStyles'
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
const SOUND_CHECK = '/sounds/correct.wav'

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

// Trình chiếu trên tivi lớp (P4): chạy hết ở máy giáo viên từ bản game đầy đủ, chấm tại chỗ, không lưu gì lên máy chủ (PLAN Q5).
export default function PresentPage() {
  usePageTitle(text.title)
  const { gameId = '' } = useParams()
  const query = useGame(gameId)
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
