import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getGames } from '../api/gamesApi'
import App from '../App'
import { buildMockGameContents } from '../test/mock/gameFixtures'
import { loginAsTeacher, makeGame, renderWithProviders } from '../test/renderWithApp'
import { storeSession } from '../utils/authStorage'
import { loadDraft, saveDraft } from '../utils/draftStorage'
import { resetMockGames } from '../test/mock/mockGames'
import { stubMockBackend } from '../test/mockBackend'

vi.mock('../api/gamesApi', () => ({ getGames: vi.fn() }))
vi.mock('../api/authApi', () => ({ logoutTeacher: vi.fn().mockResolvedValue(undefined) }))
// Sandbox Canvas (chỉ có ở bản dev) kéo theo react-konva, không cần cho test này.
vi.mock('../pages/dev/CanvasSandbox', () => ({ default: () => null }))

const mockedGetGames = vi.mocked(getGames)

let backend: ReturnType<typeof stubMockBackend> | undefined

// Trang soạn thảo nạp lười và rất nặng: chạy riêng file này (cache nguội) mất hơn 10 giây, quá hạn chờ của test. Nạp trước ở đây để test chỉ đo hành vi đăng xuất.
beforeAll(async () => {
  await import('../pages/WorkspaceEditor')
}, 60_000)

beforeEach(() => {
  loginAsTeacher()
  mockedGetGames.mockResolvedValue([makeGame(1)])
})
afterEach(() => {
  backend?.restore()
  localStorage.clear()
  vi.clearAllMocks()
})

describe('đăng xuất trên máy dùng chung', () => {
  it('xóa bộ nhớ đệm truy vấn và mọi bản sao lưu nháp, rồi về trang đăng nhập', async () => {
    const user = userEvent.setup()
    const { queryClient } = renderWithProviders(<App />, '/dashboard')

    await screen.findByText(makeGame(1).title, {}, { timeout: 10_000 })
    saveDraft('t1', 'g1', buildMockGameContents()[0], '2026-10-14T07:00:00.000Z')
    saveDraft('t-khac', 'g2', buildMockGameContents()[0], '2026-10-14T07:00:00.000Z')
    expect(queryClient.getQueryCache().getAll().length).toBeGreaterThan(0)

    await user.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'Đăng xuất' }))

    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Chào mừng thầy cô trở lại!' })).toBeInTheDocument(), { timeout: 10_000 })
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
    expect(loadDraft('t1', 'g1')).toBeNull()
    expect(loadDraft('t-khac', 'g2')).toBeNull()
  })
})

describe('đăng xuất khi đang soạn dở', () => {

  it('không ghi lại bản sao lưu sau khi đã xóa sạch (dọn dẹp lúc rời trang không được phép ghi)', async () => {
    const user = userEvent.setup()

    backend = stubMockBackend()
    resetMockGames()
    renderWithProviders(<App />, '/workspace/editor?gameId=mock-game-2')

    await user.type(await screen.findByRole('textbox', { name: /Tên trò chơi/ }, { timeout: 10_000 }), 'đang gõ dở')
    await user.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'Đăng xuất' }))

    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Chào mừng thầy cô trở lại!' })).toBeInTheDocument(), { timeout: 10_000 })
    await new Promise((resolve) => setTimeout(resolve, 800))
    expect(Object.keys(localStorage).filter((key) => key.startsWith('ai-game:editor-draft'))).toEqual([])
  })
})

describe('phiên không rõ là ai', () => {
  it('thiếu cả mã giáo viên lẫn email thì về trang đăng nhập, không kẹt ở khung chờ', async () => {
    localStorage.clear()
    storeSession({} as never, 'token')
    renderWithProviders(<App />, '/dashboard')

    expect(await screen.findByRole('heading', { level: 1, name: 'Chào mừng thầy cô trở lại!' })).toBeInTheDocument()
  })
})
