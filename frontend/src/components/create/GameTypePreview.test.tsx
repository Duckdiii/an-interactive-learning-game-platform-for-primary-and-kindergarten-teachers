import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { GAME_TYPE_VALUES } from '../../constants/labels'
import { viText } from '../../constants/viText'
import GameTypePreview from './GameTypePreview'
import { getPreviewSample } from './previewSamples'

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
  it.each(GAME_TYPE_VALUES)('kiểu chơi chuẩn %s đều có câu mẫu và dựng LivePreviewPanel đồng nhất', async (type) => {
    preview.broken = false
    const sample = getPreviewSample(type)
    expect(sample).toBeDefined()

    render(<GameTypePreview gameType={type} label={type} subject="MATH" />)
    expect(await screen.findByTestId('live-preview')).toHaveTextContent(type)
    expect(screen.getByText(sample!.howToPlay)).toBeInTheDocument()
    expect(screen.getByText(text.previewSampleNote)).toBeInTheDocument()
    expect(screen.queryByTestId('cover')).not.toBeInTheDocument()
  })

  it('kiểu chơi CUSTOM hiển thị thẻ mô tả game tự do rõ ràng, không hiện hình sơ đồ mơ hồ', () => {
    render(<GameTypePreview gameType="CUSTOM" label="Game vận động tự do" subject="MATH" />)
    expect(screen.getByTestId('custom-game-preview')).toBeInTheDocument()
    expect(screen.getByText(text.customPreviewTitle)).toBeInTheDocument()
    expect(screen.getByText(text.customPreviewNote)).toBeInTheDocument()
    expect(screen.queryByTestId('live-preview')).not.toBeInTheDocument()
    expect(screen.queryByTestId('cover')).not.toBeInTheDocument()
  })

  it('kiểu chơi lạ chưa hỗ trợ thì rơi về hình bìa dự phòng', () => {
    render(<GameTypePreview gameType="UNKNOWN_FUTURE_TYPE" label="Kiểu mới" subject="" />)
    expect(screen.getByTestId('cover')).toBeInTheDocument()
    expect(screen.getByText(text.previewCoverNote)).toBeInTheDocument()
  })

  it('bản chơi thử lỗi thì quay về hình minh họa dự phòng, không làm sập trang', async () => {
    preview.broken = true
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<GameTypePreview gameType="QUIZ" label="Trắc nghiệm" subject="" />)
    expect(await screen.findByTestId('cover')).toBeInTheDocument()
    expect(screen.getByRole('figure', { name: 'Chơi thử: Trắc nghiệm' })).toBeInTheDocument()
  })
})
