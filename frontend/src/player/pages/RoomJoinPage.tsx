import { useLocation, useParams } from 'react-router-dom'
import { rosterAccessFromLocation } from '../../routes/paths'
import { viText } from '../../constants/viText'
import { usePageTitle } from '../../hooks/usePageTitle'
import LiveRoomJoin from '../room/LiveRoomJoin'

/** Vào phòng bằng PIN: tra phòng, đặt biệt danh, rồi chơi theo lệnh của cô. */
export default function RoomJoinPage() {
  const { pin = '' } = useParams()
  const rosterAccess = rosterAccessFromLocation(useLocation().hash)
  usePageTitle(viText.player.join.pageTitle)

  return <LiveRoomJoin key={pin + ':' + (rosterAccess ?? '')} pin={pin} rosterAccess={rosterAccess} />
}
