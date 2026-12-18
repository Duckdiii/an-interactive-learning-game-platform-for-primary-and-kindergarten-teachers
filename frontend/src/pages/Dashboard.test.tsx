import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchClassrooms } from '../api/classroomsApi'
import { getGames } from '../api/gamesApi'
import { fetchTeacherProfile } from '../api/teacherProfileApi'
import type { TeacherProfile } from '../api/teacherProfileApi'
import { getHomeApi } from '../services/home'
import type { HomeApi, LiveSession, ReviewNeeded } from '../services/home'
import { RealHomeApi } from '../services/home/realHomeApi'
import { loginAsTeacher, makeGame, renderWithProviders } from '../test/renderWithApp'
import Dashboard from './Dashboard'

vi.mock('../api/gamesApi', () => ({ getGames: vi.fn() }))
vi.mock('../api/classroomsApi', () => ({ fetchClassrooms: vi.fn() }))
vi.mock('../api/teacherProfileApi', () => ({ fetchTeacherProfile: vi.fn() }))
vi.mock('../services/home', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/home')>()),
  getHomeApi: vi.fn(),
}))

const mockedGetGames = vi.mocked(getGames)
const mockedGetHomeApi = vi.mocked(getHomeApi)
const mockedFetchProfile = vi.mocked(fetchTeacherProfile)
const PROFILE: TeacherProfile = { school: null, textbook: null, voice: null, subject: null, gradeLevel: null }

const LIVE: LiveSession = {
  sessionId: 's1',
  gameId: 'g1',
  gameTitle: 'Đếm số đến 10',
  status: 'ACTIVE',
  participantCount: 24,
  currentQuestionIndex: 2,
  questionCount: 10,
}
const REVIEW: ReviewNeeded = {
  gameId: 'g2',
  gameTitle: 'Ghép chữ về gia đình',
  questionId: 'q1',
  questionText: 'CHỊ',
  correctRate: 0.408,
  commonWrong: { label: 'CHI', count: 9 },
}

function useSampleHome(live: LiveSession[] = [LIVE], review: ReviewNeeded[] = [REVIEW]) {
  const api: HomeApi = {
    listLiveSessions: () => Promise.resolve(live),
    listReviewNeeded: () => Promise.resolve(review),
    getGameInsights: () => Promise.reject(new Error('không dùng ở Trang chủ')),
    getQuestionInsights: () => Promise.reject(new Error('không dùng ở Trang chủ')),
  }
  mockedGetHomeApi.mockResolvedValue(api)
}

const renderDashboard = () =>
  renderWithProviders(
    <Routes>
      <Route path="/" element={<Dashboard />} />
    </Routes>,
  )

describe('Trang chủ giáo viên', () => {
  beforeEach(() => {
    loginAsTeacher()
    useSampleHome()
    vi.mocked(fetchClassrooms).mockResolvedValue([])
    mockedFetchProfile.mockResolvedValue(PROFILE)
  })
  afterEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it.each([
    ['MALE', 'Nguyễn Văn An', 'Chào thầy An'],
    ['FEMALE', 'Nguyễn Thị Lan', 'Chào cô Lan'],
    ['OTHER', 'Nguyễn Minh An', 'Chào An'],
    ['PREFER_NOT_TO_SAY', 'Nguyễn Minh An', 'Chào An'],
    [null, 'Nguyễn Minh An', 'Chào An'],
    [undefined, 'Nguyễn Minh An', 'Chào An'],
  ] as const)('dùng cách xưng hô theo hồ sơ %s của %s', async (gender, fullName, greeting) => {
    loginAsTeacher(fullName)
    mockedGetGames.mockResolvedValue([])
    mockedFetchProfile.mockResolvedValue({ ...PROFILE, gender })
    const { queryClient } = renderDashboard()

    await waitFor(() => expect(queryClient.getQueryState(['teacherProfile', 't1'])?.status).toBe('success'))
    expect(screen.getByRole('heading', { level: 1, name: `${greeting}, hôm nay lớp mình học gì?` })).toBeInTheDocument()
  })

  it('chào bằng tên khi lần tải lại hồ sơ thất bại', async () => {
    mockedGetGames.mockResolvedValue([])
    mockedFetchProfile.mockResolvedValue({ ...PROFILE, gender: 'FEMALE' })
    const { queryClient } = renderDashboard()
    await screen.findByRole('heading', { level: 1, name: 'Chào cô Lan, hôm nay lớp mình học gì?' })

    mockedFetchProfile.mockRejectedValue(new Error('Mất kết nối'))
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: ['teacherProfile', 't1'] })
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'Chào Lan, hôm nay lớp mình học gì?' })).toBeInTheDocument()
  })

  it('thư viện trống (giáo viên mới): vẫn có chip gợi ý chủ đề và chip "Tạo ngẫu nhiên" tới /games/new?random=1', async () => {
    mockedGetGames.mockResolvedValue([])
    renderDashboard()
    const suggestions = within(await screen.findByRole('list', { name: 'Gợi ý chủ đề' }))

    expect(suggestions.getAllByRole('link').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole('link', { name: /Tạo ngẫu nhiên/ })).toHaveAttribute('href', '/games/new?random=1')
  })

  it('không có họ tên thì chỉ chào chung, không in "undefined"', () => {
    localStorage.clear()
    mockedGetGames.mockResolvedValue([])
    renderDashboard()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Xin chào, hôm nay lớp mình học gì\?$/)
  })

  it('tạo game ở trang riêng: "Tạo trò chơi" và ô "+ Mới" trên bục giảng dẫn tới /games/new', async () => {
    mockedGetGames.mockResolvedValue([])
    renderDashboard()

    expect(screen.getByRole('link', { name: 'Tạo trò chơi' })).toHaveAttribute('href', '/games/new')
    expect(await screen.findByRole('link', { name: '+ Mới: tạo trò chơi mới' })).toHaveAttribute('href', '/games/new')
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.getByRole('link', { name: 'Trình chiếu một game' })).toHaveAttribute('href', '/workspace')
  })

  it('chip gợi ý: 4 gợi ý bám khối lớp, môn gần đây, bấm sang Tạo game mới với ô mô tả điền sẵn', async () => {
    mockedGetGames.mockResolvedValue([makeGame(1, { gradeLevel: 'GRADE_1', subject: 'VIETNAMESE', title: 'Bài riêng' })])
    renderDashboard()
    const topics = within(screen.getByRole('list', { name: 'Gợi ý chủ đề' }))

    await screen.findByText('Bài riêng')
    const links = topics.getAllByRole('link').filter((link) => link.getAttribute('href')?.includes('idea='))
    expect(links).toHaveLength(4)
    expect(links[0]).toHaveTextContent('Tiếng Việt · Lớp 1')
    const url = new URL(links[0].getAttribute('href') ?? '', 'http://localhost')
    expect(url.pathname).toBe('/games/new')
    expect(url.searchParams.get('idea')).toBeTruthy()
    expect(url.searchParams.get('grade')).toBe('GRADE_1')
    expect(url.searchParams.get('subject')).toBe('VIETNAMESE')
  })

  it('đang tải hiện đúng một vùng trạng thái cho trình đọc màn hình', () => {
    mockedGetGames.mockReturnValue(new Promise(() => {}))
    renderDashboard()

    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveAccessibleName('Đang tải trò chơi')
  })

  it('"Soạn dở" chỉ có bản nháp, mới cập nhật nhất lên đầu và tối đa 3', async () => {
    const hours = (n: number) => new Date(Date.now() - n * 3_600_000).toISOString()
    mockedGetGames.mockResolvedValue([
      makeGame(1, { title: 'Nháp cũ nhất', updatedAt: hours(50) }),
      makeGame(2, { title: 'Nháp mới nhất', updatedAt: hours(1) }),
      makeGame(3, { title: 'Đã đăng mới', status: 'PUBLISHED', shareCode: 'ABC123', updatedAt: hours(0.5) }),
      makeGame(4, { title: 'Nháp giữa', updatedAt: hours(10) }),
      makeGame(5, { title: 'Nháp thứ tư', updatedAt: hours(20) }),
    ])
    renderDashboard()
    const section = within(screen.getByRole('region', { name: 'Soạn dở' }))
    await section.findByText('Nháp mới nhất')

    const titles = section.getAllByText(/^Nháp/).map((item) => item.textContent)
    expect(titles).toEqual(['Nháp mới nhất', 'Nháp giữa', 'Nháp thứ tư'])
    expect(section.queryByText('Đã đăng mới')).toBeNull()
    expect(section.queryByText('Nháp cũ nhất')).toBeNull()
    expect(section.getByRole('link', { name: 'Xem tất cả' })).toHaveAttribute('href', '/workspace?status=DRAFT')
  })

  it('chỉ có game đã đăng thì nói rõ không có bản nháp dở dang', async () => {
    mockedGetGames.mockResolvedValue([makeGame(1, { status: 'PUBLISHED', shareCode: 'ABC123' })])
    renderDashboard()

    expect(await screen.findByText('Chưa có bản nháp đang soạn dở.')).toBeInTheDocument()
  })

  it('vở tải sau khi mở trang hơn một giây hiện ngay ở vị trí cuối', async () => {
    const clock = vi.spyOn(performance, 'now').mockReturnValue(0)
    let resolveGames!: (games: ReturnType<typeof makeGame>[]) => void
    mockedGetGames.mockReturnValue(new Promise((resolve) => { resolveGames = resolve }))

    try {
      renderDashboard()
      expect(screen.getByRole('status')).toBeInTheDocument()
      clock.mockReturnValue(1200)
      resolveGames([makeGame(1, { title: 'Bản nháp tải muộn' })])

      const draft = await screen.findByRole('link', { name: /Bản nháp tải muộn/ })
      expect(draft.closest('li')).toHaveStyle({ animation: 'none' })
    } finally {
      clock.mockRestore()
    }
  })

  it('lỗi mạng: thông báo kiểm tra mạng và nút Thử lại gọi lại API', async () => {
    const user = userEvent.setup()
    mockedGetGames.mockRejectedValue(new AxiosError('Network Error', 'ERR_NETWORK'))
    renderDashboard()

    // Thử lại 1 lần (cách nhau khoảng 1 giây) rồi mới báo lỗi.
    const alert = await screen.findByRole('alert', {}, { timeout: 4000 })
    expect(alert).toHaveTextContent('Không thể tải danh sách trò chơi')
    expect(alert).toHaveTextContent('Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.')

    mockedGetGames.mockResolvedValue([makeGame(1, { title: 'Đã tải lại' })])
    await user.click(within(alert).getByRole('button', { name: 'Thử lại' }))

    expect(await screen.findByText('Đã tải lại')).toBeInTheDocument()
  })

  it('quá hạn (máy chủ treo) báo câu riêng và không thử lại', async () => {
    mockedGetGames.mockRejectedValue(new AxiosError('timeout', 'ECONNABORTED'))
    renderDashboard()

    expect(await screen.findByRole('alert')).toHaveTextContent('Máy chủ phản hồi quá chậm')
    expect(mockedGetGames).toHaveBeenCalledTimes(1)
  })

  it('"Sẵn sàng chiếu" liệt kê game đã đăng, mở trang trình chiếu ở thẻ mới', async () => {
    mockedGetGames.mockResolvedValue([
      makeGame(1, { gameId: 'p1', title: 'Đã đăng', status: 'PUBLISHED', shareCode: 'ABC123' }),
      makeGame(2, { title: 'Còn nháp' }),
    ])
    renderDashboard()
    const ready = within(screen.getByRole('region', { name: 'Sẵn sàng chiếu' }))

    const link = await ready.findByRole('link', { name: /Đã đăng/ })
    expect(link).toHaveAttribute('href', '/present/p1')
    expect(link).toHaveAttribute('target', '_blank')
    expect(ready.queryByText('Còn nháp')).toBeNull()
  })

  it('"Lớp của tôi" hiện tên lớp bấm được và lối vào trang quản lý lớp', async () => {
    vi.mocked(fetchClassrooms).mockResolvedValue([{ classroomId: 'c1', className: 'Lớp 1A' }])
    mockedGetGames.mockResolvedValue([])
    renderDashboard()
    const classes = within(screen.getByRole('region', { name: 'Lớp của tôi' }))

    expect(await classes.findByRole('link', { name: 'Lớp 1A' })).toHaveAttribute('href', '/classrooms')
    expect(classes.getByRole('link', { name: 'Quản lý lớp' })).toHaveAttribute('href', '/classrooms')
  })

  it('cây chỉ bảng lia theo chuột trong toàn bộ Dashboard và quay về ống khi rời đi', async () => {
    const user = userEvent.setup()
    mockedGetGames.mockResolvedValue([])
    renderDashboard()
    const pointer = screen.getByTestId('pointer')
    expect(pointer).toHaveAttribute('data-aiming', 'false')

    // Rê chuột vào nút trên bảng lớn
    await user.hover(screen.getByRole('link', { name: 'Tạo trò chơi' }))
    expect(pointer).toHaveAttribute('data-aiming', 'true')

    // Rê sang vùng không phải nút/link (tiêu đề) hoặc sang cột phải (Bảng ghim) vẫn tiếp tục lia theo
    await user.hover(screen.getByRole('heading', { level: 1 }))
    expect(pointer).toHaveAttribute('data-aiming', 'true')
    await user.hover(screen.getByRole('region', { name: 'Bảng ghim' }))
    expect(pointer).toHaveAttribute('data-aiming', 'true')

    // Rời khỏi giao diện Dashboard thì cây gậy quay về ống
    await user.unhover(screen.getByRole('region', { name: 'Bảng ghim' }))
    expect(pointer).toHaveAttribute('data-aiming', 'false')

    // Bàn phím: Tab tới nút/link thì cây gậy cũng chỉ vào mục đang focus
    await user.tab()
    expect(pointer).toHaveAttribute('data-aiming', 'true')
  })

  it('đồng hồ, cửa sổ và chậu cây kích hoạt từ màn hình laptop (1280px) thay vì ẩn đến 1700px', () => {
    const matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(min-width: 1280px)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    const original = window.matchMedia
    window.matchMedia = matchMedia
    mockedGetGames.mockResolvedValue([])

    try {
      const { container } = renderDashboard()
      expect(matchMedia).toHaveBeenCalledWith('(min-width: 1280px)')
      const clock = container.querySelector('.classroom-clock')
      const wallDecor = clock?.closest('[aria-hidden="true"]')
      expect(wallDecor).toHaveClass('xl:flex')
      expect(wallDecor?.className).not.toContain('1700px')
    } finally {
      window.matchMedia = original
    }
  })

  it('"Sẵn sàng chiếu" và "Lớp của tôi" chỉ giữ 3 mục', async () => {
    vi.mocked(fetchClassrooms).mockResolvedValue([1, 2, 3, 4].map((n) => ({ classroomId: `c${n}`, className: `Lớp ${n}` })))
    mockedGetGames.mockResolvedValue(
      [1, 2, 3, 4].map((n) => makeGame(n, { title: `Đăng ${n}`, status: 'PUBLISHED', shareCode: `CODE0${n}` })),
    )
    renderDashboard()
    const ready = within(screen.getByRole('region', { name: 'Sẵn sàng chiếu' }))
    const classes = within(screen.getByRole('region', { name: 'Lớp của tôi' }))
    await classes.findByText('Lớp 1')

    expect(await ready.findAllByRole('listitem')).toHaveLength(3)
    expect(classes.getAllByRole('listitem')).toHaveLength(3)
  })

  describe('Bảng ghim', () => {
    const board = () => within(screen.getByRole('region', { name: 'Bảng ghim' }))

    it('giấy "Đang chơi": số bạn, câu 3/10 và nút "Vào phòng" khóa kèm "Sắp có"', async () => {
      mockedGetGames.mockResolvedValue([])
      renderDashboard()

      expect(await board().findByText('Đếm số đến 10')).toBeInTheDocument()
      expect(board().getByText('Phòng đang chạy · 24 bạn · câu 3/10')).toBeInTheDocument()
      const enter = board().getByRole('button', { name: 'Vào phòng: Đếm số đến 10' })

      expect(enter).toBeDisabled()
      expect(enter).toHaveAccessibleDescription('Sắp có')
    })

    it('thiếu số câu thì bỏ vế "câu ..."', async () => {
      useSampleHome([{ ...LIVE, currentQuestionIndex: null }])
      mockedGetGames.mockResolvedValue([])
      renderDashboard()

      expect(await screen.findByText('Phòng đang chạy · 24 bạn')).toBeInTheDocument()
    })

    it('giấy "Cần ôn": % làm tròn, nhãn hay nhầm, link tạo game ôn tập chỉ mang tên game và link xem kết quả', async () => {
      mockedGetGames.mockResolvedValue([])
      renderDashboard()

      expect(await board().findByText('“CHỊ” trong game Ghép chữ về gia đình')).toBeInTheDocument()
      expect(board().getByText('Chỉ 41% đúng · hay nhầm thành “CHI”')).toBeInTheDocument()

      const url = new URL(board().getByRole('link', { name: 'Tạo game ôn tập' }).getAttribute('href') ?? '', 'http://localhost')
      expect(url.pathname).toBe('/games/new')
      expect(url.searchParams.get('idea')).toBe('Ôn tập: Ghép chữ về gia đình')
      expect(board().getByRole('link', { name: 'Xem kết quả: Ghép chữ về gia đình' })).toHaveAttribute('href', '/results?gameId=g2')
    })

    it('thiếu commonWrong thì bỏ vế "hay nhầm"', async () => {
      useSampleHome([], [{ ...REVIEW, commonWrong: null }])
      mockedGetGames.mockResolvedValue([])
      renderDashboard()

      expect(await screen.findByText('Chỉ 41% đúng')).toBeInTheDocument()
    })

    it('giấy "Kết quả" cho game đã đăng gần nhất', async () => {
      useSampleHome([], [])
      mockedGetGames.mockResolvedValue([
        makeGame(1, { title: 'Đăng cũ', status: 'PUBLISHED', shareCode: 'AAA111', updatedAt: '2026-01-01T00:00:00Z' }),
        makeGame(2, { title: 'Đăng mới', status: 'PUBLISHED', shareCode: 'BBB222', updatedAt: '2026-02-01T00:00:00Z' }),
      ])
      renderDashboard()

      const link = await board().findByRole('link', { name: 'Xem kết quả: Đăng mới' })
      expect(link.getAttribute('href')).toMatch(/^\/results\?gameId=/)
      expect(board().queryByText('Đăng cũ')).toBeNull()
    })

    it('ghim tối đa 3 tờ', async () => {
      useSampleHome(
        [1, 2, 3].map((n) => ({ ...LIVE, sessionId: `s${n}`, gameTitle: `Phòng ${n}` })),
        [1, 2].map((n) => ({ ...REVIEW, questionId: `q${n}` })),
      )
      mockedGetGames.mockResolvedValue([])
      renderDashboard()

      await board().findByText('Phòng 1')
      expect(board().getAllByRole('listitem')).toHaveLength(3)
    })

    it('API thật chưa hỗ trợ và chưa đăng game: bảng trống bình thường, không báo lỗi', async () => {
      // "Đang chơi" chưa có endpoint (NotSupported); "Cần ôn" gọi mạng thật nên chặn lại bằng danh sách rỗng.
      const api = new RealHomeApi()
      vi.spyOn(api, 'listReviewNeeded').mockResolvedValue([])
      mockedGetHomeApi.mockResolvedValue(api)
      mockedGetGames.mockResolvedValue([])
      renderDashboard()

      expect(await board().findByText(/Bảng ghim còn trống/)).toBeInTheDocument()
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('danh sách game còn tải thì chưa nói bảng trống (có thể sắp có giấy "Kết quả")', async () => {
      useSampleHome([], [])
      mockedGetGames.mockReturnValue(new Promise(() => {}))
      renderDashboard()

      // Chờ hai query của bảng ghim xong (khối chờ biến mất) rồi mới kiểm câu "trống".
      await waitFor(() => expect(board().queryByText(/Bảng ghim còn trống/)).toBeNull())
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(board().queryByText(/Bảng ghim còn trống/)).toBeNull()
    })

    it('lỗi khác hiện thông báo gọn trong bảng', async () => {
      mockedGetHomeApi.mockResolvedValue({
        listLiveSessions: () => Promise.reject(new Error('boom')),
        listReviewNeeded: () => Promise.resolve([]),
        getGameInsights: () => Promise.reject(new Error('không dùng ở Trang chủ')),
        getQuestionInsights: () => Promise.reject(new Error('không dùng ở Trang chủ')),
      })
      mockedGetGames.mockResolvedValue([])
      renderDashboard()

      expect(await board().findByRole('alert', {}, { timeout: 4000 })).toHaveTextContent('Chưa tải được mục này')
      expect(board().queryByText(/Bảng ghim còn trống/)).toBeNull()
    })
  })
})
