import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test/renderWithApp'
import LiveRoomJoin from './LiveRoomJoin'

const api = vi.hoisted(() => ({ findLiveRoom: vi.fn(), joinLiveRoom: vi.fn(), getLiveResult: vi.fn() }))

vi.mock('./liveRoomApi', async (original) => ({ ...(await original<typeof import('./liveRoomApi')>()), ...api }))
vi.mock('../api/realPlayerApi', async (original) => ({
  ...(await original<typeof import('../api/realPlayerApi')>()),
  RealPlayerApi: class {
    getGameForStudent = async () => ({ gameType: 'QUIZ', metadata: { title: 'Đếm số', subject: 'MATH', gradeLevel: 'GRADE_1' }, questions: [] })
  },
}))
// Sân chơi giả: vào là nộp xong ngay.
vi.mock('../play/PlayController', () => ({
  default: function Finished({ onFinished }: { onFinished?: () => void }) {
    useEffect(() => onFinished?.(), [onFinished])
    return <p>màn kết quả của bé</p>
  },
}))

const ROOM = { sessionId: 's1', gameTitle: 'Đếm số', sessionType: 'SOLO', status: 'ACTIVE', groupingStrategy: null, teams: [] }

it('phòng đóng sau khi bé đã làm xong thì màn kết quả vẫn còn', async () => {
  sessionStorage.clear()
  api.findLiveRoom.mockResolvedValue(ROOM)
  api.joinLiveRoom.mockResolvedValue({ sessionId: 's1', participantId: 'p1', nickname: 'Ong Vàng', team: null })
  api.getLiveResult.mockResolvedValue({ score: 10, correctCount: 1, answeredCount: 1, totalQuestions: 1 })
  const user = userEvent.setup()
  renderWithProviders(<Routes><Route path="/join/:pin" element={<LiveRoomJoin pin="482913" />} /></Routes>, '/join/482913')
  await user.type(await screen.findByLabelText('Biệt danh'), 'Ong Vàng')
  await user.click(screen.getByRole('button', { name: 'Vào phòng' }))
  await user.click(await screen.findByRole('button', { name: 'Vào chơi' }))
  await screen.findByText('màn kết quả của bé')

  api.findLiveRoom.mockResolvedValue({ ...ROOM, status: 'CLOSED' })
  window.dispatchEvent(new Event('online'))

  await vi.waitFor(() => expect(api.findLiveRoom.mock.results.length).toBeGreaterThan(2))
  await new Promise((resolve) => setTimeout(resolve, 100))
  expect(screen.getByText('màn kết quả của bé')).toBeInTheDocument()
})
