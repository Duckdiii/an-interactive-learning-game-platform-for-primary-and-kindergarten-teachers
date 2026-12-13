import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test/renderWithApp'
import LiveRoomJoin from './LiveRoomJoin'
import { roomDisplayName } from './roomDisplayName'

const api = vi.hoisted(() => ({ findLiveRoom: vi.fn(), joinLiveRoom: vi.fn(), changeLiveTeam: vi.fn(), getLiveResult: vi.fn() }))

vi.mock('./liveRoomApi', async (original) => ({ ...(await original<typeof import('./liveRoomApi')>()), ...api }))

const ROOM = { sessionId: 's1', gameTitle: 'Đếm số', sessionType: 'SOLO', status: 'WAITING', groupingStrategy: null, teams: [] }
const JOINED = { sessionId: 's1', participantId: 'p1', nickname: 'Ong Vàng', team: null }

const open = (rosterAccess?: string) => renderWithProviders(
  <Routes><Route path="/join/:pin" element={<LiveRoomJoin pin="482913" rosterAccess={rosterAccess} />} /></Routes>,
  '/join/482913',
)

async function submitNickname() {
  const user = userEvent.setup()

  await user.type(await screen.findByLabelText('Biệt danh'), 'Ong Vàng')
  await user.click(screen.getByRole('button', { name: 'Vào phòng' }))

  return user
}

beforeEach(() => {
  sessionStorage.clear()
  api.findLiveRoom.mockReset().mockResolvedValue(ROOM)
  api.joinLiveRoom.mockReset()
  api.changeLiveTeam.mockReset().mockResolvedValue(undefined)
  api.getLiveResult.mockReset()
})
afterEach(() => sessionStorage.clear())

describe('LiveRoomJoin', () => {
  it('đặt biệt danh rồi vào phòng theo PIN: gọi API đúng và chuyển sang màn chờ', async () => {
    api.joinLiveRoom.mockResolvedValue(JOINED)
    open()
    await submitNickname()

    expect(await screen.findByText('Đang đợi giáo viên bắt đầu')).toBeInTheDocument()
    expect(screen.getByText(roomDisplayName('p1'))).toBeInTheDocument()
    expect(api.findLiveRoom).toHaveBeenCalledWith('482913')
    expect(api.joinLiveRoom).toHaveBeenCalledWith('s1', { nickname: 'Ong Vàng' }, undefined)
  })

  it('không có phòng: báo không tìm thấy, không treo ở màn tải', async () => {
    api.findLiveRoom.mockResolvedValue(null)
    open()

    expect(await screen.findByText(/Không tìm thấy phòng/)).toBeInTheDocument()
    expect(screen.queryByText('Đang tìm phòng…')).toBeNull()
  })

  it('tra phòng bị lỗi: báo lỗi và nút "Thử lại" tra lại', async () => {
    api.findLiveRoom.mockRejectedValueOnce(new Error('hỏng'))
    const user = userEvent.setup()
    open()

    expect(await screen.findByText(/Chưa tải được phòng/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Thử lại' }))

    expect(await screen.findByLabelText('Biệt danh')).toBeInTheDocument()
  })

  it('vào phòng bị từ chối: hiện câu báo lỗi và giữ nguyên biểu mẫu', async () => {
    api.joinLiveRoom.mockRejectedValue(new Error('hỏng'))
    open()
    await submitNickname()

    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa vào được phòng. Hãy thử lại.')
    expect(screen.getByRole('button', { name: 'Vào phòng' })).toBeInTheDocument()
  })

  it('bấm đúp chỉ vào phòng một lần', async () => {
    api.joinLiveRoom.mockImplementation(() => new Promise(() => undefined))
    open()
    const user = await submitNickname()

    await user.click(screen.getByRole('button', { name: 'Vào phòng' }))

    expect(api.joinLiveRoom).toHaveBeenCalledTimes(1)
  })

  it('PIN của phòng có danh sách chỉ hướng dẫn mở lời mời, không cho nhập tên', async () => {
    api.findLiveRoom.mockResolvedValue({ ...ROOM, rosterRequired: true, students: [] })
    open()

    expect(await screen.findByText(/Hãy quét mã QR hoặc mở đường dẫn do giáo viên/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Chọn tên của em')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Biệt danh')).not.toBeInTheDocument()
    expect(api.joinLiveRoom).not.toHaveBeenCalled()
  })

  it('phòng có danh sách lớp: gửi khóa mời khi tra và khi chọn tên', async () => {
    api.findLiveRoom.mockResolvedValue({ ...ROOM, students: [
      { studentId: 'a', displayName: 'An', taken: false },
      { studentId: 'b', displayName: 'Bình', taken: true },
    ] })
    api.joinLiveRoom.mockResolvedValue(JOINED)
    const user = userEvent.setup()
    const access = 'a'.repeat(64)
    open(access)
    expect(await screen.findByLabelText('Chọn tên của em')).toBeInTheDocument()
    expect(api.findLiveRoom).toHaveBeenCalledWith('482913', access)

    await user.selectOptions(await screen.findByLabelText('Chọn tên của em'), 'a')
    expect(screen.getByRole('option', { name: 'Bình (đã vào)' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Vào phòng' }))

    await waitFor(() => expect(api.joinLiveRoom).toHaveBeenCalledWith('s1', { studentId: 'a' }, undefined, access))
  })

  it('phòng đội tự chọn: phải chọn đội mới vào được, rồi gửi kèm mã đội', async () => {
    api.findLiveRoom.mockResolvedValue({ ...ROOM, sessionType: 'TEAM', groupingStrategy: 'FREE_CHOICE', teams: [{ teamId: 't1', teamName: 'Đội Sao', memberCount: 0 }] })
    api.joinLiveRoom.mockResolvedValue(JOINED)
    const user = userEvent.setup()
    open()

    await user.type(await screen.findByLabelText('Biệt danh'), 'Ong')
    expect(screen.getByRole('button', { name: 'Vào phòng' })).toBeDisabled()
    await user.selectOptions(screen.getByLabelText('Chọn đội'), 't1')
    await user.click(screen.getByRole('button', { name: 'Vào phòng' }))

    await waitFor(() => expect(api.joinLiveRoom).toHaveBeenCalledWith('s1', { nickname: 'Ong' }, 't1'))
  })

  it('đã vào phòng, phòng tạm dừng: nhắc đợi giáo viên', async () => {
    sessionStorage.setItem('player:session:ROOM:482913', JSON.stringify({ sessionId: 's1', participantId: 'p1', nickname: 'Ong Vàng' }))
    api.findLiveRoom.mockResolvedValue({ ...ROOM, status: 'PAUSED' })
    open()

    expect(await screen.findByText('Phòng đang tạm dừng. Hãy đợi giáo viên tiếp tục.')).toBeInTheDocument()
  })

  it('phòng đã đóng: báo kết thúc, hiện điểm của em và tự xóa biệt danh trong sessionStorage (NFR-02)', async () => {
    sessionStorage.setItem('player:session:ROOM:482913', JSON.stringify({ sessionId: 's1', participantId: 'p1', nickname: 'Ong Vàng' }))
    api.findLiveRoom.mockResolvedValue({ ...ROOM, status: 'CLOSED' })
    api.getLiveResult.mockResolvedValue({ score: 120, correctCount: 2, answeredCount: 3, totalQuestions: 5 })
    open()

    expect(await screen.findByText('Phòng chơi đã kết thúc.')).toBeInTheDocument()
    expect(await screen.findByText('120 điểm · 3/5 câu đã trả lời')).toBeInTheDocument()
    await waitFor(() => expect(sessionStorage.getItem('player:session:ROOM:482913')).toBeNull())
  })
})
