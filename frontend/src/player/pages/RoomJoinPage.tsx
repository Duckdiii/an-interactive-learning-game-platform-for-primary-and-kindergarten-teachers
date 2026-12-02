import { useParams } from 'react-router-dom'
import { viText } from '../../constants/viText'
import { usePageTitle } from '../../hooks/usePageTitle'
import LiveRoomJoin from '../room/LiveRoomJoin'

/** Vào phòng bằng PIN: tra phòng, đặt biệt danh, rồi chơi theo lệnh của cô. */
export default function RoomJoinPage() {
  const { pin = '' } = useParams()
  usePageTitle(viText.player.join.pageTitle)

  return <LiveRoomJoin key={pin} pin={pin} />
}
