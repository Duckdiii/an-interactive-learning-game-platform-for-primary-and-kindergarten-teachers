import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RoomHostPage from './RoomHostPage'

const mocks = vi.hoisted(() => ({ useGame: vi.fn() }))

vi.mock('../../hooks/useGame', () => ({ useGame: mocks.useGame }))
vi.mock('../renderers', () => ({ getPlayableRenderer: (type: string) => (type === 'QUIZ' ? () => null : undefined) }))
vi.mock('../room/LiveRoomHost', () => ({ default: () => <p>Chọn lớp cho phòng thật</p> }))

const GAME = { gameId: 'g1', gameType: 'QUIZ', metadata: { title: 'Đếm', subject: 'MATH', gradeLevel: 'GRADE_1', topic: 'Đếm' }, questions: [{}] }

const open = () =>
  render(
    <MemoryRouter initialEntries={['/rooms/host/g1']}>
      <Routes>
        <Route path="/rooms/host/:gameId" element={<RoomHostPage />} />
      </Routes>
    </MemoryRouter>,
  )

beforeEach(() => {
  mocks.useGame.mockReset().mockReturnValue({ isPending: false, data: GAME })
})

describe('RoomHostPage', () => {
  it('cho chọn lớp trước khi mở phòng', () => {
    open()

    expect(screen.getByText('Chọn lớp cho phòng thật')).toBeInTheDocument()
  })

  it('loại game chưa có renderer: không mở phòng', () => {
    mocks.useGame.mockReturnValue({ isPending: false, data: { ...GAME, gameType: 'DRAG_DROP' } })
    open()

    expect(screen.getByRole('heading', { name: /Kiểu trò chơi này/ })).toBeInTheDocument()
    expect(screen.queryByText('Chọn lớp cho phòng thật')).not.toBeInTheDocument()
  })

  it('không tải được game: báo lỗi', () => {
    mocks.useGame.mockReturnValue({ isPending: false, data: undefined })
    open()

    expect(screen.getByRole('link')).toHaveAttribute('href', '/workspace')
  })
})
