import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SettingsMenu from '../components/settings/SettingsMenu'
import DisplayPreferencesProvider from '../context/DisplayPreferencesContext'
import { fetchClassrooms } from '../api/classroomsApi'
import { getGames } from '../api/gamesApi'
import { getHomeApi } from '../services/home'
import type { GameInsights, HomeApi, InsightsRange, InsightsSessionType, QuestionInsightDetail } from '../services/home'
import { HomeApiNotSupportedError } from '../services/home/HomeApi'
import { loginAsTeacher, makeGame, renderWithProviders } from '../test/renderWithApp'
import ResultsPage from './ResultsPage'

vi.mock('../api/gamesApi', () => ({ getGames: vi.fn() }))
vi.mock('../api/classroomsApi', () => ({ fetchClassrooms: vi.fn(), createClassroom: vi.fn(), deleteClassroom: vi.fn() }))
vi.mock('../services/home', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/home')>()),
  getHomeApi: vi.fn(),
}))

const mockedGetGames = vi.mocked(getGames)
const mockedFetchClassrooms = vi.mocked(fetchClassrooms)
const mockedGetHomeApi = vi.mocked(getHomeApi)

const PUBLISHED = makeGame(1, { status: 'PUBLISHED', title: 'Ghép chữ về gia đình', subject: 'VIETNAMESE', gradeLevel: 'GRADE_1' })
const DRAFT = makeGame(2, { status: 'DRAFT', title: 'Bản nháp chưa đăng' })

const INSIGHTS: GameInsights = {
  playCount: 26,
  correctRate: 0.72,
  avgAttemptsPerQuestion: 1.6,
  completionRate: 0.85,
  lowSample: false,
  avgScore: 240,
  questions: [
    { questionId: 'q1', order: 1, text: 'MẸ', answeredCount: 26, correctRate: 0.92, avgAttempts: 1.1, needsReview: false, commonWrong: [] },
    {
      questionId: 'q4',
      order: 4,
      text: 'CHỊ',
      answeredCount: 26,
      correctRate: 0.408,
      avgAttempts: 2.1,
      needsReview: true,
      commonWrong: [{ label: 'ghép thành “CHI”', count: 9 }],
    },
  ],
}

const DETAIL: QuestionInsightDetail = {
  questionId: 'q4',
  order: 4,
  text: 'CHỊ',
  answeredCount: 26,
  correctRate: 0.408,
  needsReview: true,
  distribution: [
    { label: 'chị', count: 11, correct: true },
    { label: 'chi', count: 9, correct: false },
  ],
  otherCount: 4,
  noAnswerCount: 2,
}

function useInsights(
  produce: (sessionType?: InsightsSessionType, range?: InsightsRange) => Promise<GameInsights>,
  detail: () => Promise<QuestionInsightDetail> = () => Promise.resolve(DETAIL),
) {
  const getGameInsights = vi.fn((_gameId: string, sessionType?: InsightsSessionType, range?: InsightsRange) =>
    produce(sessionType, range),
  )
  const getQuestionInsights = vi.fn(detail)
  const api: HomeApi = {
    listLiveSessions: () => Promise.resolve([]),
    listReviewNeeded: () => Promise.resolve([]),
    getGameInsights,
    getQuestionInsights,
  }
  mockedGetHomeApi.mockResolvedValue(api)

  return Object.assign(getGameInsights, { getQuestionInsights })
}

function LocationProbe() {
  const location = useLocation()

  return <p data-testid="where">{location.pathname + location.search}</p>
}

const renderResults = (path = '/results') =>
  renderWithProviders(
    <>
      <Routes>
        <Route path="/results" element={<ResultsPage />} />
        <Route path="*" element={<p>trang khác</p>} />
      </Routes>
      <LocationProbe />
    </>,
    path,
  )

describe('Trang Kết quả', () => {
  beforeEach(() => {
    loginAsTeacher()
    mockedGetGames.mockResolvedValue([PUBLISHED, DRAFT])
    mockedFetchClassrooms.mockResolvedValue([])
    useInsights(() => Promise.resolve(INSIGHTS))
  })
  afterEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  describe('chưa chọn game', () => {
    it('chỉ liệt kê game đã đăng, mỗi game dẫn tới ?gameId=', async () => {
      renderResults()

      expect(await screen.findByRole('heading', { level: 1, name: 'Kết quả' })).toBeInTheDocument()
      const section = await screen.findByRole('region', { name: 'Các trò chơi khác' })
      const links = within(section).getAllByRole('link')

      expect(screen.getByRole('heading', { name: 'Chưa có lượt chơi ở lớp' })).toBeInTheDocument()
      expect(links).toHaveLength(1)
      expect(links[0]).toHaveTextContent('Ghép chữ về gia đình')
      expect(links[0]).toHaveAttribute('href', '/results?gameId=g1')
      expect(screen.queryByText('Bản nháp chưa đăng')).toBeNull()
    })

    it('game lớp đã chơi lên mục riêng, chơi gần nhất trước, kèm số lần chơi', async () => {
      const older = makeGame(3, { status: 'PUBLISHED', title: 'Đếm quả táo', playCount: 2, lastPlayedAt: '2026-11-01T08:00:00Z' })
      const newer = makeGame(4, { status: 'PUBLISHED', title: 'Tìm con vật', playCount: 5, lastPlayedAt: '2026-12-01T08:00:00Z' })
      mockedGetGames.mockResolvedValue([PUBLISHED, older, newer])
      renderResults()

      const played = await screen.findByRole('region', { name: 'Lớp đã chơi' })
      const links = within(played).getAllByRole('link')
      expect(links.map((link) => link.querySelector('span')?.textContent)).toEqual(['Tìm con vật', 'Đếm quả táo'])
      expect(links[0]).toHaveTextContent(/Lớp đã chơi 5 lần · lần cuối/)
      expect(within(screen.getByRole('region', { name: 'Các trò chơi khác' })).getAllByRole('link')).toHaveLength(1)
    })

    it('chỉ có bản nháp thì hướng dẫn quay lại kệ nháp', async () => {
      mockedGetGames.mockResolvedValue([DRAFT])
      renderResults()

      expect(await screen.findByText('Cô chưa đăng trò chơi nào')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Tới Trò chơi của tôi' })).toHaveAttribute('href', '/workspace?status=DRAFT')
    })

    it('chưa có trò chơi nào thì hướng dẫn tạo trò chơi đầu tiên', async () => {
      mockedGetGames.mockResolvedValue([])
      renderResults()

      expect(await screen.findByRole('heading', { name: 'Cô chưa có trò chơi nào' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Tạo trò chơi đầu tiên' })).toHaveAttribute('href', '/games/new')
    })

    it('lỗi tải danh sách: có nút Thử lại', async () => {
      mockedGetGames.mockRejectedValue(new Error('boom'))
      renderResults()

      const alert = await screen.findByRole('alert', {}, { timeout: 4000 })
      expect(within(alert).getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
    })
  })

  describe('đã chọn game', () => {
    it('hiện 4 chỉ số kiểu Việt Nam, trạm trên bản đồ, câu cần ôn kèm lỗi hay gặp và một h1', async () => {
      renderResults('/results?gameId=g1')

      expect(await screen.findByRole('heading', { level: 1, name: 'Ghép chữ về gia đình' })).toBeInTheDocument()
      expect(await screen.findByText('26')).toBeInTheDocument()
      expect(screen.getByText('72%')).toBeInTheDocument()
      expect(screen.getByText('1,6')).toBeInTheDocument()
      expect(screen.getByText('85%')).toBeInTheDocument()
      expect(screen.getByText('bạn về đích')).toBeInTheDocument()
      expect(screen.getByText('Về đích 85%')).toBeInTheDocument()
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)

      expect(screen.getByRole('button', { name: 'Câu 1: MẸ, 92% đúng. Xem chi tiết câu 1' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Câu 4: CHỊ, 41% đúng, cần ôn lại. Xem chi tiết câu 4' })).toBeInTheDocument()

      const review = within(screen.getByRole('region', { name: 'Cần ôn lại' }))
      expect(review.getByText('Câu 4: “CHỊ”')).toBeInTheDocument()
      expect(review.getByText('Chỉ 41% bạn đúng. Lỗi hay gặp: ghép thành “CHI”.')).toBeInTheDocument()
      expect(screen.getByText(/biệt danh học sinh tự động xóa khi đóng phòng/)).toBeInTheDocument()
    })

    it('nút làm game ôn chỉ mang tên game, khối lớp và môn, không có câu trả lời của học sinh', async () => {
      renderResults('/results?gameId=g1')
      const link = await screen.findByRole('link', { name: 'Làm game ôn câu 4' })
      const url = new URL(link.getAttribute('href') ?? '', 'http://localhost')

      expect(url.pathname).toBe('/games/new')
      expect(url.searchParams.get('idea')).toBe('Ôn tập: Ghép chữ về gia đình')
      expect(url.searchParams.get('grade')).toBe('GRADE_1')
      expect(url.searchParams.get('subject')).toBe('VIETNAMESE')
      expect(link.getAttribute('href')).not.toMatch(/CHI|CHỊ/)
      expect(screen.queryByText(/AI soạn từ lỗi/)).toBeNull()
    })

    it('đặt Cần ôn lại cạnh tổng quan, mở chi tiết với bộ lọc hiện tại rồi trả tiêu điểm khi đóng', async () => {
      const user = userEvent.setup()
      const requests = useInsights(() => Promise.resolve(INSIGHTS))
      renderResults('/results?gameId=g1&type=TEAM&from=2026-11-01')

      const review = await screen.findByRole('region', { name: 'Cần ôn lại' })
      expect(screen.getByRole('region', { name: 'Cả hành trình' }).nextElementSibling).toBe(review)
      const map = screen.getByRole('region', { name: 'Bản đồ hành trình' })
      expect(review.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      const open = within(review).getByRole('button', { name: 'Xem chi tiết câu 4: CHỊ' })
      expect(open).toHaveAccessibleDescription('Chỉ 41% bạn đúng. Lỗi hay gặp: ghép thành “CHI”.')
      expect(requests.getQuestionInsights).not.toHaveBeenCalled()
      await user.click(open)

      const detail = await screen.findByRole('region', { name: 'Chi tiết câu 4' })
      await within(detail).findByText('Các đáp án học sinh chọn')
      expect(requests.getQuestionInsights).toHaveBeenCalledWith('g1', 'q4', 'TEAM', { from: '2026-11-01', to: undefined, classroomId: undefined })
      expect(open).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByRole('heading', { name: 'Trạm đang chọn' })).toHaveFocus()

      await user.click(within(detail).getByRole('button', { name: 'Đóng' }))
      expect(open).toHaveFocus()
      expect(open).toHaveAttribute('aria-expanded', 'false')
    })

    it('thiếu commonWrong thì bỏ vế "Lỗi hay gặp"', async () => {
      useInsights(() =>
        Promise.resolve({ ...INSIGHTS, questions: [{ ...INSIGHTS.questions[1], commonWrong: [] }] }),
      )
      renderResults('/results?gameId=g1')

      expect(await screen.findByText('Chỉ 41% bạn đúng.')).toBeInTheDocument()
    })

    it('không có câu nào cần ôn thì báo tích cực và không có nút ôn tập', async () => {
      useInsights(() => Promise.resolve({ ...INSIGHTS, questions: [INSIGHTS.questions[0]] }))
      renderResults('/results?gameId=g1')

      expect(await screen.findByText('Lớp đi trót lọt cả hành trình, chưa có câu cần ôn.')).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /Làm game ôn/ })).toBeNull()
    })

    it('ít lượt chơi và chưa câu nào cần ôn: nói chưa đủ số liệu, không khen cả lớp', async () => {
      useInsights(() => Promise.resolve({ ...INSIGHTS, lowSample: true, questions: [INSIGHTS.questions[0]] }))
      renderResults('/results?gameId=g1')

      expect(await screen.findByText('Số lượt chơi còn ít nên chưa đủ để chỉ ra câu cần ôn.')).toBeInTheDocument()
      expect(screen.queryByText(/Lớp đi trót lọt/)).toBeNull()
    })

    it('nhiều hơn 3 trạm cần ôn: chỉ nêu 3 trạm yếu nhất, nút nói số trạm', async () => {
      const weak = (order: number, correctRate: number) => ({ ...INSIGHTS.questions[1], questionId: `w${order}`, order, text: `T${order}`, correctRate })
      useInsights(() => Promise.resolve({ ...INSIGHTS, questions: [weak(2, 0.3), weak(3, 0.45), weak(5, 0.2), weak(6, 0.4)] }))
      renderResults('/results?gameId=g1')

      const review = within(await screen.findByRole('region', { name: 'Cần ôn lại' }))
      expect(review.getAllByText(/^Câu [0-9]: /).map((item) => item.textContent)).toEqual(['Câu 5: “T5”', 'Câu 2: “T2”', 'Câu 6: “T6”'])
      expect(review.getByText('Còn 1 câu cần ôn khác.')).toBeInTheDocument()
      expect(review.getByRole('link', { name: 'Làm game ôn 4 câu yếu nhất' })).toBeInTheDocument()
    })

    it('hơn 10 câu cần ôn: game ôn tập nhận 10 câu yếu nhất, nút nói đúng 10 câu', async () => {
      const weak = (order: number) => ({ ...INSIGHTS.questions[1], questionId: `w${order}`, order, text: `T${order}`, correctRate: order / 100 })
      // Câu 11 và 12 có tỉ lệ đúng cao nhất trong nhóm nên bị bỏ; câu 1 yếu nhất phải có mặt.
      useInsights(() => Promise.resolve({ ...INSIGHTS, questions: Array.from({ length: 12 }, (_, index) => weak(index + 1)) }))
      renderResults('/results?gameId=g1')

      const link = await screen.findByRole('link', { name: 'Làm game ôn 10 câu yếu nhất' })
      const ids = new URL(link.getAttribute('href') ?? '', 'http://localhost').searchParams.get('reviewQ')?.split(',')
      expect(ids).toHaveLength(10)
      expect(ids).toContain('w1')
      expect(ids).not.toContain('w12')
    })

    it('chip lọc đổi sessionType, số liệu và địa chỉ (?type=)', async () => {
      const user = userEvent.setup()
      const fetchInsights = useInsights((sessionType) =>
        Promise.resolve(sessionType === 'TEAM' ? { ...INSIGHTS, playCount: 18 } : INSIGHTS),
      )
      renderResults('/results?gameId=g1')
      await screen.findByText('26')
      const group = screen.getByRole('group', { name: 'Lọc theo loại lượt chơi' })

      expect(within(group).getByRole('button', { name: 'Tất cả lượt' })).toHaveAttribute('aria-pressed', 'true')
      expect(fetchInsights).toHaveBeenLastCalledWith('g1', undefined)

      await user.click(within(group).getByRole('button', { name: 'Thi đấu theo đội' }))

      expect(await screen.findByText('18')).toBeInTheDocument()
      expect(fetchInsights).toHaveBeenLastCalledWith('g1', 'TEAM')
      expect(within(group).getByRole('button', { name: 'Thi đấu theo đội' })).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByTestId('where')).toHaveTextContent('/results?gameId=g1&type=TEAM')

      await user.click(within(group).getByRole('button', { name: 'Tất cả lượt' }))
      expect(screen.getByTestId('where')).toHaveTextContent(/^\/results\?gameId=g1$/)
    })

    it('?type=SELF trên địa chỉ chọn sẵn chip Chơi ở nhà', async () => {
      const fetchInsights = useInsights(() => Promise.resolve(INSIGHTS))
      renderResults('/results?gameId=g1&type=SELF')

      expect(await screen.findByRole('button', { name: 'Chơi ở nhà', pressed: true })).toBeInTheDocument()
      expect(fetchInsights).toHaveBeenCalledWith('g1', 'SELF')
    })

    it('lowSample hiện cảnh báo "số lượt chơi còn ít", không có thì không hiện', async () => {
      useInsights(() => Promise.resolve({ ...INSIGHTS, lowSample: true }))
      const first = renderResults('/results?gameId=g1')

      expect(await screen.findByRole('note')).toHaveTextContent('Số lượt chơi còn ít, số liệu chỉ mang tính tham khảo.')
      first.unmount()

      useInsights(() => Promise.resolve(INSIGHTS))
      renderResults('/results?gameId=g1')
      await screen.findByText('26')
      expect(screen.queryByRole('note')).toBeNull()
    })

    it('lọc theo khoảng ngày: gửi from/to, giữ trên địa chỉ, có nút xóa lọc', async () => {
      const user = userEvent.setup()
      const fetchInsights = useInsights(() => Promise.resolve(INSIGHTS))
      renderResults('/results?gameId=g1')
      await screen.findByText('26')

      fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-11-01' } })

      await waitFor(() =>
        expect(fetchInsights).toHaveBeenLastCalledWith('g1', undefined, { from: '2026-11-01', to: undefined }),
      )
      expect(screen.getByTestId('where')).toHaveTextContent('/results?gameId=g1&from=2026-11-01')

      await user.click(screen.getByRole('button', { name: 'Xóa lọc ngày' }))
      expect(screen.getByTestId('where')).toHaveTextContent(/^\/results\?gameId=g1$/)
    })

    it('chưa có lớp nào thì không hiện ô chọn lớp', async () => {
      renderResults('/results?gameId=g1')
      await screen.findByText('26')

      expect(screen.queryByLabelText('Lớp')).toBeNull()
    })

    it('có lớp thì chọn lớp gửi classroomId, giữ trên địa chỉ, chọn "Tất cả các lớp" thì bỏ', async () => {
      const user = userEvent.setup()
      mockedFetchClassrooms.mockResolvedValue([
        { classroomId: 'class-1a', className: 'Lớp 1A' },
        { classroomId: 'class-1b', className: 'Lớp 1B' },
      ])
      const fetchInsights = useInsights(() => Promise.resolve(INSIGHTS))
      renderResults('/results?gameId=g1')
      await screen.findByText('26')

      await user.selectOptions(await screen.findByLabelText('Lớp'), 'class-1a')

      await waitFor(() =>
        expect(fetchInsights).toHaveBeenLastCalledWith('g1', undefined, {
          from: undefined,
          to: undefined,
          classroomId: 'class-1a',
        }),
      )
      expect(screen.getByTestId('where')).toHaveTextContent('/results?gameId=g1&classroomId=class-1a')

      await user.selectOptions(screen.getByLabelText('Lớp'), '')
      expect(screen.getByTestId('where')).toHaveTextContent(/^\/results\?gameId=g1$/)
    })

    it('lớp trên địa chỉ đã bị xóa (không còn trong danh sách) thì bỏ bộ lọc', async () => {
      mockedFetchClassrooms.mockResolvedValue([{ classroomId: 'class-1b', className: 'Lớp 1B' }])
      const fetchInsights = useInsights(() => Promise.resolve(INSIGHTS))
      renderResults('/results?gameId=g1&classroomId=class-da-xoa')
      await screen.findByLabelText('Lớp')

      await waitFor(() => expect(fetchInsights).toHaveBeenLastCalledWith('g1', undefined))
    })

    it('classroomId lạ trên địa chỉ bị bỏ qua', async () => {
      const fetchInsights = useInsights(() => Promise.resolve(INSIGHTS))
      renderResults('/results?gameId=g1&classroomId=%3Cscript%3E')
      await screen.findByText('26')

      expect(fetchInsights).toHaveBeenLastCalledWith('g1', undefined)
    })

    it('địa chỉ có ngày không hợp lệ thì bỏ qua, không gửi lên máy chủ', async () => {
      const fetchInsights = useInsights(() => Promise.resolve(INSIGHTS))
      renderResults('/results?gameId=g1&from=hom-qua&to=2026-13-45')
      await screen.findByText('26')

      expect(fetchInsights).toHaveBeenLastCalledWith('g1', undefined)
    })

    it('chọn một câu hiện phân bố đáp án, bấm lại hoặc Đóng thì ẩn', async () => {
      const user = userEvent.setup()
      const fetchInsights = useInsights(() => Promise.resolve(INSIGHTS))
      renderResults('/results?gameId=g1')
      await screen.findByText('26')

      await user.click(screen.getByRole('button', { name: /Câu 4: CHỊ.*Xem chi tiết câu 4/ }))

      const detail = await screen.findByRole('region', { name: 'Chi tiết câu 4' })
      expect(fetchInsights.getQuestionInsights).toHaveBeenCalled()
      expect(await within(detail).findByText('Lớp mình cần ôn lại')).toBeInTheDocument()
      expect(within(detail).getByText('(đáp án đúng)')).toBeInTheDocument()
      expect(within(detail).getByText('9 lượt')).toBeInTheDocument()
      expect(within(detail).getByText(/Các đáp án khác .*: 4 lượt/)).toBeInTheDocument()
      expect(within(detail).getByText('Bỏ qua hoặc hết giờ: 2 lượt')).toBeInTheDocument()

      await user.click(within(detail).getByRole('button', { name: 'Đóng' }))
      expect(screen.queryByRole('region', { name: 'Chi tiết câu 4' })).toBeNull()
    })

    it('tắt/bật chuyển động nền trong Cài đặt gắn đúng trạng thái lên bản đồ hành trình', async () => {
      const user = userEvent.setup()
      window.localStorage.removeItem('aigame_display_preferences_v1')
      renderWithProviders(
        <DisplayPreferencesProvider>
          <SettingsMenu />
          <Routes>
            <Route path="/results" element={<ResultsPage />} />
          </Routes>
        </DisplayPreferencesProvider>,
        '/results?gameId=g1',
      )
      await screen.findByText('26')

      const mapSvg = screen.getByRole('group', { name: /Bản đồ hành trình/ })
      const mapHost = mapSvg.parentElement
      expect(mapHost).not.toHaveAttribute('data-results-ambient-paused')

      await user.click(screen.getByRole('button', { name: 'Cài đặt' }))
      await user.click(screen.getByRole('switch', { name: 'Chuyển động nền' }))
      expect(mapHost).toHaveAttribute('data-results-ambient-paused', 'true')

      await user.click(screen.getByRole('switch', { name: 'Chuyển động nền' }))
      expect(mapHost).not.toHaveAttribute('data-results-ambient-paused')
    })

    it('câu không có đề (Backend trả "Câu N"): tiêu đề chi tiết không lặp lại "Câu N: Câu N"', async () => {
      const user = userEvent.setup()
      useInsights(
        () => Promise.resolve(INSIGHTS),
        () => Promise.resolve({ ...DETAIL, text: 'Câu 4' }),
      )
      renderResults('/results?gameId=g1')
      await screen.findByText('26')

      await user.click(screen.getByRole('button', { name: /Câu 4: CHỊ.*Xem chi tiết câu 4/ }))

      const detail = await screen.findByRole('region', { name: 'Chi tiết câu 4' })
      await within(detail).findByText('Các đáp án học sinh chọn')
      expect(within(detail).getByRole('heading', { level: 3 })).toHaveTextContent(/^Chi tiết câu 4$/)
    })

    it('chưa có lượt chơi thì hiện "Chưa có lượt chơi nào" thay cho bảng', async () => {
      useInsights(() => Promise.resolve({ playCount: 0, correctRate: 0, avgAttemptsPerQuestion: 0, completionRate: 0, avgScore: 0, lowSample: false, questions: [] }))
      renderResults('/results?gameId=g1')

      expect(await screen.findByText('Chưa có lượt chơi nào')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: /Trình chiếu/ })).toHaveAttribute('href', '/present/g1')
      expect(screen.queryByRole('region', { name: 'Bản đồ hành trình' })).toBeNull()
    })

    it('không có lượt sau khi lọc thì cho bỏ bộ lọc và xem lại kết quả của game đang chọn', async () => {
      const user = userEvent.setup()
      useInsights((type) => Promise.resolve(type ? { ...INSIGHTS, playCount: 0, questions: [] } : INSIGHTS))
      renderResults('/results?gameId=g1&type=TEAM&from=2026-11-01')

      expect(await screen.findByRole('heading', { name: 'Không có lượt chơi khớp bộ lọc' })).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /Trình chiếu/ })).toBeNull()
      await user.click(screen.getByRole('link', { name: 'Bỏ bộ lọc' }))
      expect(await screen.findByRole('region', { name: 'Cần ôn lại' })).toBeInTheDocument()
      expect(screen.getByTestId('where')).toHaveTextContent(/^\/results\?gameId=g1$/)
    })

    it('endpoint báo chưa hỗ trợ: "Chưa có số liệu", không báo lỗi', async () => {
      useInsights(() => Promise.reject(new HomeApiNotSupportedError('GET /games/{gameId}/insights')))
      renderResults('/results?gameId=g1')

      expect(await screen.findByText('Chưa có số liệu')).toBeInTheDocument()
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('lỗi tải số liệu: ErrorNotice có Thử lại', async () => {
      useInsights(() => Promise.reject(new Error('boom')))
      renderResults('/results?gameId=g1')

      const alert = await screen.findByRole('alert', {}, { timeout: 4000 })
      expect(within(alert).getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
    })

    it('gameId không thuộc danh sách của cô: báo không tìm thấy và có liên kết quay lại', async () => {
      renderResults('/results?gameId=khong-co')

      expect(await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy trò chơi này' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Chọn trò chơi khác' })).toHaveAttribute('href', '/results')
    })
  })
})
