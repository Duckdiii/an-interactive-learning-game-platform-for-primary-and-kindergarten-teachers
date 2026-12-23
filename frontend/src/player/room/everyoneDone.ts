import type { LiveRoomDetail } from './liveRoomApi'

/** Phòng đang chơi mà mọi bạn đã nộp xong: không còn gì để làm, đóng được. */
export const everyoneDone = (room: Pick<LiveRoomDetail, 'status' | 'participants'>) =>
  room.status === 'ACTIVE' && room.participants.length > 0 && room.participants.every(({ status }) => status === 'COMPLETED')
