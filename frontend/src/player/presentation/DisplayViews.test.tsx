import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LeaderboardDisplayView } from './LeaderboardDisplayView'

describe('LeaderboardDisplayView', () => {
  it('hiển thị danh sách bảng xếp hạng top điểm', () => {
    const entries = [
      { rank: 1, name: 'Bé An', score: 100 },
      { rank: 2, name: 'Bé Bảo', score: 80 },
    ]

    render(<LeaderboardDisplayView entries={entries} />)

    expect(screen.getByRole('heading', { name: 'Xếp hạng cá nhân' })).toBeInTheDocument()
    expect(screen.getByText('Bé An')).toBeInTheDocument()
    expect(screen.getByText('100')).toBeInTheDocument()
    expect(screen.getByText('Bé Bảo')).toBeInTheDocument()
    expect(screen.getByText('80')).toBeInTheDocument()
  })

  it('hiển thị thông báo khi chưa có dữ liệu bảng điểm', () => {
    render(<LeaderboardDisplayView entries={[]} />)
    expect(screen.getByText('Chưa có điểm số nào được ghi nhận.')).toBeInTheDocument()
  })
})
