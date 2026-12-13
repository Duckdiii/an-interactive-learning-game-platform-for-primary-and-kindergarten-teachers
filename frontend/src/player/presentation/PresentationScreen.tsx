import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useLiveArenaSocket } from '../../hooks/useLiveArenaSocket'
import { roomJoinPath } from '../../routes/paths'
import { useFullscreen } from '../present/useFullscreen'
import { getLiveRoom, getLiveTeamLeaderboard } from '../room/liveRoomApi'
import { roomDisplayName } from '../room/roomDisplayName'
import { LeaderboardDisplayView } from './LeaderboardDisplayView'
import { WaitingRoomView } from './WaitingRoomView'

const REFRESH_MS = 3_000
const TOP_COUNT = 5
const statusText = {
  WAITING: 'Đang chờ học sinh',
  ACTIVE: 'Đang chơi',
  PAUSED: 'Đang tạm dừng',
  CLOSED: 'Phòng đã kết thúc',
}

function RoomPresentation({ sessionId }: { sessionId: string }) {
  const [selectedView, setSelectedView] = useState<'progress' | 'leaderboard'>()
  const fullscreen = useFullscreen()
  const client = useQueryClient()
  const roomKey = ['live-room', sessionId]
  const teamKey = ['live-team-leaderboard', sessionId]
  const detail = useQuery({
    queryKey: roomKey,
    queryFn: () => getLiveRoom(sessionId),
    refetchInterval: (query) => query.state.data?.status === 'CLOSED' ? false : REFRESH_MS,
    refetchIntervalInBackground: true,
    retry: false,
  })
  const room = detail.data
  const status = room?.status
  const teamRoom = room?.sessionType === 'TEAM'
  const team = useQuery({
    queryKey: teamKey,
    queryFn: () => getLiveTeamLeaderboard(sessionId),
    enabled: teamRoom && status !== 'WAITING',
    refetchInterval: status === 'CLOSED' ? false : REFRESH_MS,
    refetchIntervalInBackground: true,
    retry: false,
  })
  const { refetch: refetchTeam } = team
  useEffect(() => {
    if (teamRoom && status === 'CLOSED') void refetchTeam()
  }, [refetchTeam, status, teamRoom])
  const refresh = () => {
    void client.invalidateQueries({ queryKey: roomKey }, { cancelRefetch: false })
    if (teamRoom) void client.invalidateQueries({ queryKey: teamKey }, { cancelRefetch: false })
  }
  useLiveArenaSocket(room && status !== 'CLOSED' ? sessionId : '', {
    onParticipantsUpdate: refresh,
    onStateChange: refresh,
    onLeaderboard: refresh,
    onReconnect: refresh,
  })

  if (!room) {
    return (
      <main className="grid min-h-dvh place-items-center bg-slate-950 p-6 text-center text-xl font-bold text-white">
        {detail.isError || detail.fetchStatus === 'paused' ? (
          <div role="alert">
            <p>Chưa tải được phòng chiếu.</p>
            <button type="button" className="mt-4 min-h-12 rounded-xl border border-slate-600 px-4" onClick={() => void detail.refetch()}>Thử lại</button>
          </div>
        ) : <p role="status">Đang tải phòng chiếu…</p>}
      </main>
    )
  }

  const view = selectedView ?? (room.status === 'CLOSED' ? 'leaderboard' : 'progress')
  const finished = room.participants.filter(({ status }) => status === 'COMPLETED').length
  const responded = room.participants.filter(({ answeredCount }) => answeredCount > 0)
  const entries = responded.length === 0 ? [] : teamRoom
    ? (team.data ?? []).slice(0, TOP_COUNT).map(({ rank, teamName, score }) => ({ rank, name: teamName, score }))
    : responded.sort((a, b) => b.score - a.score).slice(0, TOP_COUNT)
      .map(({ participantId, score }, index) => ({ rank: index + 1, name: roomDisplayName(participantId), score }))
  const stale = detail.isRefetchError || detail.fetchStatus === 'paused' || (view === 'leaderboard' && (team.isError || team.fetchStatus === 'paused'))

  return (
    <main className="min-h-dvh bg-slate-950 px-5 py-6 text-white sm:px-10">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 border-b border-slate-700 pb-5">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-extrabold sm:text-4xl">{room.gameTitle}</h1>
          <p className="mt-2 text-lg text-slate-300" role="status">{statusText[room.status]}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Màn chiếu" className="flex flex-wrap gap-2">
            {([{ value: 'progress', label: 'Tiến độ' }, { value: 'leaderboard', label: 'Bảng xếp hạng' }] as const).map(({ value, label }) => (
              <button key={value} type="button" aria-pressed={value === view} onClick={() => setSelectedView(value)}
                className="min-h-12 rounded-xl border border-slate-600 px-5 text-lg font-bold aria-pressed:border-amber-400 aria-pressed:bg-amber-300 aria-pressed:text-slate-950">
                {label}
              </button>
            ))}
          </div>
          <button type="button" onClick={fullscreen.toggle} className="min-h-12 rounded-xl border border-slate-600 px-4 font-bold">
            {fullscreen.active ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
          </button>
        </div>
      </header>

      {stale ? (
        <div role="alert" className="mx-auto mt-4 flex max-w-6xl flex-wrap items-center gap-3 rounded-xl bg-amber-900 px-4 py-2">
          <p>Chưa cập nhật được. Đang giữ dữ liệu gần nhất.</p>
          <button type="button" onClick={refresh} className="min-h-11 px-2 font-bold underline">Thử lại</button>
        </div>
      ) : null}

      <div className="mx-auto flex max-w-6xl justify-center py-8 sm:py-12">
        {view === 'leaderboard' ? (
          teamRoom && status !== 'WAITING' && !team.data ? (
            <p role="status" className="text-2xl">{team.isError || team.fetchStatus === 'paused' ? 'Chưa có dữ liệu xếp hạng đội.' : 'Đang tải bảng xếp hạng đội…'}</p>
          ) : <LeaderboardDisplayView entries={entries} team={teamRoom} />
        ) : room.status === 'WAITING' ? (
          <WaitingRoomView shareCode={room.accessCode} joinUrl={`${window.location.origin}${roomJoinPath(room.accessCode, room.joinUrl)}`} participantCount={room.participants.length} />
        ) : (
          <section className="w-full space-y-6" aria-labelledby="live-progress-title">
            <h2 id="live-progress-title" className="text-3xl font-extrabold sm:text-4xl">Tiến độ cả lớp</h2>
            <dl className="grid gap-4 sm:grid-cols-3">
              {[{ label: 'Đã tham gia', count: room.participants.length }, { label: 'Đã có lượt trả lời', count: responded.length }, { label: 'Đã hoàn thành', count: finished }].map(({ label, count }) => (
                <div key={label} className="flex flex-col rounded-2xl border border-slate-700 bg-slate-900 p-5 sm:p-8">
                  <dt className="text-lg font-bold text-slate-300 sm:text-xl">{label}</dt>
                  <dd className="mt-4 text-5xl font-extrabold tabular-nums text-amber-300 sm:text-7xl">{count}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </main>
  )
}

export function PresentationScreen() {
  const { sessionId = '' } = useParams()
  return <RoomPresentation key={sessionId} sessionId={sessionId} />
}

export default PresentationScreen
