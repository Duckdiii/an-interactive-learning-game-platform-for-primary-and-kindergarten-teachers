import { act, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CreateProgressPanel from './CreateProgressPanel'

const renderPanel = (onCancel = vi.fn()) =>
  render(<CreateProgressPanel idea="Đếm số con vật trong tranh" gradeLevel="KINDERGARTEN" types={['QUIZ']} onCancel={onCancel} />)

const steps = () => within(screen.getByRole('list')).getAllByRole('listitem')

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('CreateProgressPanel (F4)', () => {
  it('có 5 bước, mới vào thì bước đầu đang chạy và thanh tiến độ ở 0', () => {
    renderPanel()

    expect(steps()).toHaveLength(5)
    expect(steps()[0]).toHaveAttribute('aria-current', 'step')
    expect(steps()[0]).toHaveTextContent('Đọc mô tả của cô')
    expect(steps()[1]).toHaveTextContent('Chuẩn bị đề bài')
    expect(screen.getByRole('progressbar', { name: 'Tiến độ ước tính' })).toHaveAttribute('aria-valuenow', '0')
    expect(screen.getByText('“Đếm số con vật trong tranh”')).toBeInTheDocument()
  })

  it('theo thời gian: các bước trước báo đã xong, bước đang chạy báo đang làm, bước sau không có hậu tố, thanh không lùi', () => {
    renderPanel()
    act(() => vi.advanceTimersByTime(20_000))

    steps().slice(0, 4).forEach((item) => expect(item).toHaveTextContent('(đã xong)'))
    expect(steps()[4]).toHaveAttribute('aria-current', 'step')
    expect(steps()[4]).toHaveTextContent('(đang làm)')
    expect(steps()[4]).not.toHaveTextContent('(đã xong)')
    expect(Number(screen.getByRole('progressbar').getAttribute('aria-valuenow'))).toBeGreaterThan(80)
  })

  it('bước chưa tới không có hậu tố nào', () => {
    renderPanel()

    steps().slice(1).forEach((item) => expect(item).not.toHaveTextContent(/((đã xong|đang làm))/))
  })

  it('tờ đề minh họa ẩn khỏi trình đọc màn hình và hiện dần: rỗng lúc đầu rồi đầy theo thời gian', () => {
    renderPanel()

    const sheet = screen.getByText('Tờ đề đang hiện dần').parentElement as HTMLElement
    const written = () => within(sheet).queryAllByText('✓').length

    expect(sheet).toHaveAttribute('aria-hidden', 'true')
    expect(written()).toBe(0)
    act(() => vi.advanceTimersByTime(5_000))
    expect(written()).toBe(1)
    act(() => vi.advanceTimersByTime(3_000))
    expect(written()).toBe(2)
    act(() => vi.advanceTimersByTime(30_000))
    expect(written()).toBe(4)
  })

  it('nút Hủy tạo gọi onCancel', () => {
    const onCancel = vi.fn()

    renderPanel(onCancel)
    screen.getByRole('button', { name: 'Hủy tạo' }).click()

    expect(onCancel).toHaveBeenCalledTimes(1)
  })
})
