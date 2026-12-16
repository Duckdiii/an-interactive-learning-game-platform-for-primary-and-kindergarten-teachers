import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axiosInstance from '../api/axiosInstance'
import { getMockGame, resetMockGames, saveMockGame } from '../test/mock/mockGames'
import { setMockScenario } from '../test/mock/mockRuntime'
import { openQuestionSettings } from '../test/editorQuestionSettings'
import { loginAsTeacher, renderWithProviders } from '../test/renderWithApp'
import { playTestPanelLoader } from '../components/editor/playTestPanelLoader'
import WorkspaceEditor from './WorkspaceEditor'
import { stubMockBackend } from '../test/mockBackend'

// Canvas không có trong jsdom: mock react-konva thành DOM thường (xem PlayTestPanel.test.tsx).
vi.mock('react-konva', () => ({
  Stage: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Layer: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Group: ({ children, onClick }: { children?: React.ReactNode; onClick?: () => void }) => (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div onClick={onClick}>{children}</div>
  ),
  Rect: () => null,
  Text: ({ text }: { text?: string }) => <span>{text}</span>,
  Image: () => null,
  Line: () => null,
}))
vi.mock('use-image', () => ({ default: () => [undefined, 'loading'] }))
vi.mock('howler', () => ({ Howl: class { play = vi.fn(); stop = vi.fn(); unload = vi.fn() } }))
vi.mock('../games/common/measureText', () => ({ measureWrappedTextHeight: () => null }))
vi.mock('../games/common/useFeedback', () => ({ useFeedback: () => ({ showFeedback: vi.fn() }) }))
vi.mock('../games/common/sound', () => ({ playSound: vi.fn() }))
vi.mock('../api/axiosInstance', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn(), request: vi.fn() },
}))

// mock-game-1 là QUIZ, mock-game-5 là ORDERING.
const QUIZ_ID = 'mock-game-1'
const ORDERING_ID = 'mock-game-5'
const narrationUrls: string[] = []
class TestHtmlAudio {
  readonly src: string
  onended: (() => void) | null = null
  onerror: (() => void) | null = null
  currentTime = 0
  canPlayType = () => 'probably'
  play = vi.fn(async () => undefined)
  pause = vi.fn()
  constructor(src: string) { this.src = src; narrationUrls.push(src) }
}
const titleBox = () => screen.getByRole('textbox', { name: /Tên trò chơi/ })
const playButton = () => screen.getByRole('button', { name: 'Chơi thử' })

async function openLoaded(gameId: string) {
  renderWithProviders(<WorkspaceEditor />, `/workspace/editor?gameId=${gameId}`)
  await screen.findByRole('textbox', { name: /Tên trò chơi/ })
}

// Nạp sẵn màn chơi thử (kéo theo renderer Canvas) một lần: lần nạp đầu tiên rất chậm khi nhiều file test chạy song song và sẽ làm test đầu tiên quá hạn.
beforeAll(async () => {
  await import('../components/editor/PlayTestPanel')
}, 120_000)

let backend: ReturnType<typeof stubMockBackend>

beforeEach(() => {
  backend = stubMockBackend()
  loginAsTeacher()
  resetMockGames()
  narrationUrls.length = 0
  vi.stubGlobal('Audio', TestHtmlAudio)
})
afterEach(() => {
  backend.restore()
  vi.restoreAllMocks()
  setMockScenario('normal')
  localStorage.clear()
  vi.clearAllMocks()
})

describe('trình soạn thảo: Chơi thử', () => {
  it('mở màn chơi thử bằng bản đang soạn, Thoát thì về đúng chỗ cũ, phần chưa lưu vẫn còn, và không gọi API ghi nào', async () => {
    const user = userEvent.setup()
    const before = getMockGame(QUIZ_ID).metadata.title

    await openLoaded(QUIZ_ID)
    // Mở trang đọc hồ sơ (giọng đọc mặc định) một lần; từ đây chơi thử không được đọc thêm gì.
    vi.mocked(axiosInstance.get).mockClear()
    await user.type(titleBox(), ' (thử)')
    await user.click(playButton())

    expect(await screen.findByText('Câu 1 trên 3', {}, { timeout: 10_000 })).toBeInTheDocument()
    // Đang chơi thử thì không còn ô soạn thảo hay nút Lưu.
    expect(screen.queryByRole('textbox', { name: /Tên trò chơi/ })).not.toBeInTheDocument()

    fireEvent.click(screen.getByText('3'))
    expect(screen.getByRole('status')).toHaveTextContent('Đúng rồi!')

    await user.click(screen.getByRole('button', { name: 'Thoát' }))

    expect(titleBox()).toHaveValue(`${before} (thử)`)
    expect(screen.getByText('Sắp tự lưu...')).toBeInTheDocument()
    await waitFor(() => expect(playButton()).toHaveFocus())
    // Chơi thử không lưu gì: kho vẫn giữ tên cũ và không có yêu cầu mạng nào.
    expect(getMockGame(QUIZ_ID).metadata.title).toBe(before)
    expect(axiosInstance.post).toHaveBeenCalledTimes(1)
    expect(axiosInstance.post).toHaveBeenCalledWith(`/games/${QUIZ_ID}/narration/feedback`, undefined, expect.any(Object))
    for (const [name, method] of Object.entries(axiosInstance)) {
      if (name !== 'post') expect(method).not.toHaveBeenCalled()
    }
  })

  it('dữ liệu chưa đủ (UC-03 2a): từ chối mở màn chơi thử, hiện đúng câu của SRS, sửa xong thì mở được', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    await user.clear(titleBox())
    await user.click(playButton())

    const alert = await screen.findByRole('alert')

    expect(alert).toHaveTextContent(
      'Trò chơi chưa đủ dữ liệu hoặc thiếu thông tin bắt buộc để chơi thử. Vui lòng kiểm tra và hoàn thiện nội dung trong màn hình soạn thảo.',
    )
    expect(screen.queryByText('Câu 1 trên 3')).not.toBeInTheDocument()
    expect(titleBox()).toBeInTheDocument()

    await user.type(titleBox(), 'Có tên rồi')

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await user.click(playButton())

    expect(await screen.findByText('Câu 1 trên 3', {}, { timeout: 10_000 })).toBeInTheDocument()
  })

  it('giáo viên có thể chơi thử game sắp xếp rồi quay lại bản nháp', async () => {
    const user = userEvent.setup()

    await openLoaded(ORDERING_ID)
    await user.click(playButton())

    await user.click(await screen.findByRole('button', { name: /^Vị trí 1:/ }))
    await user.click(screen.getByRole('button', { name: /^Vị trí 2:/ }))
    await user.click(screen.getByRole('button', { name: /Xong rồi/ }))
    expect(await screen.findByRole('button', { name: 'Nghe lại phản hồi' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Thoát' }))

    expect(titleBox()).toBeInTheDocument()
  })
})

describe('trình soạn thảo: tải màn chơi thử bị lỗi (UC-03 3b)', () => {
  it('tải gói đồ họa lỗi: hiện đúng câu của SRS; quay lại chỉnh sửa rồi bấm Chơi thử lại thì mở được', async () => {
    const user = userEvent.setup()

    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(playTestPanelLoader, 'load').mockRejectedValueOnce(new Error('ChunkLoadError: mạng chập chờn'))

    // Đọc tên gốc trước khi gõ: máy chậm thì tự lưu kịp ghi tên mới vào kho trước lúc kiểm.
    const originalTitle = getMockGame(QUIZ_ID).metadata.title
    await openLoaded(QUIZ_ID)
    await user.type(titleBox(), ' (thử)')
    await user.click(playButton())

    const alert = await screen.findByRole('alert', {}, { timeout: 10_000 })

    expect(alert).toHaveTextContent(
      'Hệ thống gặp sự cố khi tải tài nguyên đồ họa của trò chơi. Vui lòng kiểm tra lại kết nối mạng hoặc cập nhật lại tài nguyên.',
    )

    // Quay lại chỉnh sửa: nội dung đang soạn còn nguyên.
    await user.click(screen.getByRole('button', { name: 'Quay lại chỉnh sửa' }))
    expect(titleBox()).toHaveValue(`${originalTitle} (thử)`)

    // Mạng đã ổn: bấm Chơi thử lần nữa thì mở được (lần tải lỗi không bị ghi nhớ mãi).
    await user.click(playButton())
    expect(await screen.findByText('Câu 1 trên 3', {}, { timeout: 10_000 })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('FR-11 PlayTest narration integration', () => {
  it('offers narration generation when a legacy Quiz has only a mock audio URL', async () => {
    const game = getMockGame(QUIZ_ID)
    game.questions[0].audioUrl = '/mock/q1.wav'
    saveMockGame(QUIZ_ID, game)

    await openLoaded(QUIZ_ID)
    openQuestionSettings('audio')

    expect(await screen.findByRole('button', { name: /Tạo giọng đọc/ })).toBeEnabled()
  })

  it('passes a generated saved-question URL into PlayTest and requests only fixed feedback audio', async () => {
    const user = userEvent.setup()
    const questionId = getMockGame(QUIZ_ID).questions[0].id
    const previewUrl = 'https://storage.test/saved-question.mp3'
    vi.mocked(axiosInstance.post).mockImplementation(async (url) => {
      if (String(url).endsWith('/narration/preview')) {
        return { data: { success: true, data: { questionId, audioUrl: previewUrl, bytes: 400, durationMillis: 800 } } } as never
      }
      if (String(url).endsWith('/narration/feedback')) {
        return { data: { success: true, data: {
          correctAudioUrl: 'https://storage.test/correct.mp3', wrongAudioUrl: 'https://storage.test/wrong.mp3',
        } } } as never
      }
      throw new Error(`Unexpected PlayTest request: ${String(url)}`)
    })

    await openLoaded(QUIZ_ID)
    openQuestionSettings('audio')
    const createVoice = await screen.findByRole('button', { name: /Tạo giọng đọc/ })
    await waitFor(() => expect(createVoice).toBeEnabled())
    await user.click(createVoice)
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledWith(
      `/games/${QUIZ_ID}/narration/preview`, { questionId }, expect.any(Object),
    ))

    await user.click(playButton())
    expect(await screen.findByRole('button', { name: 'Nghe lại câu hỏi' }, { timeout: 10_000 })).toBeInTheDocument()
    await waitFor(() => expect(narrationUrls).toContain(previewUrl))
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledWith(
      `/games/${QUIZ_ID}/narration/feedback`, undefined, expect.any(Object),
    ))
    expect(vi.mocked(axiosInstance.post).mock.calls.map(([url]) => url)).toEqual([
      `/games/${QUIZ_ID}/narration/preview`,
      `/games/${QUIZ_ID}/narration/feedback`,
    ])
  })
})
