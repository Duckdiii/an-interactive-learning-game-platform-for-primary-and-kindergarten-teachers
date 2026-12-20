import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { GAME_TYPE_VALUES } from '../../../constants/labels'
import { getPreviewSample } from '../../create/previewSamples'
import LivePreviewPanel from './LivePreviewPanel'

vi.mock('./PreviewScene', () => ({
  default: ({ gameType }: { gameType: string }) => <div data-testid="preview-scene">{gameType}</div>,
}))

describe('LivePreviewPanel', () => {
  it.each(GAME_TYPE_VALUES)('dựng PreviewScene đồng nhất cho kiểu chơi %s', (gameType) => {
    const sample = getPreviewSample(gameType)
    render(<LivePreviewPanel gameType={gameType} currentQuestion={sample?.question} subject="MATH" />)
    expect(screen.getByTestId('live-preview-panel')).toBeInTheDocument()
    expect(screen.getByText(/Xem trước – học sinh sẽ thấy như thế này/i)).toBeInTheDocument()
    expect(screen.getByTestId('preview-scene')).toHaveTextContent(gameType)
  })

  it('hỗ trợ tùy chỉnh tiêu đề, huy hiệu và chú thích đầu khung cho mẫu minh họa', () => {
    const sample = getPreviewSample('QUIZ', 'MATH')
    render(
      <LivePreviewPanel
        gameType="QUIZ"
        currentQuestion={sample?.question}
        subject="MATH"
        heading="Ví dụ minh họa cách chơi"
        badge="Mẫu thử · chưa phải bài của cô"
        subtitle="Nội dung dưới đây chỉ minh họa cách tương tác."
      />,
    )
    expect(screen.getByText('Ví dụ minh họa cách chơi')).toBeInTheDocument()
    expect(screen.getByText('Mẫu thử · chưa phải bài của cô')).toBeInTheDocument()
    expect(screen.getByText('Nội dung dưới đây chỉ minh họa cách tương tác.')).toBeInTheDocument()
  })

  it('hiển thị thông báo chưa hỗ trợ khi gameType không tồn tại trong bộ renderer', () => {
    render(<LivePreviewPanel gameType="UNKNOWN_TYPE" currentQuestion={{ id: 'q1' } as never} />)
    expect(screen.getByTestId('preview-unsupported')).toBeInTheDocument()
    expect(screen.getByText(/Chưa hỗ trợ preview cho loại game này/i)).toBeInTheDocument()
  })

  it('hiển thị thông báo rỗng khi currentQuestion là null', () => {
    render(<LivePreviewPanel gameType="QUIZ" currentQuestion={null} />)
    expect(screen.getByTestId('preview-empty')).toBeInTheDocument()
    expect(screen.getByText(/Chưa có dữ liệu câu hỏi để xem trước/i)).toBeInTheDocument()
  })
})
