import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as gameService from '../services/gameService'
import { mockApiError } from '../test/mock/mockErrors'
import { resetMockGames } from '../test/mock/mockGames'
import { setMockScenario } from '../test/mock/mockRuntime'
import { loginAsTeacher, renderWithProviders } from '../test/renderWithApp'
import WorkspaceEditor from './WorkspaceEditor'
import { stubMockBackend } from '../test/mockBackend'

// Trang soạn thảo chạy trên kho game mô phỏng (nhóm `editor`), không cần máy chủ.
const open = (query: string) => renderWithProviders(<WorkspaceEditor />, `/workspace/editor${query}`)

let backend: ReturnType<typeof stubMockBackend>

beforeEach(() => {
  backend = stubMockBackend()
  loginAsTeacher()
  resetMockGames()
})
afterEach(() => {
  backend.restore()
  setMockScenario('normal')
  localStorage.clear()
})

describe('trang soạn thảo: mở game', () => {
  it('thiếu gameId: nói rõ chưa chọn game và cho đường về', () => {
    open('')

    expect(screen.getByRole('heading', { level: 1, name: 'Chưa chọn trò chơi để soạn' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Về Trò chơi của tôi' })).toHaveAttribute('href', '/workspace')
  })

  it('đang tải: hiện trạng thái đang mở rồi hiện game', async () => {
    open('?gameId=mock-game-1')

    expect(screen.getByRole('status')).toHaveTextContent('Đang mở trò chơi')
    expect(await screen.findByRole('heading', { level: 1, name: 'Đếm số đến 10' })).toBeInTheDocument()
    expect(screen.queryByText('Đang mở trò chơi')).not.toBeInTheDocument()
  })

  it('hiện tiêu đề, trạng thái và đủ số câu hỏi kèm tóm tắt', async () => {
    open('?gameId=mock-game-1')

    await screen.findByRole('heading', { level: 1, name: 'Đếm số đến 10' })
    const list = screen.getByRole('list', { name: 'Danh sách câu hỏi' })

    expect(within(list).getAllByRole('button')).toHaveLength(3)
    expect(screen.getByText('Trắc nghiệm · 3 câu')).toBeInTheDocument()
  })

  it('chọn câu thì làm nổi bật (aria-current) và vùng xem đổi theo câu đó', async () => {
    const user = userEvent.setup()

    open('?gameId=mock-game-1')
    await screen.findByRole('heading', { level: 1, name: 'Đếm số đến 10' })
    const buttons = within(screen.getByRole('list', { name: 'Danh sách câu hỏi' })).getAllByRole('button')

    expect(buttons[0]).toHaveAttribute('aria-current', 'true')
    expect(buttons[1]).not.toHaveAttribute('aria-current')

    await user.click(buttons[1])

    expect(buttons[1]).toHaveAttribute('aria-current', 'true')
    expect(buttons[0]).not.toHaveAttribute('aria-current')
    expect(screen.getAllByText('Câu 2', { selector: 'p' }).length).toBeGreaterThan(0)
  })

  it('điện thoại: hai tab dưới dải phim; đang xem "Bé sẽ thấy" mà chọn câu thì tự về tab sửa câu', async () => {
    const user = userEvent.setup()

    open('?gameId=mock-game-1')
    await screen.findByRole('heading', { level: 1, name: 'Đếm số đến 10' })

    const panes = within(screen.getByRole('tablist', { name: 'Chọn khung làm việc' }))
    const previewTab = panes.getByRole('tab', { name: 'Chỉnh sửa' })
    const seeTab = panes.getByRole('tab', { name: 'Bé sẽ thấy' })

    expect(panes.getAllByRole('tab')).toHaveLength(2)
    expect(previewTab).toHaveAttribute('aria-selected', 'true')

    await user.click(seeTab)
    expect(seeTab).toHaveAttribute('aria-selected', 'true')

    await user.click(within(screen.getByRole('list', { name: 'Danh sách câu hỏi' })).getAllByRole('button')[2])

    expect(previewTab).toHaveAttribute('aria-selected', 'true')
  })

  it('đổi thứ tự câu trên dải phim: câu đang chọn đi theo, có thông báo, nút khóa thì tiêu điểm về thẻ câu', async () => {
    const user = userEvent.setup()

    open('?gameId=mock-game-1')
    await screen.findByRole('heading', { level: 1, name: 'Đếm số đến 10' })

    const list = () => within(screen.getByRole('list', { name: 'Danh sách câu hỏi' })).getAllByRole('button')
    const summaries = () => list().map((button) => button.querySelector('[data-summary]')?.textContent)
    const before = summaries()

    await user.click(list()[1])
    await user.click(screen.getByRole('button', { name: '← Đưa lên trước' }))

    expect(summaries()).toEqual([before[1], before[0], ...before.slice(2)])
    expect(list()[0]).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('Đã chuyển câu 2 thành câu 1.')).toBeInTheDocument()
    await waitFor(() => expect(list()[0]).toHaveFocus())
  })

  it('tên sửa ngay trên tiêu đề; chủ đề trống mà bấm Xuất bản thì khung cài đặt tự mở và tiêu điểm vào ô Chủ đề', async () => {
    const user = userEvent.setup()

    open('?gameId=mock-game-1')
    await screen.findByRole('heading', { level: 1, name: 'Đếm số đến 10' })

    expect(screen.getByRole('textbox', { name: 'Tên trò chơi' })).toHaveValue('Đếm số đến 10')
    const chip = screen.getByRole('button', { name: 'Thông tin trò chơi' })

    expect(screen.queryByRole('textbox', { name: /Chủ đề/ })).not.toBeInTheDocument()
    await user.click(chip)
    await user.clear(screen.getByRole('textbox', { name: /Chủ đề/ }))
    await user.click(chip)
    expect(chip).toHaveAttribute('aria-expanded', 'false')

    await user.click(screen.getByRole('button', { name: /^Xuất bản/ }))

    expect(chip).toHaveAttribute('aria-expanded', 'true')
    await waitFor(() => expect(screen.getByRole('textbox', { name: /Chủ đề/ })).toHaveFocus())
  })

  it('không tìm thấy game (404): thông báo rõ, không có nút thử lại', async () => {
    open('?gameId=khong-co')

    expect(await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy trò chơi này' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument()
  })

  it('lỗi kết nối: hiện lỗi kèm nút Thử lại, bấm thì mở được game', async () => {
    const user = userEvent.setup()

    setMockScenario('error')
    open('?gameId=mock-game-1')

    // Lỗi mạng được thử lại một lần (có chờ) trước khi báo lỗi.
    const alert = await screen.findByRole('alert', {}, { timeout: 5000 })

    expect(alert).toHaveTextContent('Chưa mở được trò chơi')

    setMockScenario('normal')
    await user.click(screen.getByRole('button', { name: 'Thử lại' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Đếm số đến 10' })).toBeInTheDocument()
  })

  it('tải lại nền thất bại thì vẫn giữ game đang xem, không thay bằng màn lỗi', async () => {
    const { queryClient } = open('?gameId=mock-game-1')

    await screen.findByRole('heading', { level: 1, name: 'Đếm số đến 10' })

    // Giáo viên đổi tab rồi quay lại: react-query tải lại nền, lần này mất mạng (lỗi mạng được thử lại một lần).
    setMockScenario('error')
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['game'] })
      // react-query báo thay đổi bằng setTimeout(0): đợi một nhịp để giao diện kịp vẽ lại trước khi kiểm.
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(queryClient.getQueryState(['game', 't1', 'mock-game-1'])?.status).toBe('error')

    expect(screen.getByRole('heading', { level: 1, name: 'Đếm số đến 10' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('kịch bản trống: mở thẳng địa chỉ game cũng báo không tìm thấy', async () => {
    setMockScenario('empty')
    open('?gameId=mock-game-1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy trò chơi này' })).toBeInTheDocument()
  })

  it('mọi loại game mẫu mở được (10 loại)', async () => {
    for (let id = 1; id <= 10; id += 1) {
      const view = open(`?gameId=mock-game-${id}`)

      await waitFor(() => expect(screen.getByRole('list', { name: 'Danh sách câu hỏi' })).toBeInTheDocument())
      expect(within(screen.getByRole('list', { name: 'Danh sách câu hỏi' })).getAllByRole('button')).toHaveLength(3)
      view.unmount()
    }
  })
})

describe('trang soạn thảo: tiêu điểm và quyền (nhận xét review F4)', () => {
  afterEach(() => vi.restoreAllMocks())

  it('dải phim luôn hiện nên chọn câu thì tiêu điểm ở lại nút vừa bấm', async () => {
    const user = userEvent.setup()

    open('?gameId=mock-game-1')
    await screen.findByRole('heading', { level: 1, name: 'Đếm số đến 10' })

    const second = within(screen.getByRole('list', { name: 'Danh sách câu hỏi' })).getAllByRole('button')[1]

    await user.click(second)
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(second).toHaveFocus()
  })

  it('403 (không có quyền): báo rõ và KHÔNG mời thử lại (vô ích); các lỗi khác vẫn có nút Thử lại', async () => {
    vi.spyOn(gameService, 'getGame').mockRejectedValue(mockApiError(403, 'FORBIDDEN', 'Không có quyền.'))
    open('?gameId=mock-game-1')

    expect(await screen.findByRole('alert')).toHaveTextContent('Bạn không có quyền thực hiện thao tác này.')
    expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Về Trò chơi của tôi' })).toBeInTheDocument()
  })

  it('khung "không tìm thấy" được đưa tiêu điểm vào tiêu đề để trình đọc màn hình đọc ra', async () => {
    open('?gameId=khong-co')

    const heading = await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy trò chơi này' })

    expect(heading).toHaveFocus()
  })
})
