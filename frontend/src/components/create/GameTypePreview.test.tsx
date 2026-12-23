import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { GAME_TYPE_VALUES } from '../../constants/labels'
import { viText } from '../../constants/viText'
import type { QuestionDsl } from '../../types/game-dsl.types'
import GameTypePreview from './GameTypePreview'
import { getPreviewSample } from './previewSamples'

const preview = vi.hoisted(() => ({ broken: false }))

vi.mock('../editor/preview/LivePreviewPanel', () => ({
  default: ({
    gameType,
    currentQuestion,
    heading,
    badge,
    subtitle,
  }: {
    gameType: string
    currentQuestion?: QuestionDsl | null
    heading?: string
    badge?: string
    subtitle?: string
  }) => {
    if (preview.broken) throw new Error('canvas hỏng')
    return (
      <div data-testid="live-preview" data-question-id={currentQuestion?.id ?? ''}>
        <span>{gameType}</span>
        {heading ? <span data-testid="preview-heading">{heading}</span> : null}
        {badge ? <span data-testid="preview-badge">{badge}</span> : null}
        {subtitle ? <span data-testid="preview-subtitle">{subtitle}</span> : null}
      </div>
    )
  },
}))
vi.mock('../ui/GameTypeCover', () => ({ default: () => <div data-testid="cover" /> }))

const text = viText.chat.card

describe('GameTypePreview', () => {
  it.each(GAME_TYPE_VALUES)('kiểu chơi chuẩn %s đều có câu mẫu theo môn và gắn nhãn ví dụ minh họa ở đầu khung', async (type) => {
    preview.broken = false
    const sample = getPreviewSample(type, 'MATH')
    expect(sample).toBeDefined()
    expect(sample?.question.id).toContain('sample-math-')

    render(<GameTypePreview gameType={type} label={type} subject="MATH" />)
    const node = await screen.findByTestId('live-preview')
    expect(node).toHaveTextContent(type)
    expect(node).toHaveAttribute('data-question-id', sample!.question.id)
    expect(screen.getByTestId('preview-heading')).toHaveTextContent(text.previewSampleHeading)
    expect(screen.getByTestId('preview-badge')).toHaveTextContent(text.previewSampleBadge)
    expect(screen.getByTestId('preview-subtitle')).toHaveTextContent(text.previewSampleNote)
    expect(screen.getByText(sample!.howToPlay)).toBeInTheDocument()
    expect(screen.queryByTestId('cover')).not.toBeInTheDocument()
  })

  it('đổi câu mẫu tương ứng theo 3 môn Toán, Tiếng Việt và Tiếng Anh', async () => {
    preview.broken = false
    const { rerender } = render(<GameTypePreview gameType="QUIZ" label="Trắc nghiệm" subject="MATH" />)
    expect(await screen.findByTestId('live-preview')).toHaveAttribute('data-question-id', 'sample-math-quiz')
    expect(getPreviewSample('QUIZ', 'MATH')?.question.id).toBe('sample-math-quiz')

    rerender(<GameTypePreview gameType="QUIZ" label="Trắc nghiệm" subject="VIETNAMESE" />)
    expect(await screen.findByTestId('live-preview')).toHaveAttribute('data-question-id', 'sample-vi-quiz')

    rerender(<GameTypePreview gameType="QUIZ" label="Trắc nghiệm" subject="ENGLISH" />)
    expect(await screen.findByTestId('live-preview')).toHaveAttribute('data-question-id', 'sample-en-quiz')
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
    expect(screen.getByRole('figure', { name: `${text.previewTitle}: Trắc nghiệm` })).toBeInTheDocument()
  })
})
