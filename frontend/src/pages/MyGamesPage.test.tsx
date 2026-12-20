import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'
import type { AxiosResponse } from 'axios'
import { deleteGame, getGames, postDuplicateGame, postUnpublishGame } from '../api/gamesApi'
import { loginAsTeacher, makeGame, mockClipboard, renderWithProviders } from '../test/renderWithApp'
import MyGamesPage from './MyGamesPage'

vi.mock('../api/gamesApi', () => ({
  getGames: vi.fn(),
  deleteGame: vi.fn(),
  postDuplicateGame: vi.fn(),
  postUnpublishGame: vi.fn(),
}))

const mockedGetGames = vi.mocked(getGames)
const mockedDeleteGame = vi.mocked(deleteGame)
const mockedDuplicateGame = vi.mocked(postDuplicateGame)
const mockedUnpublishGame = vi.mocked(postUnpublishGame)

const httpError = (status: number, code: string) =>
  new AxiosError('HTTP ' + status, 'ERR_BAD_RESPONSE', undefined, undefined, {
    status,
    data: { success: false, error: { code, message: 'Lỗi thử nghiệm' } },
  } as AxiosResponse)
const conflict = () => httpError(409, 'CONFLICT')

// Hiện địa chỉ hiện tại để kiểm tra bộ lọc nằm trên URL.
function LocationProbe() {
  const location = useLocation()

  return <output data-testid="url">{location.pathname + location.search}</output>
}

const renderPage = (path = '/workspace') =>
  renderWithProviders(
    <>
      <MyGamesPage />
      <LocationProbe />
    </>,
    path,
  )

const GAMES = [
  makeGame(1, { title: 'Đếm số đến 10', subject: 'MATH', gradeLevel: 'GRADE_1', status: 'DRAFT' }),
  makeGame(2, {
    title: 'Nhận biết chữ cái A Ă Â',
    subject: 'VIETNAMESE',
    gradeLevel: 'KINDERGARTEN',
    status: 'PUBLISHED',
    shareCode: 'A3F9K2',
  }),
  makeGame(3, { title: 'Từ vựng về con vật', subject: 'ENGLISH', gradeLevel: 'GRADE_2', status: 'DRAFT' }),
  makeGame(4, {
    title: 'Phép cộng trong phạm vi 20',
    subject: 'MATH',
    gradeLevel: 'GRADE_1',
    status: 'PUBLISHED',
    shareCode: 'K7P2QM',
  }),
]

// Tên game trên từng thẻ (mỗi thẻ là một article), theo thứ tự hiện trên trang.
const titles = () =>
  screen.queryAllByRole('article').map((card) => within(card).getAllByRole('heading')[0].textContent)

const manyDrafts = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    makeGame(100 + index, {
      title: `Bản nháp ${index + 1}`,
      status: 'DRAFT',
      updatedAt: new Date(Date.now() - index * 60_000).toISOString(),
    }),
  )

describe('Trò chơi của tôi', () => {
  beforeEach(() => {
    loginAsTeacher()
    mockClipboard()
    mockedGetGames.mockResolvedValue(GAMES)
  })
  afterEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('tải đúng một lần rồi xếp game lên hai kệ: đang soạn dở và sẵn sàng cho lớp chơi', async () => {
    renderPage()

    expect(await screen.findByText('4 trò chơi')).toBeInTheDocument()
    expect(titles()).toHaveLength(4)
    const drafts = within(screen.getByRole('region', { name: 'Đang soạn dở' }))
    const published = within(screen.getByRole('region', { name: 'Sẵn sàng cho lớp chơi' }))
    expect(drafts.getAllByRole('article')).toHaveLength(2)
    expect(published.getAllByRole('article')).toHaveLength(2)
    expect(drafts.getByRole('link', { name: '+ Tạo game mới' })).toHaveAttribute('href', '/games/new')
    const filters = within(screen.getByRole('group', { name: 'Lọc trò chơi theo môn' }))
    expect(filters.getByRole('button', { name: 'Tất cả (4)' })).toHaveAttribute('aria-pressed', 'true')
    expect(filters.getByRole('button', { name: 'Toán (2)' })).toHaveAttribute('aria-pressed', 'false')
    expect(filters.getByRole('button', { name: 'Tiếng Việt (1)' })).toBeInTheDocument()
    expect(filters.getByRole('button', { name: 'Tiếng Anh (1)' })).toBeInTheDocument()
    expect(mockedGetGames).toHaveBeenCalledTimes(1)
  })

  it('bấm chip môn lọc ngay ở máy (không gọi lại API), ghi lên địa chỉ; bấm lần nữa thì bỏ lọc', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('4 trò chơi')

    await user.click(screen.getByRole('button', { name: 'Toán (2)' }))

    expect(await screen.findByText('Hiển thị 2 trên 4 trò chơi')).toBeInTheDocument()
    expect(titles()).toEqual(['Đếm số đến 10', 'Phép cộng trong phạm vi 20'])
    expect(screen.getByRole('button', { name: 'Toán (2)' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('url')).toHaveTextContent('/workspace?subject=MATH')
    expect(mockedGetGames).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Toán (2)' }))
    expect(await screen.findByText('4 trò chơi')).toBeInTheDocument()
  })

  it('kệ chỉ hiện một hàng; "Xem tất cả" mở trang của kệ, "← Kệ trò chơi của cô" quay lại', async () => {
    const user = userEvent.setup()
    mockedGetGames.mockResolvedValue([...manyDrafts(6), ...GAMES])
    renderPage()
    await screen.findByText('10 trò chơi')

    const drafts = within(screen.getByRole('region', { name: 'Đang soạn dở' }))
    expect(drafts.getAllByRole('article')).toHaveLength(4)
    await user.click(drafts.getByRole('link', { name: 'Xem tất cả (8)' }))

    expect(screen.getByTestId('url')).toHaveTextContent('/workspace?status=DRAFT')
    expect(await screen.findByRole('heading', { name: 'Đang soạn dở (8)' })).toBeInTheDocument()
    expect(titles()).toHaveLength(8)
    expect(titles()).not.toContain('Phép cộng trong phạm vi 20')

    await user.click(screen.getByRole('link', { name: 'Kệ trò chơi của cô' }))
    expect(screen.getByTestId('url')).toHaveTextContent(/^\/workspace$/)
    expect(await screen.findByRole('region', { name: 'Sẵn sàng cho lớp chơi' })).toBeInTheDocument()
  })

  it('trang của kệ: nhóm theo lần sửa, sắp theo tên ghi lên địa chỉ, "Xem thêm" tải tiếp từng 12 game', async () => {
    const user = userEvent.setup()
    mockedGetGames.mockResolvedValue([
      ...manyDrafts(13),
      makeGame(200, { title: 'Ảnh cũ', status: 'DRAFT', updatedAt: '2020-01-01T00:00:00Z' }),
    ])
    renderPage('/workspace?status=DRAFT')

    expect(await screen.findByRole('heading', { name: 'Tuần này' })).toBeInTheDocument()
    expect(titles()).toHaveLength(12)
    expect(screen.queryByRole('heading', { name: 'Cũ hơn' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Xem thêm 2 game' }))
    expect(titles()).toHaveLength(14)
    expect(screen.getByRole('heading', { name: 'Cũ hơn' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Xem thêm/ })).toBeNull()

    await user.selectOptions(screen.getByLabelText('Sắp xếp'), 'title')
    expect(screen.getByTestId('url')).toHaveTextContent('status=DRAFT&sort=title')
    // Ô sắp xếp không bị dựng lại nên người dùng bàn phím không mất chỗ đang đứng.
    expect(screen.getByLabelText('Sắp xếp')).toHaveFocus()
    expect(titles()[0]).toBe('Ảnh cũ')
    // Đổi cách sắp thì bắt đầu lại từ 12 game đầu.
    expect(titles()).toHaveLength(12)
  })

  it('tìm theo tên không cần gõ dấu và giữ từ khóa trên địa chỉ', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('4 trò chơi')

    await user.type(screen.getByRole('searchbox', { name: 'Tìm trò chơi' }), 'dem so')

    expect(await screen.findByText('Hiển thị 1 trên 4 trò chơi')).toBeInTheDocument()
    expect(titles()).toEqual(['Đếm số đến 10'])
    expect(screen.getByTestId('url').textContent).toMatch(/q=dem(\+|%20)so/)
  })

  it('đổi trạng thái thì thoát chế độ chọn để xóa', async () => {
    const user = userEvent.setup()
    renderPage('/workspace?status=DRAFT')
    await user.click(await screen.findByRole('button', { name: 'Chọn' }))
    expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(0)

    await user.selectOptions(screen.getByLabelText('Trạng thái'), 'PUBLISHED')

    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('lọc theo trạng thái cùng môn và khối, rồi trả về tất cả', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('4 trò chơi')

    await user.click(screen.getByRole('button', { name: 'Toán (2)' }))
    await user.selectOptions(screen.getByLabelText('Khối lớp'), 'GRADE_1')
    await user.selectOptions(screen.getByLabelText('Trạng thái'), 'DRAFT')
    expect(await screen.findByText('Hiển thị 1 trên 4 trò chơi')).toBeInTheDocument()
    expect(screen.getByTestId('url')).toHaveTextContent('status=DRAFT')

    await user.selectOptions(screen.getByLabelText('Trạng thái'), '')
    await user.selectOptions(screen.getByLabelText('Khối lớp'), '')
    await user.click(screen.getByRole('button', { name: 'Tất cả (4)' }))
    expect(await screen.findByText('4 trò chơi')).toBeInTheDocument()
    expect(screen.getByTestId('url')).not.toHaveTextContent('status=')
  })

  it('nút "Xóa từ khóa tìm kiếm" và "Xóa lọc" ngay trên thanh lọc hoạt động đúng', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('4 trò chơi')
    expect(screen.queryByRole('button', { name: 'Xóa lọc' })).toBeNull()

    await user.type(screen.getByRole('searchbox', { name: 'Tìm trò chơi' }), 'dem')
    await user.click(screen.getByRole('button', { name: 'Toán (2)' }))
    expect(await screen.findByText('Hiển thị 1 trên 4 trò chơi')).toBeInTheDocument()

    // Xóa nhanh từ khóa vẫn giữ lọc theo môn Toán
    await user.click(screen.getByRole('button', { name: 'Xóa từ khóa tìm kiếm' }))
    expect(screen.getByRole('searchbox', { name: 'Tìm trò chơi' })).toHaveValue('')
    expect(await screen.findByText('Hiển thị 2 trên 4 trò chơi')).toBeInTheDocument()

    // Bấm "Xóa lọc" trả về đủ 4 trò chơi và ẩn nút
    await user.click(screen.getByRole('button', { name: 'Xóa lọc' }))
    expect(await screen.findByText('4 trò chơi')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Xóa lọc' })).toBeNull()
    expect(screen.getByTestId('url')).toHaveTextContent(/^\/workspace$/)
  })

  it('lọc theo môn và khối lớp, kết hợp được với nhau', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('4 trò chơi')

    await user.click(screen.getByRole('button', { name: 'Toán (2)' }))
    expect(await screen.findByText('Hiển thị 2 trên 4 trò chơi')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Khối lớp'), 'GRADE_2')
    expect(await screen.findByText('Không có trò chơi nào khớp')).toBeInTheDocument()
    expect(screen.getByTestId('url')).toHaveTextContent('subject=MATH')
    expect(screen.getByTestId('url')).toHaveTextContent('grade=GRADE_2')
  })

  it('không khớp thì nói rõ và "Bỏ tìm kiếm và bộ lọc" trả lại đủ danh sách', async () => {
    const user = userEvent.setup()
    renderPage('/workspace?q=khong-co-game-nay&status=DRAFT')

    expect(await screen.findByText('Không có trò chơi nào khớp')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Bỏ tìm kiếm và bộ lọc' }))

    // Trạng thái cũng là bộ lọc nên bỏ luôn, về trang kệ.
    expect(await screen.findByText('4 trò chơi')).toBeInTheDocument()
    expect(screen.getByLabelText('Trạng thái')).toHaveValue('')
    expect(screen.getByTestId('url')).toHaveTextContent(/^\/workspace$/)
  })

  it('sao chép liên kết của game đã đăng qua menu "…"', async () => {
    const user = userEvent.setup()
    const writeText = mockClipboard()
    renderPage('/workspace?status=PUBLISHED')
    await screen.findByRole('heading', { name: 'Sẵn sàng cho lớp chơi (2)' })

    await user.click(screen.getByRole('button', { name: 'Thêm thao tác cho Phép cộng trong phạm vi 20' }))
    await user.click(screen.getByRole('button', { name: 'Sao chép liên kết' }))

    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/play\/K7P2QM$/))
  })

  it('đang lọc thì mỗi kệ hiện đủ kết quả, không còn ô "+ Tạo game mới"', async () => {
    const user = userEvent.setup()
    mockedGetGames.mockResolvedValue([...manyDrafts(6), ...GAMES])
    renderPage()
    await screen.findByText('10 trò chơi')

    await user.type(screen.getByRole('searchbox', { name: 'Tìm trò chơi' }), 'ban nhap')

    const drafts = within(await screen.findByRole('region', { name: 'Đang soạn dở' }))
    expect(drafts.getAllByRole('article')).toHaveLength(6)
    expect(drafts.queryByRole('link', { name: /Xem tất cả/ })).toBeNull()
    expect(drafts.queryByRole('link', { name: '+ Tạo game mới' })).toBeNull()
    // Kệ không có kết quả khớp thì nói là không khớp, không nói là chưa có game.
    const published = within(screen.getByRole('region', { name: 'Sẵn sàng cho lớp chơi' }))
    expect(published.getByText('Không có game nào khớp ở kệ này.')).toBeInTheDocument()
    expect(published.queryByText(/Chưa có game nào chờ lớp chơi/)).toBeNull()
  })

  it('kệ "Lớp đã chơi": game lớp đã chơi tách khỏi kệ sẵn sàng, mới chơi trước; thẻ ghi số câu và số lần chơi', async () => {
    const hoursAgo = (n: number) => new Date(Date.now() - n * 3_600_000).toISOString()
    mockedGetGames.mockResolvedValue([
      ...GAMES,
      makeGame(10, { title: 'Chơi hôm trước', status: 'PUBLISHED', shareCode: 'P1P1P1', playCount: 1, lastPlayedAt: hoursAgo(30), questionCount: 8 }),
      // Sửa gần hơn nhưng chơi lâu hơn: vẫn đứng sau.
      makeGame(11, { title: 'Chơi tuần trước', status: 'PUBLISHED', shareCode: 'P2P2P2', playCount: 3, lastPlayedAt: hoursAgo(150), updatedAt: hoursAgo(0) }),
    ])
    renderPage()
    await screen.findByText('6 trò chơi')

    const played = within(screen.getByRole('region', { name: 'Lớp đã chơi' }))
    expect(played.getAllByRole('article').map((card) => within(card).getAllByRole('heading')[0].textContent)).toEqual([
      'Chơi hôm trước',
      'Chơi tuần trước',
    ])
    expect(played.getByText(/· 8 câu/)).toBeInTheDocument()
    expect(played.getByText('Lớp đã chơi 3 lần')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Sẵn sàng cho lớp chơi' })).getAllByRole('article')).toHaveLength(2)
  })

  it('chọn nhiều game để xóa: hỏi lại, xóa được thì báo, game đã có phiên chơi thì giữ lại và nói rõ', async () => {
    const user = userEvent.setup()
    mockedGetGames.mockResolvedValue(GAMES)
    mockedDeleteGame.mockImplementation((gameId) => (gameId === GAMES[2].gameId ? Promise.reject(conflict()) : Promise.resolve()))
    renderPage('/workspace?status=DRAFT')
    await screen.findByRole('heading', { name: 'Đang soạn dở (2)' })

    await user.click(screen.getByRole('button', { name: 'Chọn' }))
    expect(screen.getByRole('button', { name: 'Xóa 0 game' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: 'Chọn Đếm số đến 10' }))
    await user.click(screen.getByRole('checkbox', { name: 'Chọn Từ vựng về con vật' }))
    await user.click(screen.getByRole('button', { name: 'Xóa 2 game' }))

    const dialog = within(await screen.findByRole('dialog', { name: 'Xóa 2 game?' }))
    // Bấm "Không xóa" thì không gọi API.
    await user.click(dialog.getByRole('button', { name: 'Không xóa' }))
    expect(mockedDeleteGame).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Xóa 2 game' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xóa' }))

    expect(await screen.findByText('Đã xóa 1 game. 1 game đã có phiên chơi nên được giữ lại để xem kết quả.')).toBeInTheDocument()
    expect(mockedDeleteGame.mock.calls.map(([gameId]) => gameId).sort()).toEqual([GAMES[0].gameId, GAMES[2].gameId].sort())
    // Xóa xong thì tải lại danh sách và thoát chế độ chọn.
    expect(mockedGetGames).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('xóa lỗi máy chủ thì game đó vẫn được chọn để thử lại; 404 (đã xóa ở nơi khác) tính là đã xóa', async () => {
    const user = userEvent.setup()
    mockedDeleteGame.mockImplementation((gameId) =>
      Promise.reject(gameId === GAMES[0].gameId ? httpError(404, 'NOT_FOUND') : httpError(500, 'INTERNAL_ERROR')),
    )
    renderPage('/workspace?status=DRAFT')
    await screen.findByRole('heading', { name: 'Đang soạn dở (2)' })

    await user.click(screen.getByRole('button', { name: 'Chọn' }))
    await user.click(screen.getByRole('checkbox', { name: 'Chọn Đếm số đến 10' }))
    await user.click(screen.getByRole('checkbox', { name: 'Chọn Từ vựng về con vật' }))
    await user.click(screen.getByRole('button', { name: 'Xóa 2 game' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xóa' }))

    const result = await screen.findByText('Đã xóa 1 game. 1 game chưa xóa được, vẫn đang được chọn để cô thử lại.')
    // Tiêu điểm tới câu báo kết quả (nút "Xóa" vừa bấm đã đổi).
    expect(result).toHaveFocus()
    expect(screen.getByRole('checkbox', { name: 'Chọn Từ vựng về con vật' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Xóa 1 game' })).toBeEnabled()
  })

  it('đổi cách sắp thì bỏ chọn, để không xóa game đã ra khỏi trang', async () => {
    const user = userEvent.setup()
    mockedGetGames.mockResolvedValue(manyDrafts(14))
    renderPage('/workspace?status=DRAFT')
    await screen.findByRole('heading', { name: 'Đang soạn dở (14)' })

    await user.click(screen.getByRole('button', { name: 'Xem thêm 2 game' }))
    await user.click(screen.getByRole('button', { name: 'Chọn' }))
    await user.click(screen.getByRole('checkbox', { name: 'Chọn Bản nháp 14' }))
    expect(screen.getByRole('button', { name: 'Xóa 1 game' })).toBeEnabled()

    await user.selectOptions(screen.getByLabelText('Sắp xếp'), 'title')
    expect(screen.getByRole('button', { name: 'Xóa 0 game' })).toBeDisabled()
  })

  it('kệ "Lớp đã chơi" không có nút Chọn (game đã chơi không xóa được)', async () => {
    mockedGetGames.mockResolvedValue([makeGame(10, { title: 'Đã chơi', status: 'PUBLISHED', shareCode: 'P1P1P1', playCount: 1, lastPlayedAt: new Date().toISOString() })])
    renderPage('/workspace?status=PLAYED')

    expect(await screen.findByRole('heading', { name: 'Lớp đã chơi (1)' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Chọn' })).toBeNull()
    expect(screen.getByLabelText('Sắp xếp')).toHaveValue('played')
  })

  it('trang của một kệ trống vẫn có đường quay lại và câu nói rõ kệ trống', async () => {
    mockedGetGames.mockResolvedValue(manyDrafts(2))
    renderPage('/workspace?status=PUBLISHED')

    expect(await screen.findByRole('heading', { name: 'Sẵn sàng cho lớp chơi (0)' })).toBeInTheDocument()
    expect(screen.getByText(/Chưa có game nào chờ lớp chơi/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Kệ trò chơi của cô' })).toHaveAttribute('href', '/workspace')
    expect(screen.queryByText('Không có trò chơi nào khớp')).toBeNull()
  })

  it('mỗi kệ có thao tác chính theo trạng thái và game đã chơi vẫn mở lại trình chiếu được', async () => {
    const user = userEvent.setup()
    mockedGetGames.mockResolvedValue([...GAMES, makeGame(5, { status: 'PUBLISHED', playCount: 1 })])
    renderPage()
    await screen.findByText('5 trò chơi')

    const drafts = within(screen.getByRole('region', { name: 'Đang soạn dở' }))
    const published = within(screen.getByRole('region', { name: 'Sẵn sàng cho lớp chơi' }))
    const played = within(screen.getByRole('region', { name: 'Lớp đã chơi' }))
    expect(drafts.getAllByRole('link', { name: 'Soạn tiếp' })).toHaveLength(2)
    expect(published.getAllByRole('link', { name: /Trình chiếu/ })).toHaveLength(2)
    expect(played.getByRole('link', { name: 'Xem kết quả' })).toHaveAttribute('href', '/results?gameId=g5')
    expect(played.queryByRole('link', { name: /Trình chiếu/ })).toBeNull()
    const more = played.getByRole('button', { name: /Thêm thao tác/ })
    await user.click(more)
    const present = played.getByRole('link', { name: /Trình chiếu/ })
    expect(present).toHaveAttribute('href', '/present/g5')
    await user.click(present)
    expect(more).toHaveFocus()
    expect(more).toHaveAttribute('aria-expanded', 'false')
  })

  it('chưa có game nào: trạng thái trống có nút tạo trò chơi đầu tiên', async () => {
    mockedGetGames.mockResolvedValue([])
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Bạn chưa có trò chơi nào' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tạo trò chơi đầu tiên' })).toHaveAttribute('href', '/games/new')
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('lỗi tải: thông báo có nút Thử lại', async () => {
    const user = userEvent.setup()
    mockedGetGames.mockRejectedValue(new Error('lỗi'))
    renderPage()

    // Thử lại 1 lần (cách nhau khoảng 1 giây) rồi mới báo lỗi.
    const alert = await screen.findByRole('alert', {}, { timeout: 4000 })
    mockedGetGames.mockResolvedValue(GAMES)
    await user.click(within(alert).getByRole('button', { name: 'Thử lại' }))

    expect(await screen.findByText('4 trò chơi')).toBeInTheDocument()
  })

  it('nút "+ Tạo trò chơi" ở đầu trang dẫn tới trang tạo game', async () => {
    renderPage()
    await screen.findByText('4 trò chơi')

    expect(screen.getByRole('link', { name: '+ Tạo trò chơi' })).toHaveAttribute('href', '/games/new')
  })

  it('nhân bản trò chơi: gọi POST /duplicate, báo kết quả và tải lại danh sách', async () => {
    const user = userEvent.setup()
    const copy = { ...GAMES[0], gameId: 'g-copy', title: 'Đếm số đến 10 (bản sao)', status: 'DRAFT' as const }
    mockedGetGames.mockResolvedValueOnce(GAMES).mockResolvedValue([copy, ...GAMES])
    mockedDuplicateGame.mockResolvedValue({
      gameId: 'g-copy',
      status: 'DRAFT',
      updatedAt: new Date().toISOString(),
      schemaVersion: '1.0.0',
      gameType: 'QUIZ',
      metadata: { title: 'Đếm số đến 10 (bản sao)', subject: 'MATH', gradeLevel: 'GRADE_1', topic: 'Số tự nhiên' },
      gameplaySettings: { hitboxScale: 1 },
      questions: [],
    })
    renderPage()
    await screen.findByText('4 trò chơi')

    await user.click(screen.getByRole('button', { name: 'Thêm thao tác cho Đếm số đến 10' }))
    await user.click(screen.getByRole('button', { name: 'Nhân bản' }))

    expect(mockedDuplicateGame).toHaveBeenCalledWith('g1')
    expect(await screen.findByText('Đã nhân bản "Đếm số đến 10". Bản sao "Đếm số đến 10 (bản sao)" được viền xanh trong kệ Đang soạn dở.')).toBeInTheDocument()
    const card = (await screen.findByText('Bản sao vừa tạo')).closest('article')
    expect(card).toHaveAttribute('id', 'card-g-copy')
    await waitFor(() => expect(card).toHaveFocus())
    expect(mockedGetGames).toHaveBeenCalledTimes(2)
  })

  const copy = { ...GAMES[0], gameId: 'g-copy', title: 'Đếm số đến 10 (bản sao)' }
  const copyResponse = {
    gameId: 'g-copy', status: 'DRAFT' as const, updatedAt: new Date().toISOString(), schemaVersion: '1.0.0' as const, gameType: 'QUIZ' as const,
    metadata: { title: copy.title, subject: 'MATH' as const, gradeLevel: 'GRADE_1' as const, topic: 'Số tự nhiên' }, gameplaySettings: { hitboxScale: 1 }, questions: [],
  }
  const duplicateFirst = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Thêm thao tác cho Đếm số đến 10' }))
    await user.click(screen.getByRole('button', { name: 'Nhân bản' }))
  }

  it('nhân bản ở kệ nháp sắp theo tên khi bản sao nằm ngoài trang đầu: vẫn hiện bản sao', async () => {
    const user = userEvent.setup()
    const drafts = [GAMES[0], ...manyDrafts(11)]
    const late = { ...copy, title: 'zzz (bản sao)' }
    mockedGetGames.mockResolvedValueOnce(drafts).mockResolvedValue([late, ...drafts])
    mockedDuplicateGame.mockResolvedValue({ ...copyResponse })
    renderPage('/workspace?status=DRAFT&sort=title')
    await screen.findByRole('button', { name: 'Thêm thao tác cho Đếm số đến 10' })

    await duplicateFirst(user)

    expect(await screen.findByText('Bản sao vừa tạo')).toBeInTheDocument()
  })

  it('gõ tìm kiếm trong lúc chờ nhân bản: giữ chữ đã gõ và không giành tiêu điểm', async () => {
    const user = userEvent.setup()
    mockedGetGames.mockResolvedValueOnce(GAMES).mockResolvedValue([copy, ...GAMES])
    let finish = () => {}
    mockedDuplicateGame.mockReturnValue(new Promise((resolve) => { finish = () => resolve({ ...copyResponse }) }))
    renderPage()
    await screen.findByText('4 trò chơi')

    await duplicateFirst(user)
    const search = screen.getByRole('searchbox', { name: 'Tìm trò chơi' })
    await user.type(search, 'dem')
    finish()

    expect(await screen.findByText('Bản sao vừa tạo')).toBeInTheDocument()
    expect(search).toHaveValue('dem')
    expect(search).toHaveFocus()
  })

  it('hủy xuất bản: yêu cầu xác nhận nêu rõ mã chia sẻ/QR sẽ vô hiệu; đồng ý mới gọi API', async () => {
    const user = userEvent.setup()
    mockedUnpublishGame.mockResolvedValue({
      gameId: 'g2',
      status: 'DRAFT',
      updatedAt: new Date().toISOString(),
      schemaVersion: '1.0.0',
      gameType: 'QUIZ',
      metadata: { title: 'Nhận biết chữ cái A Ă Â', subject: 'VIETNAMESE', gradeLevel: 'KINDERGARTEN', topic: 'Chữ cái' },
      gameplaySettings: { hitboxScale: 1 },
      questions: [],
    })
    renderPage()
    await screen.findByText('4 trò chơi')

    await user.click(screen.getByRole('button', { name: 'Thêm thao tác cho Nhận biết chữ cái A Ă Â' }))
    await user.click(screen.getByRole('button', { name: 'Hủy xuất bản' }))

    const dialog = screen.getByRole('dialog', { name: 'Hủy xuất bản trò chơi?' })
    expect(within(dialog).getByText(/Mã chia sẻ và mã QR hiện tại sẽ không còn truy cập được/)).toBeInTheDocument()

    // Bấm Giữ nguyên thì không gọi API.
    await user.click(within(dialog).getByRole('button', { name: 'Giữ nguyên' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(mockedUnpublishGame).not.toHaveBeenCalled()

    // Mở lại và xác nhận.
    await user.click(screen.getByRole('button', { name: 'Thêm thao tác cho Nhận biết chữ cái A Ă Â' }))
    await user.click(screen.getByRole('button', { name: 'Hủy xuất bản' }))
    const confirmDialog = screen.getByRole('dialog', { name: 'Hủy xuất bản trò chơi?' })
    await user.click(within(confirmDialog).getByRole('button', { name: 'Hủy xuất bản' }))

    expect(mockedUnpublishGame).toHaveBeenCalledWith('g2')
    expect(await screen.findByText('Đã hủy xuất bản "Nhận biết chữ cái A Ă Â" và chuyển về Bản nháp.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(mockedGetGames).toHaveBeenCalledTimes(2)
  })

  it('hủy xuất bản bị 409 (đang có phiên chơi): giữ hộp thoại mở và báo lỗi rõ ràng', async () => {
    const user = userEvent.setup()
    mockedUnpublishGame.mockRejectedValue(conflict())
    renderPage()
    await screen.findByText('4 trò chơi')

    await user.click(screen.getByRole('button', { name: 'Thêm thao tác cho Nhận biết chữ cái A Ă Â' }))
    await user.click(screen.getByRole('button', { name: 'Hủy xuất bản' }))
    const dialog = screen.getByRole('dialog', { name: 'Hủy xuất bản trò chơi?' })
    await user.click(within(dialog).getByRole('button', { name: 'Hủy xuất bản' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Trò chơi đang có phiên chơi chưa kết thúc hoặc đã ở trạng thái Bản nháp, chưa hủy xuất bản được.',
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
