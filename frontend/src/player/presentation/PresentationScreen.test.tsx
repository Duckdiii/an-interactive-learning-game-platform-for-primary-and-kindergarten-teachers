import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { roomDisplayName } from '../room/roomDisplayName'
import type { getLiveRoom } from '../room/liveRoomApi'
import { PresentationScreen } from './PresentationScreen'
import type { LiveArenaHandlers } from './presentationTypes'

const mocks = vi.hoisted(() => ({ getRoom: vi.fn(), getTeams: vi.fn(), socket: vi.fn() }))
vi.mock('../room/liveRoomApi', () => ({ getLiveRoom: mocks.getRoom, getLiveTeamLeaderboard: mocks.getTeams }))
vi.mock('../../hooks/useLiveArenaSocket', () => ({ useLiveArenaSocket: mocks.socket }))

type Room = Awaited<ReturnType<typeof getLiveRoom>>
const participants = Array.from({ length: 6 }, (_, index) => ({
  participantId: `p${index + 1}`, nickname: `Tên học sinh ${index + 1}`, status: 'PLAYING',
  score: index > 1 ? (index + 1) * 10 : 0, answeredCount: index === 0 ? 0 : 1, teamId: null,
}))
const room: Room = { gameTitle: 'Đếm số', sessionId: 's1', accessCode: '482913', sessionType: 'SOLO', status: 'ACTIVE', participants, teams: [] }

function openRoom() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}>
    <MemoryRouter initialEntries={['/presentation/s1']}>
      <Routes><Route path="/presentation/:sessionId" element={<PresentationScreen />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>)
  return userEvent.setup()
}

const notify = (receive: (handlers: LiveArenaHandlers) => void) => act(() => receive(mocks.socket.mock.lastCall![1]))

describe('màn chiếu phòng đang mở', () => {
  beforeEach(() => {
    mocks.getRoom.mockReset().mockResolvedValue(room)
    mocks.getTeams.mockReset()
    mocks.socket.mockClear()
  })

  it('phòng chờ lấy mã PIN từ phiên và chỉ hiện số lượng tham gia', async () => {
    mocks.getRoom.mockResolvedValue({ ...room, status: 'WAITING' })
    openRoom()
    expect(await screen.findByTestId('pin-display')).toHaveTextContent('482913')
    expect(screen.getByText('6')).toBeInTheDocument()
    expect(screen.queryByText('Tên học sinh 1')).toBeNull()
    expect(mocks.getTeams).not.toHaveBeenCalled()
  })

  it('đổi màn cục bộ, giới hạn 5 mã ẩn danh và cập nhật điểm khi nhận sự kiện', async () => {
    const user = openRoom()
    expect(await screen.findByRole('heading', { name: 'Tiến độ cả lớp' })).toBeInTheDocument()
    expect(screen.getByText('Đã có lượt trả lời').parentElement).toHaveTextContent('5')
    const standings = screen.getByRole('button', { name: 'Bảng xếp hạng' })
    await user.click(standings)
    expect(standings).toHaveAttribute('aria-pressed', 'true')
    const rows = within(screen.getByRole('list', { name: 'Xếp hạng cá nhân' }))
    expect(rows.getAllByRole('listitem')).toHaveLength(5)
    expect(rows.getAllByRole('listitem')[0]).toHaveTextContent(roomDisplayName('p6'))
    expect(rows.getByText(roomDisplayName('p2'))).toBeInTheDocument()
    expect(rows.queryByText(roomDisplayName('p1'))).toBeNull()
    expect(screen.queryByText(/Tên học sinh/)).toBeNull()
    expect(mocks.getRoom).toHaveBeenCalledTimes(1)

    mocks.getRoom.mockResolvedValue({ ...room, participants: [{ ...participants[0], score: 99, answeredCount: 1 }, ...participants.slice(1)] })
    notify((handlers) => handlers.onLeaderboard?.({ entries: [{ rank: 1, name: 'Tên riêng gửi từ socket', score: 999 }] }))
    await waitFor(() => expect(rows.getAllByRole('listitem')[0]).toHaveTextContent(roomDisplayName('p1')))
    expect(screen.getByText('99')).toBeInTheDocument()
    expect(screen.queryByText('Tên riêng gửi từ socket')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Tiến độ' }))
    expect(screen.getByText('Đã có lượt trả lời').parentElement).toHaveTextContent('6')
    expect(mocks.getRoom).toHaveBeenCalledTimes(2)
  })

  it('giữ dữ liệu khi lỗi rồi cập nhật trạng thái và điểm đội khi nối lại', async () => {
    mocks.getRoom.mockResolvedValue({ ...room, sessionType: 'TEAM' })
    mocks.getTeams.mockResolvedValue([{ rank: 1, teamId: 't1', teamName: 'Đội 1', score: 12.5, memberCount: 2 }])
    const user = openRoom()
    await user.click(await screen.findByRole('button', { name: 'Bảng xếp hạng' }))
    expect(await screen.findByText('12,5')).toBeInTheDocument()

    mocks.getRoom.mockRejectedValueOnce(new Error('offline'))
    notify((handlers) => handlers.onStateChange?.({ phase: 'QUESTION' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Đang giữ dữ liệu gần nhất')
    expect(screen.getByText('12,5')).toBeInTheDocument()

    mocks.getRoom.mockResolvedValue({ ...room, sessionType: 'TEAM', status: 'CLOSED' })
    mocks.getTeams.mockImplementation(async () => { throw new Error('still offline') })
    notify((handlers) => handlers.onReconnect?.())
    expect(await screen.findByText('Phòng đã kết thúc')).toBeInTheDocument()
    expect(screen.getByText('12,5')).toBeInTheDocument()

    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument())
    mocks.getTeams.mockResolvedValue([{ rank: 1, teamId: 't2', teamName: 'Đội 2', score: 25, memberCount: 2 }])
    await user.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('Đội 2')).toBeInTheDocument()
    expect(screen.getByText('25')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('không mở socket hay công bố dữ liệu nếu không tải được phiên', async () => {
    mocks.getRoom.mockRejectedValueOnce(new Error('forbidden'))
    const user = openRoom()
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa tải được phòng chiếu')
    expect(mocks.socket.mock.calls.every(([id]) => id === '')).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByRole('heading', { name: 'Tiến độ cả lớp' })).toBeInTheDocument()
  })
})
