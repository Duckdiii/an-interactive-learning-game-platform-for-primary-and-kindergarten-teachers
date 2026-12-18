import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test/renderWithApp'
import type { GameResponse } from '../../types/game-response.types'
import LiveRoomHost from './LiveRoomHost'

const mocks = vi.hoisted(() => ({
  useClassrooms: vi.fn(),
  findOpenLiveRoom: vi.fn(),
  getLiveRoom: vi.fn(),
  controlLiveRoom: vi.fn(),
  getLiveTeamLeaderboard: vi.fn(),
  openLiveRoom: vi.fn(),
  findLiveRoom: vi.fn(),
  assignLiveTeam: vi.fn(),
}))

vi.mock('../../hooks/useClassrooms', () => ({ useClassrooms: mocks.useClassrooms }))
vi.mock('./liveRoomApi', async (original) => ({
  ...(await original<typeof import('./liveRoomApi')>()),
  findOpenLiveRoom: mocks.findOpenLiveRoom,
  getLiveRoom: mocks.getLiveRoom,
  controlLiveRoom: mocks.controlLiveRoom,
  getLiveTeamLeaderboard: mocks.getLiveTeamLeaderboard,
  openLiveRoom: mocks.openLiveRoom,
  findLiveRoom: mocks.findLiveRoom,
  assignLiveTeam: mocks.assignLiveTeam,
}))

const GAME = {
  gameId: 'g1',
  gameType: 'QUIZ',
  metadata: { title: 'Đếm số', subject: 'MATH', gradeLevel: 'GRADE_1', topic: 'Đếm' },
  questions: [],
} as unknown as GameResponse

describe('LiveRoomHost (NFR-02 xóa biệt danh khi đóng phòng)', () => {
  beforeEach(() => {
    mocks.useClassrooms.mockReset().mockReturnValue({ data: [], isPending: false, isError: false, refetch: vi.fn() })
    mocks.findOpenLiveRoom.mockReset().mockResolvedValue({
      sessionId: 's1', accessCode: '123456', status: 'ACTIVE', sessionType: 'SOLO',
    })
    mocks.getLiveRoom.mockReset().mockResolvedValue({
      sessionId: 's1',
      accessCode: '123456',
      status: 'ACTIVE',
      sessionType: 'SOLO',
      gameTitle: 'Đếm số',
      participants: [{ participantId: 'p1', nickname: 'Ong Vàng', status: 'PLAYING', score: 90, answeredCount: 2, teamId: null }],
      teams: [],
    })
    mocks.controlLiveRoom.mockReset().mockResolvedValue({ status: 'CLOSED' })
    mocks.getLiveTeamLeaderboard.mockReset().mockResolvedValue([])
  })

  it('ẩn biệt danh học sinh ngay khi đóng phòng và giữ nút Xem kết quả', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <Routes><Route path="/rooms/host/g1" element={<LiveRoomHost game={GAME} />} /></Routes>,
      '/rooms/host/g1',
    )

    expect(await screen.findByText(/Ong Vàng/)).toBeInTheDocument()

    mocks.getLiveRoom.mockResolvedValue({
      sessionId: 's1',
      accessCode: '123456',
      status: 'CLOSED',
      sessionType: 'SOLO',
      gameTitle: 'Đếm số',
      participants: [{ participantId: 'p1', nickname: null, status: 'ENDED', score: 90, answeredCount: 2, teamId: null }],
      teams: [],
    })

    await user.click(screen.getByRole('button', { name: 'Kết thúc phòng' }))

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Phòng đã kết thúc'))
    expect(screen.queryByText(/Ong Vàng/)).not.toBeInTheDocument()
    expect(screen.getByText(/Đã đóng phòng và tự động xóa biệt danh của 1 học sinh/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem kết quả' })).toBeInTheDocument()
  })
})

describe('LiveRoomHost: mở phòng từ màn cấu hình', () => {
  beforeEach(() => {
    mocks.useClassrooms.mockReset().mockReturnValue({ data: [], isPending: false, isError: false, refetch: vi.fn() })
    mocks.findOpenLiveRoom.mockReset().mockResolvedValue(null)
  })
  const open = async (mode: 'TEAM' | 'DUEL') => {
    mocks.openLiveRoom.mockReset().mockResolvedValue({ sessionId: 's9', accessCode: '123456', status: 'WAITING', sessionType: mode })
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/rooms/host/g1" element={<LiveRoomHost game={GAME} />} />
        <Route path="/presentation/:sessionId" element={<p>màn chờ có mã QR</p>} />
      </Routes>,
      '/rooms/host/g1',
    )
    const button = await screen.findByRole('button', { name: 'Mở phòng' })
    await waitFor(() => expect(button).toBeEnabled())
    // Gõ số tối đa trước khi đổi chế độ: đội và đối kháng không được gửi số này.
    await user.type(screen.getByLabelText('Số học sinh tối đa (không bắt buộc)'), '30')
    await user.selectOptions(screen.getByLabelText('Chế độ chơi'), mode)
    await user.click(button)
    expect(await screen.findByText('màn chờ có mã QR')).toBeInTheDocument()
  }

  it('chơi nhóm: gửi đội con vật cho bé tự chọn rồi chiếu mã QR', async () => {
    await open('TEAM')
    expect(mocks.openLiveRoom).toHaveBeenCalledWith('g1', expect.objectContaining({
      sessionType: 'TEAM', groupingStrategy: 'FREE_CHOICE',
      teams: [expect.objectContaining({ teamName: 'Đội Thỏ' }), expect.objectContaining({ teamName: 'Đội Gấu Trúc' })],
    }))
  })

  it('đối kháng: không gửi số tối đa', async () => {
    await open('DUEL')
    expect(mocks.openLiveRoom).toHaveBeenCalledWith('g1', { sessionType: 'DUEL', classroomId: undefined })
    expect(mocks.openLiveRoom.mock.calls[0][1]).not.toHaveProperty('maxParticipants')
  })
})
