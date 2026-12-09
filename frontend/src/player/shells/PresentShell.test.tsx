import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AUTO_HIDE_MS } from '../present/useAutoHide'
import PresentShell from './PresentShell'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

const renderShell = () =>
  render(
    <PresentShell controls={<button type="button">Câu sau</button>} hint="← → chuyển câu">
      <h1>Đếm con vật</h1>
    </PresentShell>,
  )

describe('PresentShell', () => {
  it('vẽ theo khung 1280×720 và có thanh điều khiển của giáo viên kèm dòng nhắc phím', () => {
    renderShell()

    const stage = screen.getByTestId('present-stage')
    expect(stage.style.width).toBe('1280px')
    expect(stage.style.height).toBe('720px')
    const toolbar = screen.getByRole('group', { name: 'Điều khiển của giáo viên' })
    expect(toolbar).toHaveTextContent('← → chuyển câu')
    expect(stage).not.toContainElement(toolbar)
  })

  it('ở màn chờ vẫn hiện nút Bắt đầu sau thời gian tự ẩn', () => {
    render(
      <PresentShell keepControlsVisible controls={<button type="button">Bắt đầu</button>}>
        <h1>Đếm con vật</h1>
      </PresentShell>,
    )

    act(() => vi.advanceTimersByTime(AUTO_HIDE_MS * 2))
    expect(screen.getByRole('group', { name: 'Điều khiển của giáo viên' })).toHaveClass('opacity-100')
    expect(screen.getByRole('button', { name: 'Bắt đầu' })).toBeVisible()
  })

  it('phòng thi đấu có thể giữ thanh điều khiển trong khung chiếu', () => {
    render(
      <PresentShell overlayControls controls={<button type="button">Bắt đầu</button>}>
        <h1>Phòng thi đấu</h1>
      </PresentShell>,
    )

    expect(screen.getByTestId('present-stage')).toContainElement(screen.getByRole('group', { name: 'Điều khiển của giáo viên' }))
  })

  it('thanh tự ẩn sau 3 giây (con trỏ ẩn theo); rê chuột thì hiện lại; tiêu điểm trong thanh thì không ẩn', () => {
    renderShell()
    const toolbar = screen.getByRole('group', { name: 'Điều khiển của giáo viên' })

    act(() => vi.advanceTimersByTime(AUTO_HIDE_MS))
    expect(toolbar).toHaveClass('opacity-0')
    expect(toolbar).toHaveAttribute('inert')
    expect(screen.getByTestId('present-stage').parentElement).toHaveClass('cursor-none')

    fireEvent.click(screen.getByRole('button', { name: 'Điều khiển' }), { detail: 1 })
    expect(toolbar).toHaveClass('opacity-100')
    expect(toolbar).not.toHaveAttribute('inert')
    act(() => vi.advanceTimersByTime(AUTO_HIDE_MS))
    act(() => {
      fireEvent.mouseMove(window)
    })
    expect(toolbar).toHaveClass('opacity-100')

    // Tab bằng bàn phím vào nút: thanh giữ nguyên để giáo viên thấy mình đang ở đâu.
    act(() => {
      fireEvent.keyDown(window, { key: 'Tab' })
      screen.getByRole('button', { name: 'Câu sau' }).focus()
    })
    act(() => vi.advanceTimersByTime(AUTO_HIDE_MS * 2))
    expect(toolbar).toHaveClass('opacity-100')
  })

  it('mở thanh từ bàn phím rồi chuyển tiêu điểm tới điều khiển đầu tiên', () => {
    renderShell()
    act(() => vi.advanceTimersByTime(AUTO_HIDE_MS))
    fireEvent.keyDown(window, { key: 'Tab' })
    const reveal = screen.getByRole('button', { name: 'Điều khiển' })
    reveal.focus()
    fireEvent.click(reveal, { detail: 0 })
    expect(screen.getByRole('button', { name: 'Câu sau' })).toHaveFocus()
  })

  it('bấm chuột vào nút thì nút trả tiêu điểm (phím Space sau đó là phím tắt); bấm bằng bàn phím thì giữ tiêu điểm', () => {
    renderShell()
    const button = screen.getByRole('button', { name: 'Câu sau' })

    button.focus()
    fireEvent.click(button, { detail: 1 })
    expect(button).not.toHaveFocus()

    button.focus()
    fireEvent.click(button, { detail: 0 })
    expect(button).toHaveFocus()
  })

  it('bấm chuột vào nút (nút vẫn giữ tiêu điểm) thì thanh vẫn tự ẩn, không kẹt hiện mãi', () => {
    renderShell()
    const toolbar = screen.getByRole('group', { name: 'Điều khiển của giáo viên' })
    const button = screen.getByRole('button', { name: 'Câu sau' })

    act(() => {
      fireEvent.pointerDown(button)
      button.focus()
    })
    act(() => vi.advanceTimersByTime(AUTO_HIDE_MS))
    expect(button).toHaveFocus()
    expect(toolbar).toHaveClass('opacity-0')
  })
})
