import { Link, useParams } from 'react-router-dom'
import { viText } from '../../constants/viText'
import { useGame } from '../../hooks/useGame'
import { usePageTitle } from '../../hooks/usePageTitle'
import { ROUTES } from '../../routes/paths'
import { isCpfGameResponse } from '../../types/game-response.types'
import PlayerLoading from '../components/PlayerLoading'
import { PROFILES } from '../profile/profiles'
import { getPlayableRenderer } from '../renderers'
import LiveRoomHost from '../room/LiveRoomHost'
import { usePlayerRootStyle } from '../theme/usePlayerRootStyle'


function Message({ title }: { title: string }) {
  usePlayerRootStyle(PROFILES.hocSinh)

  return (
    <main className="grid min-h-dvh place-items-center bg-play-night p-8 text-center text-white">
      <div className="space-y-6">
        <h1 className="text-4xl font-extrabold">{title}</h1>
        <Link to={ROUTES.workspace} className="inline-flex min-h-14 items-center text-xl font-bold underline">
          {viText.present.backToShelf}
        </Link>
      </div>
    </main>
  )
}

/** Tab tivi của phòng thi đấu. Chỉ giáo viên mở được, đáp án ở lại tab này. */
export default function RoomHostPage() {
  usePageTitle(viText.room.host.title)
  const { gameId = '' } = useParams()
  const query = useGame(gameId)

  if (query.isPending) return <PlayerLoading />
  if (!query.data) return <Message title={viText.present.notFound} />
  if (isCpfGameResponse(query.data) || !getPlayableRenderer(query.data.gameType)) return <Message title={viText.editor.publish.cards.room.unsupported} />

  if (query.data.gameType === 'ODD_ONE_OUT' && query.data.mode !== 'IMAGE') {
    return <Message title={viText.editor.publish.cards.room.unsupported} />
  }
  return <LiveRoomHost key={query.data.gameId} game={query.data} />
}
