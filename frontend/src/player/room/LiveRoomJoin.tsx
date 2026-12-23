import { useMutation, useQuery } from '@tanstack/react-query'
import axios from 'axios'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../routes/paths'
import { resolvePresentation } from '../../utils/presentation'
import type { PlayerSession, StudentGame } from '../../types/game-student.types'
import { RealPlayerApi } from '../api/realPlayerApi'
import { resumeAudioContext } from '../audio/audioLock'
import { useCompactLandscape } from '../../games/common/useCompactLandscape'
import PlayController from '../play/PlayController'
import { clearSession, loadSession, saveSession, type StoredProgress, type StoredSession } from '../play/sessionStore'
import { PROFILES } from '../profile/profiles'
import { resolveUiProfile } from '../profile/resolveUiProfile'
import { UiProfileProvider } from '../profile/UiProfileContext'
import { usePlayerRootStyle } from '../theme/usePlayerRootStyle'
import { PresentationProvider } from '../theme/PresentationContext'
import { resolveTheme } from '../theme/resolveTheme'
import { ThemeProvider } from '../theme/ThemeContext'
import { changeLiveTeam, findLiveRoom, getLiveResult, joinLiveRoom, liveRoomError } from './liveRoomApi'
import Mascot from '../theme/Mascot'
import { roomAvatar, roomColor } from './roomAvatar'
import { roomDisplayName } from './roomDisplayName'
import TeamPicker from './TeamPicker'

const button = 'min-h-12 rounded-xl bg-play-primary px-5 font-bold text-play-primary-ink disabled:opacity-50'

export default function LiveRoomJoin({ pin, rosterAccess }: { pin: string; rosterAccess?: string }) {
  const storageKey = `room:${pin}`
  const [nickname, setNickname] = useState('')
  const [studentId, setStudentId] = useState('')
  const [teamId, setTeamId] = useState('')
  const [removed, setRemoved] = useState(false)
  const [joined, setJoined] = useState<StoredSession | null>(() => loadSession(storageKey))
  const [opened, setOpened] = useState<{ game: StudentGame; session: PlayerSession; progress: StoredProgress }>()
  const [connectionLost, setConnectionLost] = useState(() => !navigator.onLine)
  const query = useQuery({
    queryKey: ['live-room-pin', pin, rosterAccess],
    queryFn: () => rosterAccess ? findLiveRoom(pin, rosterAccess) : findLiveRoom(pin),
    refetchInterval: (entry) => joined && entry.state.data?.status !== 'CLOSED' ? 3000 : false,
    retry: false,
  })
  const { refetch } = query
  useEffect(() => {
    const offline = () => setConnectionLost(true)
    const online = () => {
      void refetch().then(() => setConnectionLost(!navigator.onLine))
    }
    window.addEventListener('offline', offline)
    window.addEventListener('online', online)
    return () => {
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', online)
    }
  }, [refetch])

  const room = query.data
  const closed = room?.status === 'CLOSED'
  const participant = joined && room && joined.sessionId === room.sessionId
    ? (closed ? { ...joined, nickname: '' } : joined)
    : null
  // Chỉ màn ngang thấp mới đưa mã vào thanh trên; màn dọc hẹp thì thanh trên không đủ chỗ, giữ dòng riêng.
  const compact = useCompactLandscape()
  const tvName = participant && (room?.sessionType === 'SOLO' || room?.sessionType === 'DUEL')
    ? <p className="py-2 text-center text-sm">Mã của em trên TV <span aria-hidden="true">{roomAvatar(participant.participantId)} </span><strong>{roomDisplayName(participant.participantId)}</strong></p>
    : null
  const [finished, setFinished] = useState(false)
  const markFinished = useCallback(() => setFinished(true), [])
  const choosesTeam = room?.groupingStrategy === 'FREE_CHOICE'
  const paused = room?.status === 'PAUSED'
  // NFR-02: xóa biệt danh đã lưu trong sessionStorage ngay khi phòng đóng (vẫn giữ participantId trong bộ nhớ để hiện điểm cuối).
  useEffect(() => {
    if (closed) clearSession(storageKey)
  }, [closed, storageKey])
  const disconnected = connectionLost || query.isRefetchError
  const result = useQuery({
    queryKey: ['live-room-result', participant?.sessionId, participant?.participantId],
    queryFn: () => getLiveResult(participant!.sessionId, participant!.participantId),
    enabled: Boolean(closed && participant),
  })
  // Giáo viên mời ra thì lượt vào bị xóa: my-result trả 404, đưa bé về màn vào phòng.
  useQuery({
    queryKey: ['live-room-member', participant?.sessionId, participant?.participantId],
    queryFn: async () => {
      try {
        return await getLiveResult(participant!.sessionId, participant!.participantId)
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 404) {
          clearSession(storageKey)
          setJoined(null)
          setStudentId('')
          setRemoved(true)
          // Hết lượt vào thì by-code ngừng poll: tải lại một lần để tên trong lớp hết bị khóa.
          void refetch()
        }
        throw error
      }
    },
    enabled: Boolean(participant && !closed && !opened),
    refetchInterval: 3000,
    retry: false,
  })
  const profile = opened ? resolveUiProfile({ gradeLevel: opened.game.metadata.gradeLevel }) : PROFILES.hocSinh
  usePlayerRootStyle(profile)
  const join = useMutation({
    mutationFn: (who: { nickname: string } | { studentId: string }) => rosterAccess
      ? joinLiveRoom(room!.sessionId, who, choosesTeam ? teamId : undefined, rosterAccess)
      : joinLiveRoom(room!.sessionId, who, choosesTeam ? teamId : undefined),
    onSuccess: (session) => {
      saveSession(storageKey, session)
      setJoined(session)
      setRemoved(false)
      void query.refetch()
    },
  })
  const changeTeam = useMutation({
    mutationFn: (nextTeamId: string) => changeLiveTeam(participant!.sessionId, participant!.participantId, nextTeamId),
    onSuccess: (_, nextTeamId) => {
      setTeamId(nextTeamId)
      void refetch()
    },
  })
  const start = useMutation({
    mutationFn: async () => {
      const { sessionId, participantId } = participant!
      const game = await new RealPlayerApi(participantId).getGameForStudent(sessionId)
      const { score, correctCount } = await getLiveResult(sessionId, participantId)
      const saved = loadSession(storageKey)?.progress
      setOpened({
        game,
        session: { ...participant!, sessionType: room!.sessionType, status: 'ACTIVE', expiresAt: '' },
        progress: { score, correctCount, streak: saved?.streak ?? 0, bestStreak: saved?.bestStreak ?? 0 },
      })
    },
  })
  const connectionMessage = 'Kết nối bị gián đoạn. Đang kết nối lại…'
  const pauseMessage = 'Phòng đang tạm dừng. Hãy đợi giáo viên tiếp tục.'
  const roster = room?.students ?? []
  const needsInvitation = room?.rosterRequired && !roster.length
  const identified = roster.length ? studentId !== '' : nickname.trim() !== ''
  const joinError = liveRoomError(join.error, 'Chưa vào được phòng. Hãy thử lại.')

  if (opened && participant && (!closed || finished)) {
    const { title, subject, topic } = opened.game.metadata
    const theme = resolveTheme({ gameType: opened.game.gameType, subject, topic })
    const blocked = paused || disconnected
    return (
      <UiProfileProvider profile={profile}>
        <ThemeProvider theme={theme}>
          <PresentationProvider presentation={resolvePresentation(undefined, theme.id, title)}>
            {blocked ? (
              <p role="status" className="fixed inset-0 z-50 grid place-items-center bg-play-page p-6 text-center text-xl font-bold text-play-ink">
                {disconnected ? connectionMessage : pauseMessage}
              </p>
            ) : null}
            <div inert={blocked} aria-hidden={blocked}>
              {compact ? null : tvName}
              <PlayController onFinished={markFinished} badge={compact && tvName} shareCode={storageKey} room={opened} covered={blocked} info={{
                gameTitle: title,
                gameType: opened.game.gameType,
                questionCount: opened.game.questions.length,
                metadata: opened.game.metadata,
                uiOverride: 'AUTO',
                themeId: null,
                music: opened.game.metadata.presentation?.music,
              }} />
            </div>
          </PresentationProvider>
        </ThemeProvider>
      </UiProfileProvider>
    )
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-play-page p-6 text-play-ink">
      <div className="w-full max-w-md space-y-5">
        <Link className="inline-flex min-h-12 items-center underline" to={ROUTES.join}>Nhập mã khác</Link>
        <h1 className="text-3xl font-extrabold">{room?.gameTitle ?? 'Vào phòng chơi'}</h1>
        {query.isPending && !disconnected ? <p role="status">Đang tìm phòng…</p> : null}
        {disconnected ? <p role="status">{connectionMessage}</p> : null}
        {query.isError && !room ? <p role="alert">Chưa tải được phòng. <button type="button" className="underline" onClick={() => void refetch()}>Thử lại</button></p> : null}
        {query.isSuccess && room === null ? <p role="alert">Không tìm thấy phòng. Hãy kiểm tra lại mã PIN.</p> : null}
        {closed ? <p role="status">Phòng chơi đã kết thúc.</p> : null}
        {closed && result.data ? (
          <p>{result.data.score} điểm · {result.data.answeredCount}/{result.data.totalQuestions} câu đã trả lời</p>
        ) : null}
        {closed && result.isError ? (
          <p role="alert">Chưa tải được kết quả. <button type="button" className="underline" onClick={() => void result.refetch()}>Thử lại</button></p>
        ) : null}
        {removed && !participant && !closed ? <p role="alert">Thầy cô đã mời em ra khỏi phòng. Em có thể vào lại.</p> : null}
        {room && !closed && !participant && needsInvitation ? (
          <p role="status">Hãy quét mã QR hoặc mở đường dẫn do giáo viên cung cấp để chọn tên và vào lớp.</p>
        ) : null}
        {room && !closed && !participant && !needsInvitation ? (
          <form className="grid gap-3 rounded-2xl border border-play-outline bg-play-surface p-5 shadow-sm" onSubmit={(event) => {
            event.preventDefault()
            if (identified && (!choosesTeam || teamId) && !join.isPending && !disconnected) join.mutate(roster.length ? { studentId } : { nickname: nickname.trim() })
          }}>
            {roster.length ? (
              <>
                <label htmlFor="live-room-student" className="font-bold">Chọn tên của em</label>
                <select id="live-room-student" className={button} value={studentId} onChange={(event) => setStudentId(event.target.value)} required>
                  <option value="" disabled>Chọn tên</option>
                  {roster.map((student) => (
                    <option key={student.studentId} value={student.studentId} disabled={student.taken}>
                      {student.taken ? student.displayName + ' (đã vào)' : student.displayName}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <label htmlFor="live-room-nickname" className="font-bold">Biệt danh</label>
                <input id="live-room-nickname" className="min-h-12 rounded-xl border border-play-outline px-3"
                  value={nickname} onChange={(event) => setNickname(event.target.value)}
                  aria-describedby="live-room-nickname-hint" maxLength={20} required />
                <p id="live-room-nickname-hint" className="text-sm">Dùng biệt danh từ 1 đến 20 ký tự.</p>
              </>
            )}
            {choosesTeam ? (
              <TeamPicker legend="Chọn đội" teams={room.teams} value={teamId} onPick={setTeamId} />
            ) : null}
            {join.isError ? <p role="alert">{joinError}</p> : null}
            <button type="submit" className={button} disabled={disconnected || join.isPending || !identified || (choosesTeam && !teamId)}>Vào phòng</button>
          </form>
        ) : null}
        {participant && paused ? <p role="status">{pauseMessage}</p> : null}
        {tvName}
        {participant && room?.status === 'WAITING' ? (
          <div className="flex items-center justify-center gap-4">
            <span aria-hidden="true" className={`grid size-28 place-items-center rounded-full text-7xl motion-safe:animate-bounce ${roomColor(participant.participantId)}`}>{roomAvatar(participant.participantId)}</span>
            <Mascot state="greet" />
          </div>
        ) : null}
        {participant && room?.status === 'WAITING' ? <p role="status">Đang đợi giáo viên bắt đầu</p> : null}
        {participant && room?.status === 'WAITING' && choosesTeam ? (
          <>
            <TeamPicker legend="Đổi đội" teams={room.teams} value={teamId} disabled={disconnected}
              onPick={(next) => { if (!changeTeam.isPending) changeTeam.mutate(next) }} />
            {changeTeam.isError ? <p role="alert">{liveRoomError(changeTeam.error, 'Chưa đổi được đội. Hãy thử lại.')}</p> : null}
          </>
        ) : null}
        {participant && room?.status === 'ACTIVE' ? (
          <>
            {start.isError ? <p role="alert">Chưa tải được câu hỏi. Hãy thử lại.</p> : null}
            <button type="button" className={button} disabled={disconnected || start.isPending} onClick={() => { resumeAudioContext(); start.mutate() }}>
              {start.isPending ? 'Đang tải…' : 'Vào chơi'}
            </button>
          </>
        ) : null}
      </div>
    </main>
  )
}
