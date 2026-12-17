import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as publishSettings from '../../services/publishSettings'
import { MockPublishSettingsApi, resetMockPublishSettings } from '../../test/mockPublishSettingsApi'
import { loginAsTeacher, renderWithProviders } from '../../test/renderWithApp'
import type { GameType } from '../../types/game-dsl.types'
import PublishDialog from './PublishDialog'
import { stubMockBackend } from '../../test/mockBackend'

const RESULT = { gameId: 'g1', status: 'PUBLISHED', shareCode: 'ABC123', shareUrl: 'https://x.test/play/ABC123' } as const

const open = (gradeLevel = 'GRADE_1', gameType: GameType = 'QUIZ') =>
  renderWithProviders(<PublishDialog gameTitle="Đếm số đến 10" gameType={gameType} gradeLevel={gradeLevel} result={RESULT} hasUnsavedAfter={false} onClose={() => undefined} />)

const card = (name: string) => screen.getByRole('region', { name })
// Tiêu đề h2 của hai cách chơi theo thứ tự hiện (bỏ tiêu đề ẩn của hộp thoại).
const playOrder = () => screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent).filter((name) => name !== 'Xuất bản và chia sẻ')

let backend: ReturnType<typeof stubMockBackend>
let settingsSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  backend = stubMockBackend()
  settingsSpy = vi.spyOn(publishSettings, 'getPublishSettingsApi').mockResolvedValue(new MockPublishSettingsApi())
  vi.stubEnv('VITE_MOCK_LATENCY_MS', '0')
  loginAsTeacher()
  resetMockPublishSettings()
})
afterEach(() => {
  backend.restore()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  localStorage.clear()
})

describe('PublishDialog: phiếu mời và cách chơi', () => {
  it('có tiêu đề hộp, lời chào tên game, phiếu mời và hai cách chơi cả lớp', () => {
    open()

    expect(screen.getByRole('dialog', { name: 'Xuất bản và chia sẻ' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('"Đếm số đến 10" đã sẵn sàng!')
    expect(playOrder()).toEqual(['Trình chiếu trên lớp', 'Mở phòng thi đấu'])
    expect(screen.getByRole('textbox', { name: 'Mã chia sẻ' })).toHaveFocus()
  })

  it('phiếu mời có tên game, mã chia sẻ, mã QR và cuống xé; không còn thẻ "Giao về nhà"', () => {
    open()

    const ticket = card('Phiếu mời chơi')

    expect(ticket).toHaveTextContent('Đếm số đến 10')
    expect(ticket).toHaveTextContent('ABC123')
    expect(within(ticket).getByRole('img', { name: 'Mã QR để học sinh vào chơi trò chơi này' })).toBeInTheDocument()
    expect(within(ticket).getByText('Cuống xé cho bé')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Giao về nhà' })).toBeNull()
  })

  it('Backend trả địa chỉ lạ (javascript:) thì ô liên kết và vùng in dùng liên kết ghép từ mã, không lộ địa chỉ lạ', () => {
    renderWithProviders(
      <PublishDialog gameTitle="Đếm số đến 10" gameType="QUIZ" gradeLevel="GRADE_1" result={{ ...RESULT, shareUrl: 'javascript:alert(1)' }} hasUnsavedAfter={false} onClose={() => undefined} />,
    )

    expect(screen.getByRole('textbox', { name: 'Liên kết chia sẻ' })).toHaveValue(`${window.location.origin}/play/ABC123`)
    expect(document.body.innerHTML).not.toContain('javascript:')
  })

  it('"Chiếu lên tivi" mở trang trình chiếu của game trong thẻ mới, kèm hướng dẫn đưa lên tivi', () => {
    open()

    const link = within(card('Trình chiếu trên lớp')).getByRole('link', { name: /Chiếu lên tivi/ })

    expect(link).toHaveAttribute('href', '/present/g1?local=1')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).toHaveAccessibleDescription(/Toàn màn hình/)
  })

  it('"Mở phòng" là liên kết sang tab mới khi phòng chạy được và loại game có renderer', () => {
    open()

    const link = within(card('Mở phòng thi đấu')).getByRole('link', { name: /Mở phòng/ })

    expect(link).toHaveAttribute('href', '/rooms/host/g1')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAccessibleDescription(/Chọn lớp/)
  })

  it('loại game chưa có renderer: khóa và nêu đúng lý do', () => {
    open('GRADE_1', 'UNSUPPORTED' as any)

    const button = within(card('Mở phòng thi đấu')).getByRole('button', { name: /Mở phòng/ })

    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).toHaveAccessibleDescription(/Kiểu trò chơi này/)
  })

  it('bản build thật vẫn mở được màn chọn lớp', () => {
    vi.stubEnv('PROD', true)
    open()

    const link = within(card('Mở phòng thi đấu')).getByRole('link', { name: /Mở phòng/ })
    expect(link).toHaveAttribute('href', '/rooms/host/g1')
    expect(link).toHaveAccessibleDescription(/Chọn lớp/)
  })

  it('"In phiếu mời" gọi window.print; vùng in có tên game, mã, liên kết và cuống xé có QR riêng', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined)

    open()
    await userEvent.setup().click(screen.getByRole('button', { name: 'In phiếu mời (có cuống xé)' }))

    const sheet = document.querySelector('[data-print-sheet]') as HTMLElement

    expect(print).toHaveBeenCalledTimes(1)
    expect(sheet).toHaveTextContent('Đếm số đến 10')
    expect(sheet).toHaveTextContent('ABC123')
    expect(sheet).toHaveTextContent('https://x.test/play/ABC123')
    expect(sheet.querySelector('svg')).not.toBeNull()

    const stub = sheet.querySelector('[data-print-stub]') as HTMLElement

    expect(stub).toHaveTextContent('Đếm số đến 10')
    expect(stub).toHaveTextContent('ABC123')
    expect(stub.querySelector('svg')).not.toBeNull()
  })

  it('thẻ nổi theo khối lớp (và theo giao diện giáo viên chọn)', async () => {
    const { unmount } = open('KINDERGARTEN')

    expect(within(card('Trình chiếu trên lớp')).getByText('Gợi ý cho lớp này')).toBeInTheDocument()
    expect(within(card('Mở phòng thi đấu')).queryByText('Gợi ý cho lớp này')).toBeNull()
    // Cách được gợi ý đứng đầu và là nút chính (đặc), cách còn lại là nút phụ (có viền).
    expect(playOrder()[0]).toBe('Trình chiếu trên lớp')
    expect(within(card('Trình chiếu trên lớp')).getByRole('link', { name: /Chiếu lên tivi/ })).toHaveClass('bg-brand')
    expect(within(card('Mở phòng thi đấu')).getByRole('link', { name: /Mở phòng/ })).not.toHaveClass('bg-brand')
    unmount()

    open('GRADE_4')
    expect(within(card('Mở phòng thi đấu')).getByText('Gợi ý cho lớp này')).toBeInTheDocument()
    expect(within(card('Trình chiếu trên lớp')).queryByText('Gợi ý cho lớp này')).toBeNull()
    expect(playOrder()[0]).toBe('Mở phòng thi đấu')
    expect(within(card('Mở phòng thi đấu')).getByRole('link', { name: /Mở phòng/ })).toHaveClass('bg-brand')
  })
})

describe('PublishDialog: hàng cài đặt (mô phỏng)', () => {
  const saved = () => new MockPublishSettingsApi().get('g1')

  it('đổi giao diện và chủ đề là lưu ngay đúng nội dung; giao diện Học sinh đổi thẻ nổi', async () => {
    const user = userEvent.setup()

    open('KINDERGARTEN')

    const ui = within(screen.getByRole('group', { name: 'Giao diện học sinh' }))

    await waitFor(() => expect(ui.getByRole('button', { name: 'Tự động' })).toBeEnabled())
    expect(ui.getByRole('button', { name: 'Tự động' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(ui.getByRole('button', { name: 'Học sinh' }))
    await waitFor(async () => expect((await saved()).uiOverride).toBe('HOC_SINH'))
    expect(within(card('Mở phòng thi đấu')).getByText('Gợi ý cho lớp này')).toBeInTheDocument()
    expect(await screen.findByText('Đã lưu')).toBeInTheDocument()

    const themes = within(screen.getByRole('group', { name: 'Chủ đề hình ảnh' }))

    expect(themes.getByRole('button', { name: 'Theo môn học' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(themes.getByRole('button', { name: 'Ong vàng' }))
    await waitFor(async () => expect(await saved()).toEqual({ uiOverride: 'HOC_SINH', themeId: 'bee', enabled: true, expiresAt: null }))
    expect(themes.getByRole('button', { name: 'Ong vàng' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('đặt hạn và tắt mã', async () => {
    const user = userEvent.setup()

    open()
    expect(screen.getByText(/Mở không giới hạn/)).toBeInTheDocument()

    const toggle = screen.getByRole('button', { name: 'Đặt hạn hoặc tắt mã' })

    await waitFor(() => expect(toggle).toBeEnabled())
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')

    // Ngày tính theo hôm nay để test không hỏng khi thời gian trôi qua (ngày đã qua bị từ chối).
    const future = new Date(Date.now() + 40 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const [year, month, day] = future.split('-')

    fireEvent.change(screen.getByLabelText(/Hạn dùng mã/), { target: { value: '2001-01-01' } })
    expect((await saved()).expiresAt).toBeNull()
    fireEvent.change(screen.getByLabelText(/Hạn dùng mã/), { target: { value: future } })
    await waitFor(async () => expect((await saved()).expiresAt).toBe(`${future}T16:59:59Z`))
    expect(await screen.findByText(`Có hạn tới ${day}/${month}/${year}`, { exact: false })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText(/Hạn dùng mã/)).toHaveValue(future))

    await user.click(screen.getByRole('checkbox', { name: /Tắt mã/ }))
    await waitFor(async () => expect((await saved()).enabled).toBe(false))
    expect(await screen.findByText(/Mã đang tắt/)).toBeInTheDocument()
  })

  it('Backend chưa hỗ trợ: hàng cài đặt khóa kèm "Sắp có"', async () => {
    settingsSpy.mockRestore()
    open()

    expect(await screen.findByText(/Sắp có: Backend chưa lưu được/)).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Giao diện học sinh' })).getByRole('button', { name: 'Bé' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Đặt hạn hoặc tắt mã' })).toBeDisabled()
  })
})
