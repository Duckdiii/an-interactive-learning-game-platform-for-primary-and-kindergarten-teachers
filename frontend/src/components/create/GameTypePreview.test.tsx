import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { viText } from '../../constants/viText'
import GameTypePreview from './GameTypePreview'

const preview = vi.hoisted(() => ({ broken: false }))

vi.mock('../editor/preview/LivePreviewPanel', () => ({
  default: ({ gameType }: { gameType: string }) => {
    if (preview.broken) throw new Error('canvas hỏng')
    return <div data-testid="live-preview">{gameType}</div>
  },
}))
vi.mock('../ui/GameTypeCover', () => ({ default: () => <div data-testid="cover" /> }))

const text = viText.chat.card

describe('GameTypePreview', () => {
  it('kiểu chơi có câu mẫu thì cho chơi thử câu mẫu', async () => {
    preview.broken = false
    render(<GameTypePreview gameType="QUIZ" label="Trắc nghiệm" subject="" />)
    expect(await screen.findByTestId('live-preview')).toHaveTextContent('QUIZ')
    expect(screen.getByText(text.previewSampleNote)).toBeInTheDocument()
    expect(screen.queryByTestId('cover')).not.toBeInTheDocument()
  })

  it('kiểu chơi chưa có câu mẫu thì hiện hình minh họa', () => {
    render(<GameTypePreview gameType="MEMORY_CARD" label="Lật thẻ" subject="" />)
    expect(screen.getByTestId('cover')).toBeInTheDocument()
    expect(screen.getByText(text.previewCoverNote)).toBeInTheDocument()
    expect(screen.queryByTestId('live-preview')).not.toBeInTheDocument()
  })

  it('bản chơi thử lỗi thì quay về hình minh họa, không làm sập trang', async () => {
    preview.broken = true
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<GameTypePreview gameType="QUIZ" label="Trắc nghiệm" subject="" />)
    expect(await screen.findByTestId('cover')).toBeInTheDocument()
    expect(screen.getByRole('figure', { name: 'Chơi thử: Trắc nghiệm' })).toBeInTheDocument()
  })
})
