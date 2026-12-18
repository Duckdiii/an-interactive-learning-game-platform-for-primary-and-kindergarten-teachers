import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import DragDropRenderer from './DragDropRenderer'
import { CANVAS_FALLBACK_FONT_FAMILY } from '../common/useCanvasFont'
import { ThemeProvider } from '../../player/theme/ThemeContext'
import { THEMES } from '../../player/theme/themes'
import type { DragDropQuestion } from '../../types/game-dsl.types'
import { computeDragDropLayout } from './dragDropLayout'
import { schoolbagDragQuestion } from '../../utils/schoolbag'

vi.mock('react-konva', () => ({
  Stage: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Layer: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Group: ({
    children,
    onClick,
    onDragEnd,
  }: {
    children?: React.ReactNode
    onClick?: () => void
    onDragEnd?: (event: unknown) => void
  }) => <div onClick={onClick} onDragEnd={(event) => onDragEnd?.(event.nativeEvent.detail)}>{children}</div>,
  Rect: () => null,
  Text: ({ text }: { text?: string }) => <span>{text}</span>,
  Image: () => null,
}))

vi.mock('use-image', () => ({
  default: () => [undefined],
}))

vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}))

const measureMock = vi.hoisted(() => vi.fn((): number | null => 40))
vi.mock('../common/measureText', () => ({
  measureWrappedTextHeight: measureMock,
}))

const sampleQuestion: DragDropQuestion = {
  id: 'dd_1',
  timeLimitSeconds: 60,
  points: 20,
  audioText: 'Phân loại con vật',
  dropZones: [
    { id: 'water', label: 'Dưới nước' },
    { id: 'land', label: 'Trên cạn' },
  ],
  items: [
    { id: 'fish', text: 'Cá', targetZoneId: 'water' },
    { id: 'rabbit', text: 'Thỏ', targetZoneId: 'land' },
  ],
}

describe('DragDropRenderer Component', () => {
  it.each([true, false])('submits the supplies left on the table and grades the bag (%s)', (complete) => {
    const question = schoolbagDragQuestion(sampleQuestion, 1, 1)
    const onAnswered = vi.fn()
    render(<DragDropRenderer mode="preview" question={question} onAnswered={onAnswered} />)

    for (const name of complete ? ['Vở', 'Bút chì', 'Thước kẻ'] : ['Vở', 'Gấu bông']) {
      fireEvent.click(screen.getByRole('button', { name }))
      fireEvent.click(screen.getAllByRole('button', { name: 'Cặp sách' })[0])
    }
    expect(screen.queryByRole('button', { name: /^Vở$/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lấy Vở ra khỏi cặp' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Xong rồi!' }))

    expect(onAnswered).toHaveBeenCalledWith([
      { itemId: 'i1', zoneId: 'z1' },
      { itemId: 'i2', zoneId: complete ? 'z2' : 'z1' },
      { itemId: 'i3', zoneId: complete ? 'z1' : 'z2' },
      { itemId: 'i4', zoneId: 'z2' },
      { itemId: 'i5', zoneId: complete ? 'z1' : 'z2' },
    ])
    expect(screen.getByRole('status')).toHaveTextContent(complete ? 'Tuyệt vời' : /chưa đúng/i)
  })

  it('renders prompt, drop zones, items, and confirm button', () => {
    render(<DragDropRenderer mode="preview" question={sampleQuestion} />)

    expect(screen.getByText('Phân loại con vật')).toBeInTheDocument()
    expect(screen.getByText('Dưới nước')).toBeInTheDocument()
    expect(screen.getByText('Trên cạn')).toBeInTheDocument()
    expect(screen.getByText('Cá')).toBeInTheDocument()
    expect(screen.getByText('Thỏ')).toBeInTheDocument()
    expect(screen.getByText('Xong rồi!')).toBeInTheDocument()
  })

  it('tapping an item inside a basket while another is selected places the selected one there', () => {
    const onAnswered = vi.fn()
    render(<DragDropRenderer mode="preview" question={sampleQuestion} onAnswered={onAnswered} />)

    fireEvent.click(screen.getByText('Cá'))
    fireEvent.click(screen.getByText('Dưới nước'))

    // Đang chọn 'Thỏ', chạm trúng 'Cá' trong rổ: 'Cá' ở lại, 'Thỏ' vào cùng rổ
    fireEvent.click(screen.getByText('Thỏ'))
    fireEvent.click(screen.getByText('Cá'))

    fireEvent.click(screen.getByText('Xong rồi!'))
    expect(onAnswered).toHaveBeenCalledWith([
      { itemId: 'fish', zoneId: 'water' },
      { itemId: 'rabbit', zoneId: 'water' },
    ])
  })

  it.each([undefined, 'touchcancel'])('returns a cancelled drag to its origin without changing a placed item (%s)', (eventType) => {
    const onAnswered = vi.fn()
    render(<DragDropRenderer mode="preview" question={sampleQuestion} onAnswered={onAnswered} />)
    fireEvent.click(screen.getByText('Cá'))
    fireEvent.click(screen.getByText('Dưới nước'))

    const layout = computeDragDropLayout({ ...sampleQuestion, hasAudio: false, hasIllustration: false, promptHeight: 40 })
    const [land] = layout.zones.filter((zone) => zone.id === 'land')
    const position = vi.fn()
    const target = { x: () => land.bounds.x + 8, y: () => land.bounds.y + 8, position }
    const rabbit = screen.getByText('Thỏ')
    const dragEnd = (type?: string) => fireEvent(rabbit, new CustomEvent('dragend', { bubbles: true, detail: { evt: type ? { type } : undefined, target } }))

    dragEnd(eventType)
    expect(position).toHaveBeenCalledWith(layout.trayPositions.rabbit)
    fireEvent.click(screen.getByText('Xong rồi!'))
    expect(onAnswered).not.toHaveBeenCalled()

    dragEnd('touchend')
    fireEvent.click(screen.getByText('Xong rồi!'))
    expect(onAnswered).toHaveBeenCalledWith([{ itemId: 'fish', zoneId: 'water' }, { itemId: 'rabbit', zoneId: 'land' }])
  })

  it('resets placements when the teacher edits items under the same question id', () => {
    const onAnswered = vi.fn()
    const { rerender } = render(
      <DragDropRenderer mode="preview" question={sampleQuestion} onAnswered={onAnswered} />,
    )
    fireEvent.click(screen.getByText('Cá'))
    fireEvent.click(screen.getByText('Dưới nước'))
    fireEvent.click(screen.getByText('Thỏ'))
    fireEvent.click(screen.getByText('Trên cạn'))

    const edited = {
      ...sampleQuestion,
      items: [...sampleQuestion.items, { id: 'crab', text: 'Cua', targetZoneId: 'water' }],
    }
    rerender(<DragDropRenderer mode="preview" question={edited} onAnswered={onAnswered} />)

    fireEvent.click(screen.getByText('Xong rồi!'))
    expect(onAnswered).not.toHaveBeenCalled()
  })

  it('allows 2-tap placement and submits in preview mode', () => {
    const onAnswered = vi.fn()
    render(<DragDropRenderer mode="preview" question={sampleQuestion} onAnswered={onAnswered} />)

    // Tap 'Cá' -> tap 'Dưới nước'
    fireEvent.click(screen.getByText('Cá'))
    fireEvent.click(screen.getByText('Dưới nước'))

    // Tap 'Thỏ' -> tap 'Trên cạn'
    fireEvent.click(screen.getByText('Thỏ'))
    fireEvent.click(screen.getByText('Trên cạn'))

    // Click confirm button
    fireEvent.click(screen.getByText('Xong rồi!'))
    expect(onAnswered).toHaveBeenCalledWith([
      { itemId: 'fish', zoneId: 'water' },
      { itemId: 'rabbit', zoneId: 'land' },
    ])
    expect(screen.getByText(/Tuyệt vời/)).toBeInTheDocument()
  })

  it('renders locked state in review mode and ignores interaction', () => {
    render(
      <DragDropRenderer
        mode="review"
        question={sampleQuestion}
        placements={[
          { itemId: 'fish', zoneId: 'water' },
          { itemId: 'rabbit', zoneId: 'land' },
        ]}
      />,
    )

    // Confirm button should not appear in review mode
    expect(screen.queryByText('Xong rồi!')).toBeNull()

    // Clicking items or zones should not trigger changes or errors
    fireEvent.click(screen.getByText('Cá'))
    fireEvent.click(screen.getByText('Trên cạn'))
    expect(screen.queryByText('Xong rồi!')).toBeNull()
  })

  it('plays without targetZoneId in student mode and submits only once', async () => {
    // Mode play question does NOT contain targetZoneId
    const studentQuestion = {
      id: 'dd_student',
      timeLimitSeconds: 60,
      points: 20,
      audioText: 'Phân loại con vật',
      dropZones: [
        { id: 'water', label: 'Dưới nước' },
        { id: 'land', label: 'Trên cạn' },
      ],
      items: [
        { id: 'fish', text: 'Cá' },
        { id: 'rabbit', text: 'Thỏ' },
      ],
    }

    let resolveAnswer: (value: { isCorrect: boolean; correctPlacements?: { itemId: string; zoneId: string }[] }) => void
    const answerPromise = new Promise<{ isCorrect: boolean; correctPlacements?: { itemId: string; zoneId: string }[] }>((resolve) => {
      resolveAnswer = resolve
    })
    const onAnswered = vi.fn().mockReturnValue(answerPromise)

    render(<DragDropRenderer mode="play" question={studentQuestion} onAnswered={onAnswered} />)

    // Place Fish -> Land (intentionally wrong)
    fireEvent.click(screen.getByText('Cá'))
    fireEvent.click(screen.getByText('Trên cạn'))

    // Place Rabbit -> Land
    fireEvent.click(screen.getByText('Thỏ'))
    fireEvent.click(screen.getByText('Trên cạn'))

    // Confirm button appears and is clickable
    const confirmBtn = screen.getByText('Xong rồi!')
    fireEvent.click(confirmBtn)
    // Clicking confirm again while submitting should be ignored (nộp một lần)
    fireEvent.click(confirmBtn)
    fireEvent.click(confirmBtn)

    expect(onAnswered).toHaveBeenCalledTimes(1)
    expect(onAnswered).toHaveBeenCalledWith([
      { itemId: 'fish', zoneId: 'land' },
      { itemId: 'rabbit', zoneId: 'land' },
    ])

    // Resolve with incorrect answer and correctPlacements
    resolveAnswer!({
      isCorrect: false,
      correctPlacements: [
        { itemId: 'fish', zoneId: 'water' },
        { itemId: 'rabbit', zoneId: 'land' },
      ],
    })

    // Shows correct answer for misplaced item 'Cá'
    expect(await screen.findByText('Đúng: Dưới nước')).toBeInTheDocument()
    // Does NOT show correct label for 'Thỏ' because Thỏ was correctly placed in 'land'
    expect(screen.queryByText('Đúng: Trên cạn')).toBeNull()
  })
})

describe('DragDropRenderer: đo chữ', () => {
  it('đo chữ bằng đúng font node Text đang vẽ (jsdom không có document.fonts nên là font dự phòng)', () => {
    measureMock.mockClear()
    render(<DragDropRenderer mode="preview" question={sampleQuestion} />)
    expect(measureMock).toHaveBeenCalled()
    for (const [options] of measureMock.mock.calls as unknown as [Record<string, unknown>][])
      expect(options).toMatchObject({ fontFamily: CANVAS_FALLBACK_FONT_FAMILY })
  })
})


describe('DragDropRenderer compact landscape', () => {
  it('places items by touch and keeps the existing one-submit contract', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width: 1100px') }))
    try {
      const onAnswered = vi.fn()
      render(<ThemeProvider theme={THEMES.get('farm')!}>
        <DragDropRenderer mode="preview" question={sampleQuestion} onAnswered={onAnswered} />
      </ThemeProvider>)

      fireEvent.click(screen.getByRole('button', { name: 'Cá' }))
      fireEvent.click(screen.getByRole('button', { name: 'Trên cạn' }))
      const fish = screen.getByRole('button', { name: 'Cá, đã đặt vào Trên cạn' })
      expect(fish).not.toHaveClass('landscape-correct')
      fireEvent.click(fish) // lấy cá ra khỏi vùng sai
      fireEvent.click(screen.getByRole('button', { name: 'Cá' }))
      fireEvent.click(screen.getByRole('button', { name: 'Dưới nước' }))
      expect(screen.getByRole('button', { name: 'Cá, đã đặt vào Dưới nước' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Xong rồi!' })).toBeDisabled()
      fireEvent.click(screen.getByRole('button', { name: 'Thỏ' }))
      fireEvent.click(screen.getByRole('button', { name: 'Trên cạn' }))
      expect(onAnswered).not.toHaveBeenCalled()
      expect(screen.getByText('2 / 2 đã đặt')).toBeInTheDocument()
      expect(document.querySelectorAll('[data-orchard-progress] [data-earned]')).toHaveLength(0)

      const submit = screen.getByRole('button', { name: 'Xong rồi!' })
      fireEvent.pointerUp(submit, { button: 0, pointerType: 'touch' })
      fireEvent.click(submit, { detail: 1 })
      expect(screen.getByText('2 / 2 vật đúng')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Cá, đã đặt vào Dưới nước' })).toHaveClass('landscape-correct')
      expect(document.querySelectorAll('[data-orchard-progress] [data-earned]')).toHaveLength(2)
      expect(onAnswered).toHaveBeenCalledExactlyOnceWith([
        { itemId: 'fish', zoneId: 'water' },
        { itemId: 'rabbit', zoneId: 'land' },
      ])
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
