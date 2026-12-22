import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { configure, act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { MockPlayerApi } from '../../test/mockPlayerApi'
import { stubMockPlayerApi } from '../../test/stubPlayerApi'
import { setAudioLockSimulated } from '../audio/audioLock'
import { mockApiError } from '../../test/mock/mockErrors'
import { setMockScenario } from '../../test/mock/mockRuntime'
import type { AnswerResult } from '../../types/game-student.types'

// Đường chạy trọn vẹn của trang chơi với MockPlayerApi: vào chơi -> từng câu -> phản hồi -> màn xong. Konva thay bằng DOM thường.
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
vi.mock('canvas-confetti', () => ({ default: vi.fn() }))
const feedbackClips = vi.hoisted(() => new Map<string, ReturnType<typeof vi.fn>>())
const feedbackPlaying = vi.hoisted(() => vi.fn(() => false))
const music = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn() }))
vi.mock('../audio/backgroundMusic', () => ({ createBackgroundMusic: () => music, musicUrlForTheme: () => '/x.ogg' }))
vi.mock('howler', () => ({ Howl: class {
  play = vi.fn()
  playing = feedbackPlaying
  stop = vi.fn()
  unload = vi.fn()
  constructor(options: { src: string[] }) { feedbackClips.set(options.src[0], this.play) }
}, Howler: { ctx: undefined } }))
vi.mock('../../games/common/measureText', () => ({ measureWrappedTextHeight: () => null }))
vi.mock('../../games/common/sound', () => ({ playSound: vi.fn() }))
vi.mock('../../games/common/useFeedback', () => ({ useFeedback: () => ({ showFeedback: vi.fn() }) }))
vi.mock('../../games/common/OptionButton', () => ({
  default: ({ option, locked, onClick }: { option: { text: string }; locked: boolean; onClick: () => void }) => (
    <button disabled={locked} onClick={onClick}>{option.text}</button>
  ),
}))

function openPlay(code: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/play/${code}`]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const start = async () => fireEvent.click(await screen.findByRole('button', { name: 'Bắt đầu' }))
const typeNickname = (value: string) => fireEvent.change(screen.getByLabelText('Biệt danh'), { target: { value } })
const submitNickname = async (value: string) => {
  typeNickname(value)
  fireEvent.click(await screen.findByRole('button', { name: 'Tiếp tục' }))
}
// Khung Học sinh: biệt danh rồi mới tới màn vào.
const startStudent = async () => {
  await screen.findByLabelText('Biệt danh')
  await submitNickname('Sao Băng')
  await start()
}
const tap = (text: string) => fireEvent.click(screen.getByText(text))
const next = async (name = 'Câu tiếp theo') => fireEvent.click(await screen.findByRole('button', { name }))

// Không dùng vi.unstubAllEnvs(): nó gỡ cả độ trễ 0 của test-setup.
// Trang chơi tải lười (Canvas, renderer): lần đầu trong file test có thể chậm hơn 1 giây mặc định của findBy.
configure({ asyncUtilTimeout: 10_000 })

let playerApi: ReturnType<typeof stubMockPlayerApi>

beforeEach(() => {
  playerApi = stubMockPlayerApi()
})
afterEach(() => {
  playerApi.restore()
  setMockScenario('normal')
  // Phiên đã lưu sống qua test (MockPlayerApi là một instance chung), nên phải xóa để test sau bắt đầu sạch.
  sessionStorage.clear()
  setAudioLockSimulated(false)
  vi.restoreAllMocks()
  vi.useRealTimers()
  feedbackPlaying.mockReset().mockReturnValue(false)
})

describe('tự chuyển câu khi học sinh tự chơi trên thiết bị cảm ứng', () => {
  const tick = async (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
  const current = (index: number) => screen.getByRole('img', { name: `Câu ${index}/3` })

  beforeEach(() => {
    vi.stubGlobal('matchMedia', (media: string) => ({
      matches: media === '(pointer: coarse)', media, onchange: null,
      addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
    }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('giữ phản hồi, chuyển cả câu sai đã chấm và mở kết quả sau câu cuối', async () => {
    const submit = vi.spyOn(MockPlayerApi.prototype, 'submitInteraction')
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })
    vi.useFakeTimers()

    tap('3')
    await tick(0)
    expect(screen.getByText('Giỏi quá!')).toBeInTheDocument()
    await tick(1_499)
    expect(current(1)).toBeInTheDocument()
    await tick(1)
    expect(current(2)).toBeInTheDocument()

    tap('4')
    await tick(0)
    expect(screen.getByText(/Gần đúng rồi/)).toBeInTheDocument()
    await tick(1_500)
    expect(current(3)).toBeInTheDocument()

    tap('9')
    await tick(0)
    expect(screen.getByRole('button', { name: 'Xem kết quả' })).toBeInTheDocument()
    await tick(1_500)
    expect(screen.getByRole('heading', { name: 'Bé làm tốt lắm!' })).toBeInTheDocument()
    expect(submit).toHaveBeenCalledTimes(3)
  })

  it('hủy lịch khi tạm dừng và chuyển đúng một lần khi bấm tay', async () => {
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })
    vi.useFakeTimers()

    tap('3')
    await tick(0)
    await tick(1_000)
    press('Escape')
    expect(pauseShown()).toBe(true)
    await tick(5_000)
    fireEvent.click(screen.getByRole('button', { name: 'Chơi tiếp' }))
    expect(current(1)).toBeInTheDocument()
    await tick(1_499)
    const manual = screen.getByRole('button', { name: 'Câu tiếp theo' })
    fireEvent.click(manual)
    fireEvent.click(manual)
    await tick(5_000)
    expect(current(2)).toBeInTheDocument()
  })

  it.each(['retryable', 'offline'])('giữ câu hiện tại khi phản hồi là %s', async (scenario) => {
    const submit = vi.spyOn(MockPlayerApi.prototype, 'submitInteraction')
    if (scenario === 'retryable') {
      submit.mockResolvedValue({ status: 'IN_PROGRESS', isCorrect: false, pointsEarned: 0, totalScore: 0, correctAnswer: null, retryable: true })
    } else {
      submit.mockRejectedValue(Object.assign(new Error('offline'), { isAxiosError: true }))
    }
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })
    vi.useFakeTimers()

    tap('3')
    await tick(0)
    await tick(5_000)
    expect(submit).toHaveBeenCalled()
    expect(current(1)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Câu tiếp theo' })).not.toBeInTheDocument()
  })

  it.each([true, false])('chờ phản hồi giọng nói đến khi hết âm hoặc đủ 4 giây (hết âm sớm: %s)', async (endsEarly) => {
    feedbackPlaying.mockReturnValue(true)
    openPlay('MOCK03')
    await start()
    fireEvent.click(await screen.findByText(/a cute cat/))
    await screen.findByRole('button', { name: 'Câu tiếp theo' })
    vi.useFakeTimers()
    // Tạm dừng rồi chơi tiếp để lịch chuyển bắt đầu trên đồng hồ mô phỏng.
    press('Escape')
    fireEvent.click(screen.getByRole('button', { name: 'Chơi tiếp' }))
    await tick(endsEarly ? 1_900 : 3_999)
    expect(screen.getByRole('button', { name: 'Câu tiếp theo' })).toBeInTheDocument()
    expect(feedbackPlaying).toHaveBeenCalled()
    if (endsEarly) feedbackPlaying.mockReturnValue(false)
    await tick(endsEarly ? 100 : 1)
    expect(screen.queryByRole('button', { name: 'Câu tiếp theo' })).not.toBeInTheDocument()
  })
})

describe('màn chuyển cảnh giữa hai câu', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (media: string) => ({
      matches: media === '(prefers-reduced-motion: no-preference)', media, onchange: null,
      addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
    }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('hiện số câu sắp tới, tự qua sau 800ms hoặc khi chạm; câu mới chỉ dựng sau đó', async () => {
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })

    tap('3')
    await screen.findByRole('button', { name: 'Câu tiếp theo' })
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: 'Câu tiếp theo' }))
    expect(screen.getByRole('button', { name: /Câu 2\/3/ })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: 'Câu 2/3' })).not.toBeInTheDocument()
    await act(async () => { await vi.advanceTimersByTimeAsync(799) })
    expect(screen.getByRole('button', { name: /Câu 2\/3/ })).toHaveFocus()
    await act(async () => { await vi.advanceTimersByTimeAsync(1) })
    expect(screen.getByRole('img', { name: 'Câu 2/3' })).toBeInTheDocument()

    vi.useRealTimers()
    tap('4')
    await next()
    fireEvent.click(screen.getByRole('button', { name: /Câu 3\/3/ }))
    expect(screen.getByRole('img', { name: 'Câu 3/3' })).toBeInTheDocument()
  })
})

it('AUDIO_VISUAL_MATCH: trẻ chọn hình và nhận phản hồi từ phiên chơi mô phỏng', async () => {
  openPlay('MOCK03')
  await start()

  fireEvent.click(await screen.findByText(/a cute cat/))
  expect(await screen.findByRole('button', { name: 'Câu tiếp theo' })).toBeInTheDocument()
  expect(screen.queryByText(/chưa hỗ trợ/i)).not.toBeInTheDocument()
})

it('TC-41-0004: Esc dừng nhạc và chỉ phát lại nếu học sinh không tắt nhạc', async () => {
  openPlay('MOCK00')
  await start()
  const toggle = await screen.findByRole('button', { name: 'Nhạc nền' })
  // Nhạc mặc định bật.
  expect(toggle).toHaveAttribute('aria-pressed', 'true')
  music.stop.mockClear()
  press('Escape')
  expect(music.stop).toHaveBeenCalled()
  music.start.mockClear()
  press('Escape')
  expect(music.start).toHaveBeenCalledTimes(1)
  fireEvent.click(toggle)
  music.start.mockClear()
  press('Escape')
  fireEvent.click(screen.getByRole('button', { name: 'Chơi tiếp' }))
  expect(music.start).not.toHaveBeenCalled()
  expect(toggle).toHaveAttribute('aria-pressed', 'false')
})

it('TC-41-0002/0003: nút nghe và R đọc cùng đề, nghe đáp án không nộp bài', async () => {
  const speech = { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [{ lang: 'vi-VN' }] }
  vi.stubGlobal('speechSynthesis', speech)
  vi.stubGlobal('SpeechSynthesisUtterance', class {
    readonly text: string
    constructor(text: string) { this.text = text }
  })
  const submit = vi.spyOn(MockPlayerApi.prototype, 'submitInteraction')
  const view = openPlay('MOCK00')
  try {
    await start()
    const listen = await screen.findByRole('button', { name: 'Nghe lại câu hỏi' })
    speech.speak.mockClear()
    fireEvent.click(listen)
    await waitFor(() => expect(speech.speak).toHaveBeenCalledTimes(1))
    speech.speak.mockClear()
    press('r')
    await waitFor(() => expect(speech.speak).toHaveBeenCalledTimes(1))
    for (const [utterance] of speech.speak.mock.calls) {
      expect(utterance).toMatchObject({ text: 'Có mấy quả táo trong hình?', lang: 'vi-VN' })
    }
    fireEvent.click(screen.getByRole('button', { name: 'Nghe các đáp án' }))
    const options = screen.getAllByRole('button', { name: /^[234]$/ }).map(button => button.textContent)
    await waitFor(() => expect(speech.speak).toHaveBeenCalledTimes(2))
    expect(speech.speak).toHaveBeenLastCalledWith(expect.objectContaining({
      text: 'Một: ' + options[0] + '. Hai: ' + options[1] + '. Ba: ' + options[2] + '.',
      lang: 'vi-VN',
    }))
    expect(submit).not.toHaveBeenCalled()
    expect(screen.getByRole('img', { name: 'Câu 1/3' })).toBeVisible()
  } finally {
    view.unmount()
    vi.unstubAllGlobals()
  }
})

it('TC-41: Esc hủy audio đáp án đang tải và bỏ qua kết quả về muộn', async () => {
  let resolve!: (urls: string[]) => void
  const pending = new Promise<string[]>(done => { resolve = done })
  const request = vi.spyOn(MockPlayerApi.prototype, 'getQuizAudio').mockReturnValue(pending)
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  openPlay('MOCK00')
  await start()
  fireEvent.click(await screen.findByRole('button', { name: 'Nghe các đáp án' }))
  expect(request).toHaveBeenCalledTimes(1)
  const signal = request.mock.calls[0][3]!
  expect(signal.aborted).toBe(false)
  press('Escape')
  expect(signal.aborted).toBe(true)
  await act(async () => { resolve(['/late.mp3']); await pending })
  expect(play).not.toHaveBeenCalled()
})

it.each([['MOCK00', 'vi'], ['MOCK17', 'en']])('%s phát audio của đúng ngôn ngữ theo thứ tự đáp án đã xáo', async (code, lang) => {
  const api = new MockPlayerApi(name => '/' + name + '.mp3')
  const { sessionId } = await api.createSession(code, 'Mia')
  const game = await api.getGameForStudent(sessionId)
  if (game.gameType !== 'QUIZ') throw new Error('Expected a quiz')
  for (const question of game.questions) {
    expect(question.audioText).toBe(question.questionText)
    expect(question.audioUrl).toBe((lang === 'vi' ? '/vi-full-' : '/en-') + question.id + '.mp3')
    const clips = question.options.map(option => (lang === 'vi' ? '/vi-number-' : '/en-a') + option.text + '.mp3')
    if (lang === 'vi') clips.unshift('/vi-choices.mp3')
    expect(await api.getQuizAudio(sessionId, question.id, 'options')).toEqual(clips)
  }
})

it('MOCK03 đọc audioText bằng TTS và cho nghe lại khi thiếu audioUrl', async () => {
  const speech = { speak: vi.fn(), cancel: vi.fn() }
  vi.stubGlobal('speechSynthesis', speech)
  vi.stubGlobal('SpeechSynthesisUtterance', class {
    text: string
    lang = ''
    constructor(text: string) { this.text = text }
  })
  const view = openPlay('MOCK03')
  try {
    await start()
    await waitFor(() => expect(speech.speak).toHaveBeenCalledTimes(1))
    expect(speech.speak.mock.calls[0][0]).toMatchObject({ text: 'Cat', lang: 'en-US' })
    fireEvent.click(screen.getByRole('button', { name: /Nghe lại/ }))
    expect(speech.speak).toHaveBeenCalledTimes(2)
  } finally {
    view.unmount()
    vi.unstubAllGlobals()
  }
})

it('MOCK03 phát file phản hồi đúng khi chọn đúng', async () => {
  const speech = { speak: vi.fn(), cancel: vi.fn() }
  vi.stubGlobal('speechSynthesis', speech)
  vi.stubGlobal('SpeechSynthesisUtterance', class {
    text: string
    lang = ''
    constructor(text: string) { this.text = text }
  })
  const view = openPlay('MOCK03')
  try {
    await start()
    await waitFor(() => expect(speech.speak).toHaveBeenCalledTimes(1))
    fireEvent.click(await screen.findByText(/a cute cat/))
    await waitFor(() => expect(feedbackClips.get('/sounds/feedback/correct.mp3')).toHaveBeenCalled(), { timeout: 1500 })
  } finally {
    view.unmount()
    vi.unstubAllGlobals()
  }
})

it('MOCK03 không đọc “Đúng rồi!” khi chọn sai', async () => {
  const speech = { speak: vi.fn(), cancel: vi.fn() }
  vi.stubGlobal('speechSynthesis', speech)
  vi.stubGlobal('SpeechSynthesisUtterance', class {
    text: string
    lang = ''
    constructor(text: string) { this.text = text }
  })
  const view = openPlay('MOCK03')
  try {
    await start()
    await waitFor(() => expect(speech.speak).toHaveBeenCalledTimes(1))
    fireEvent.click(await screen.findByText(/a brown dog/))
    await screen.findByRole('button', { name: 'Câu tiếp theo' })
    expect(speech.speak).toHaveBeenCalledTimes(1)
    expect(speech.speak.mock.calls[0][0]).toMatchObject({ text: 'Cat', lang: 'en-US' })
  } finally {
    view.unmount()
    vi.unstubAllGlobals()
  }
})

it('AUDIO_VISUAL_MATCH: mặc định bật tự đọc trong khung Học sinh', async () => {
  vi.spyOn(MockPlayerApi.prototype, 'getPublishInfo').mockResolvedValue({
    gameTitle: 'Nghe và chọn hình', gameType: 'AUDIO_VISUAL_MATCH', questionCount: 3,
    metadata: { subject: 'ENGLISH', gradeLevel: 'KINDERGARTEN', topic: 'con vật' },
    uiOverride: 'HOC_SINH', themeId: null,
  })
  openPlay('MOCK03')
  await screen.findByLabelText('Biệt danh')
  await submitNickname('Sao Băng')
  expect(await screen.findByRole('switch', { name: 'Tự đọc đề bài' })).toBeChecked()
})

// Đáp án đúng của 3 câu QUIZ mẫu: "3", "5", "9". Chọn đúng câu 1, sai câu 2 ("4"), đúng câu 3.
describe('trang chơi, khung Bé (QUIZ, Mầm non)', () => {
  it('chơi hết 3 câu: sao tiến độ, phản hồi nhẹ nhàng, không đồng hồ, không điểm, màn xong', async () => {
    openPlay('MOCK00')
    await start()

    expect(await screen.findByRole('img', { name: 'Câu 1/3' })).toBeInTheDocument()
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()

    tap('3')
    expect(await screen.findByText('Giỏi quá!')).toBeInTheDocument()
    await next()

    expect(await screen.findByRole('img', { name: 'Câu 2/3' })).toBeInTheDocument()
    tap('4')
    expect(await screen.findByText('Gần đúng rồi! Mình cùng xem đáp án nhé.')).toBeInTheDocument()
    await next()

    tap('9')
    await next('Xem kết quả')

    expect(await screen.findByRole('heading', { name: 'Bé làm tốt lắm!' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /trên 5 sao$/ })).toBeInTheDocument()
    expect(screen.queryByText(/điểm/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Bé làm đúng/)).not.toBeInTheDocument()

    // Khóa phụ huynh: giữ nút 3 giây mới thấy lời nhắn.
    const gate = screen.getByRole('button', { name: 'Dành cho phụ huynh' })

    vi.useFakeTimers({ shouldAdvanceTime: true })
    fireEvent.pointerDown(gate)
    act(() => {
      vi.advanceTimersByTime(3000)
    })
    vi.useRealTimers()

    expect(screen.getByRole('region', { name: 'Dành cho phụ huynh' })).toHaveTextContent('Bé làm đúng 2/3 câu')
    expect(screen.queryByRole('button', { name: 'Xem lại đáp án' })).not.toBeInTheDocument()
  })

  it('khung Bé không bị tính hết giờ dù trẻ nghĩ lâu', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(120_000)
    })
    // Cho lời gọi nộp (nếu lỗi nào đó có phát sinh) kịp hoàn tất trước khi kiểm.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000)
    })

    // Có thể đã hiện gợi ý nhẹ, nhưng không có phản hồi "hết giờ" và không có nút sang câu sau.
    expect(screen.queryByText('Mình cùng thử câu khác nhé.')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Câu tiếp theo' })).not.toBeInTheDocument()
  })

  it('chơi lại từ màn xong quay về màn vào', async () => {
    openPlay('MOCK00')
    await start()
    for (const answer of ['3', '5', '9']) {
      await screen.findByText(answer)
      tap(answer)
      await next(answer === '9' ? 'Xem kết quả' : 'Câu tiếp theo')
    }

    fireEvent.click(await screen.findByRole('button', { name: 'Chơi lại' }))

    expect(await screen.findByRole('button', { name: 'Bắt đầu' })).toBeInTheDocument()
  })
})

describe('trang chơi, khung Học sinh (MOCK10: QUIZ giáo viên ghi đè)', () => {
  it('chơi hết 3 câu: biệt danh, số câu đúng, điểm; chơi lại về màn vào không hỏi lại biệt danh', async () => {
    openPlay('MOCK10')
    await startStudent()
    for (const answer of ['3', '4', '9']) {
      await screen.findByText(answer)
      tap(answer)
      await next(answer === '9' ? 'Xem kết quả' : 'Câu tiếp theo')
    }

    expect(await screen.findByRole('heading', { name: 'Hoàn thành!' })).toBeInTheDocument()
    expect(screen.getByText('Sao Băng')).toBeInTheDocument()
    expect(screen.getByText('2/3 câu đúng')).toBeInTheDocument()
    expect(screen.getByText(/^\d+ điểm$/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Chơi lại' }))

    expect(await screen.findByRole('button', { name: 'Bắt đầu' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Biệt danh')).not.toBeInTheDocument()
  })

  it('xem lại đáp án: lọc câu sai, thấy đáp án đúng, quay lại kết quả', async () => {
    openPlay('MOCK10')
    await startStudent()
    for (const answer of ['3', '4', '9']) {
      await screen.findByText(answer)
      tap(answer)
      await next(answer === '9' ? 'Xem kết quả' : 'Câu tiếp theo')
    }

    fireEvent.click(await screen.findByRole('button', { name: 'Xem lại đáp án' }))

    expect(await screen.findByRole('heading', { name: 'Xem lại đáp án' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getByRole('button', { name: 'Tất cả (3)' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Câu sai (1)' }))

    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText(/Đáp án đúng:/)).toBeInTheDocument()
    expect(screen.getByText('Chỉ hiện đáp án đúng.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Quay lại kết quả' }))

    expect(await screen.findByRole('heading', { name: 'Hoàn thành!' })).toBeInTheDocument()
  })

  it('có đồng hồ và điểm; trả lời đúng thì cộng điểm', async () => {
    openPlay('MOCK10')
    await startStudent()

    expect(await screen.findByRole('timer')).toHaveTextContent('30 giây')
    expect(screen.getByText('Câu 1/3')).toBeInTheDocument()

    tap('3')
    expect(await screen.findByText(/Chính xác! \+\d+ điểm/)).toBeInTheDocument()
    expect(screen.getByText(/^\d+ điểm$/)).toBeInTheDocument()
  })

  it('hết giờ thì tự nộp "hết giờ", báo "Hết giờ." và cho sang câu sau', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    openPlay('MOCK10')
    await startStudent()
    await screen.findByRole('timer')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(31_000)
    })

    await waitFor(() => expect(screen.getByText('Hết giờ.')).toBeInTheDocument())
    expect(screen.getByRole('timer')).toHaveTextContent('0 giây')
    expect(screen.getByRole('button', { name: 'Câu tiếp theo' })).toBeInTheDocument()
  })
})

describe('nhân vật theo theme', () => {
  const mascotState = () => screen.getByRole('img', { name: /^Nhân vật/ }).getAttribute('data-mascot-state')

  it('khung Bé: nhân vật chào ở màn vào, hỏi khi đang chơi, vui khi đúng, an ủi khi sai, ăn mừng ở màn xong; theme ong cho môn Toán', async () => {
    openPlay('MOCK00')
    expect(await screen.findByRole('img', { name: 'Nhân vật chào bạn' })).toHaveTextContent('🐝')
    await start()

    await screen.findByRole('img', { name: 'Câu 1/3' })
    expect(mascotState()).toBe('ask')
    expect(screen.getByRole('img', { name: 'Câu 1/3' })).toHaveTextContent('🍯')

    tap('3')
    await screen.findByText('Giỏi quá!')
    expect(mascotState()).toBe('happy')
    await next()

    await screen.findByText('5')
    tap('4')
    await screen.findByText(/Gần đúng rồi/)
    expect(mascotState()).toBe('comfort')
    await next()

    await screen.findByText('9')
    tap('9')
    await next('Xem kết quả')
    expect(await screen.findByRole('img', { name: 'Nhân vật ăn mừng' })).toBeInTheDocument()
  })

  it('khung Học sinh: không có nhân vật', async () => {
    openPlay('MOCK10')
    await startStudent()
    await screen.findByRole('timer')

    expect(screen.queryByRole('img', { name: /^Nhân vật/ })).not.toBeInTheDocument()
  })
})

describe('gợi ý và chuỗi đúng', () => {
  const HINT = 'Con cứ thử một lần nhé, không sao đâu!'

  it('khung Bé: chưa trả lời sau hintAfterMs thì gợi ý nhẹ, trả lời xong thì hết gợi ý', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })
    expect(screen.queryByText(HINT)).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9_000)
    })
    expect(screen.getByText(HINT)).toBeInTheDocument()

    tap('3')
    await screen.findByText('Giỏi quá!')
    expect(screen.queryByText(HINT)).not.toBeInTheDocument()
  })

  it('khung Bé: bé đang chạm vào màn chơi thì gợi ý đếm lại từ đầu', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000)
    })
    fireEvent.pointerDown(screen.getByText('3'))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000)
    })
    expect(screen.queryByText(HINT)).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_000)
    })
    expect(screen.getByText(HINT)).toBeInTheDocument()
  })

  it('khung Học sinh: không gợi ý', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    openPlay('MOCK10')
    await startStudent()
    await screen.findByRole('timer')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000)
    })

    expect(screen.queryByText(HINT)).not.toBeInTheDocument()
  })

  it('khung Học sinh: đúng hai câu liên tiếp thì nhắc chuỗi', async () => {
    openPlay('MOCK10')
    await startStudent()

    await screen.findByText('3')
    tap('3')
    expect(await screen.findByText(/^Chính xác! \+\d+ điểm$/)).toBeInTheDocument()
    await next()

    await screen.findByText('5')
    tap('5')
    expect(await screen.findByText(/chuỗi đúng 2 câu/)).toBeInTheDocument()
  })
})

describe('trang chơi, các tình huống khác', () => {
  it('khung Bé chặn thời gian nộp ở giới hạn của câu (không bị tính hết giờ vì nghĩ lâu)', async () => {
    const submit = vi.spyOn(MockPlayerApi.prototype, 'submitInteraction')
    vi.useFakeTimers({ shouldAdvanceTime: true })
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(120_000)
    })

    tap('3')
    await screen.findByText('Giỏi quá!')

    expect(submit.mock.calls[0][3]).toBeLessThanOrEqual(30_000)
    submit.mockRestore()
  })

  it('nộp lỗi: báo nhẹ nhàng và mở khóa để trẻ chọn lại, lần sau nộp được', async () => {
    const submit = vi.spyOn(MockPlayerApi.prototype, 'submitInteraction').mockRejectedValueOnce(new Error('mất mạng'))
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })

    tap('3')
    expect(await screen.findByText('Chưa gửi được câu trả lời. Con thử lại nhé.')).toBeInTheDocument()

    const answer = screen.getByRole('button', { name: '3' })
    await waitFor(() => expect(answer).toBeEnabled())
    fireEvent.click(answer)
    expect(await screen.findByText('Giỏi quá!')).toBeInTheDocument()
    expect(submit).toHaveBeenCalledTimes(2)
    expect(screen.queryByText('Chưa gửi được câu trả lời. Con thử lại nhé.')).not.toBeInTheDocument()
    submit.mockRestore()
  })

  it('loại game chưa có renderer: báo chưa chơi được, không có nút Bắt đầu', async () => {
    const renderers = await import('../renderers')
    const spy = vi.spyOn(renderers, 'getPlayableRenderer').mockReturnValue(undefined)

    try {
      openPlay('MOCK04')

      expect(await screen.findByText(/chưa chơi được/)).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Bắt đầu' })).not.toBeInTheDocument()
    } finally {
      spy.mockRestore()
    }
  })
})

describe('màn trước khi chơi (P2.2)', () => {
  it('khung Học sinh: biệt danh, intro có công tắc và cách chơi, rồi vào câu; phiên tạo với biệt danh đã nhập', async () => {
    const spy = vi.spyOn(MockPlayerApi.prototype, 'createSession')
    openPlay('MOCK10')

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    await submitNickname('Sao Băng')

    expect(await screen.findByRole('switch', { name: 'Tự đọc đề bài' })).not.toBeChecked()
    expect(screen.getByText('Mỗi câu là một màn chơi.')).toBeInTheDocument()
    expect(screen.getByText('Trả lời đúng và nhanh được nhiều điểm hơn.')).toBeInTheDocument()
    expect(screen.getByText('Chơi xong được xem lại đáp án.')).toBeInTheDocument()
    await start()

    expect(await screen.findByRole('timer')).toBeInTheDocument()
    expect(spy).toHaveBeenCalledWith('MOCK10', 'Sao Băng')
  })

  it('biệt danh rỗng thì báo lỗi, không gọi API', async () => {
    const spy = vi.spyOn(MockPlayerApi.prototype, 'createSession')
    openPlay('MOCK10')
    await screen.findByLabelText('Biệt danh')
    await submitNickname('   ')

    expect(await screen.findByRole('alert')).toHaveTextContent('Bạn hãy gõ một biệt danh nhé.')
    expect(screen.getByLabelText('Biệt danh')).toHaveAttribute('aria-invalid', 'true')
    expect(spy).not.toHaveBeenCalled()
  })

  it('biệt danh có từ cấm: sau Bắt đầu quay lại màn biệt danh với thông báo của máy chủ, chữ còn nguyên', async () => {
    openPlay('MOCK10')
    await screen.findByLabelText('Biệt danh')
    await submitNickname('ngu ngốc')
    await start()

    expect(await screen.findByRole('alert')).toHaveTextContent('Biệt danh có từ không phù hợp. Bạn chọn biệt danh khác nhé.')
    expect(screen.getByLabelText('Biệt danh')).toHaveValue('ngu ngốc')
    expect(screen.getByLabelText('Biệt danh')).toHaveFocus()

    // Gõ lại biệt danh hợp lệ: qua màn vào lần nữa rồi chơi được.
    await submitNickname('Sao Băng')
    await start()
    expect(await screen.findByText('Câu 1/3')).toBeInTheDocument()
  })

  it('lỗi 400 khi TẢI CÂU HỎI (không phải khi tạo phiên): báo lỗi thường, không quay về màn biệt danh', async () => {
    vi.spyOn(MockPlayerApi.prototype, 'getGameForStudent').mockRejectedValueOnce(mockApiError(400, 'VALIDATION_ERROR', 'x'))
    openPlay('MOCK10')
    await screen.findByLabelText('Biệt danh')
    await submitNickname('Sao Băng')
    await start()

    expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Biệt danh')).toBeNull()
  })

  it('khung Bé: không có màn biệt danh, chào bé rồi vào câu', async () => {
    openPlay('MOCK00')

    expect(await screen.findByRole('heading', { name: /^Chào bé!/ })).toBeInTheDocument()
    expect(screen.queryByLabelText('Biệt danh')).not.toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    await start()

    expect(await screen.findByRole('img', { name: 'Câu 1/3' })).toBeInTheDocument()
  })

  it('chạm Bắt đầu là đủ mở âm thanh, không hỏi chạm lần hai', async () => {
    setAudioLockSimulated(true)
    openPlay('MOCK00')
    await start()

    expect(await screen.findByRole('img', { name: 'Câu 1/3' })).toBeInTheDocument()
    expect(screen.queryByText('Chạm để bắt đầu')).not.toBeInTheDocument()
  })

  it('tự vào chơi lại khi có mạng (không có cú chạm) mà âm thanh bị chặn: hiện "Chạm để bắt đầu", chạm xong thấy câu hỏi', async () => {
    openPlay('MOCK00')
    await screen.findByRole('button', { name: 'Bắt đầu' })
    setMockScenario('error')
    await start()
    await screen.findByText(/mã lỗi NET-01/)

    setMockScenario('normal')
    setAudioLockSimulated(true)
    await waitFor(() => {
      if (screen.queryByText(/mã lỗi NET-01/)) fireEvent(window, new Event('online'))
      expect(screen.getByRole('button', { name: /Chạm để bắt đầu/ })).toBeInTheDocument()
    })

    fireEvent.click(await screen.findByRole('button', { name: /Chạm để bắt đầu/ }))

    expect(await screen.findByRole('img', { name: 'Câu 1/3' })).toBeInTheDocument()
  })

  it('khung Học sinh tắt tự đọc thì không chặn dù âm thanh bị khóa', async () => {
    setAudioLockSimulated(true)
    openPlay('MOCK10')
    await startStudent()

    expect(await screen.findByRole('timer')).toBeInTheDocument()
    expect(screen.queryByText('Chạm để bắt đầu')).not.toBeInTheDocument()
  })
})

describe('lỗi và mất mạng (P2.5)', () => {
  it('mất mạng giữa lúc nộp: báo đang nối lại, mạng về thì có kết quả và điểm chỉ tính một lần', async () => {
    openPlay('MOCK10')
    await startStudent()
    await screen.findByText('Câu 1/3')

    setMockScenario('error')
    tap('3')

    expect((await screen.findByText(/Mất kết nối/)).closest('[role="status"]')).toHaveTextContent('Mất kết nối. Đang thử nối lại… Tiến độ của bạn vẫn được giữ.')

    setMockScenario('normal')
    act(() => {
      window.dispatchEvent(new Event('online'))
    })

    const message = await screen.findByText(/^Chính xác! \+\d+ điểm$/)
    const points = /\+(\d+)/.exec(message.textContent ?? '')![1]

    expect(screen.getByText(`${points} điểm`)).toBeInTheDocument()
    expect(screen.queryByText(/Mất kết nối/)).not.toBeInTheDocument()

    await next()
    expect(await screen.findByText('Câu 2/3')).toBeInTheDocument()
    expect(screen.getByText(`${points} điểm`)).toBeInTheDocument()
  })

  it('khung Bé nói ngắn hơn khi nối lại mạng', async () => {
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })

    setMockScenario('error')
    tap('3')

    expect((await screen.findByText(/Đang nối lại/)).closest('[role="status"]')).toHaveTextContent('Đang nối lại mạng, con chờ một chút nhé.')
  })

  it('tạo phiên lỗi mạng ở khung Học sinh: có Nhập lại mã và Thử lại; mạng về thì Thử lại vào được câu', async () => {
    openPlay('MOCK10')
    await screen.findByLabelText('Biệt danh')
    await submitNickname('Sao Băng')
    setMockScenario('error')
    await start()

    expect(await screen.findByRole('heading', { name: 'Chưa kết nối được' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Nhập lại mã' })).toHaveAttribute('href', '/join')
    expect(screen.getByText('Mã lỗi: NET-01')).toBeInTheDocument()

    setMockScenario('normal')
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))

    expect(await screen.findByText('Câu 1/3')).toBeInTheDocument()
  })

  it('đang ở màn lỗi vào chơi thì tự thử lại khi có mạng', async () => {
    openPlay('MOCK00')
    await screen.findByRole('button', { name: 'Bắt đầu' })
    setMockScenario('error')
    await start()
    await screen.findByText(/mã lỗi NET-01/)

    setMockScenario('normal')
    // Listener `online` gắn trong effect của pha lỗi; máy bận thì effect có thể chưa chạy khi findBy ở trên trả về (xem
    // pressUntil). Gửi lại tới khi thấy câu 1; start() có cờ chặn chạy trùng nên gửi thừa vô hại.
    await waitFor(() => {
      if (screen.queryByText(/mã lỗi NET-01/)) fireEvent(window, new Event('online'))
      expect(screen.getByRole('img', { name: 'Câu 1/3' })).toBeInTheDocument()
    })
  })

  it('tải lại trang giữa chừng: không hỏi lại biệt danh, vào thẳng câu chưa làm', async () => {
    const created = vi.spyOn(MockPlayerApi.prototype, 'createSession')
    const first = openPlay('MOCK10')
    await startStudent()
    await screen.findByText('Câu 1/3')
    tap('3')
    await screen.findByText(/^Chính xác!/)
    first.unmount()

    openPlay('MOCK10')

    expect(await screen.findByRole('button', { name: 'Bắt đầu' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Biệt danh')).not.toBeInTheDocument()
    await start()

    expect(await screen.findByText('Câu 2/3')).toBeInTheDocument()
    expect(created).toHaveBeenCalledTimes(1)
  })

  it('phiên đã lưu không còn trên máy chủ (404): bỏ phiên cũ, tạo phiên mới', async () => {
    sessionStorage.setItem('player:session:MOCK00', JSON.stringify({ sessionId: 'mock-session-gone', participantId: 'p', nickname: 'Bạn nhỏ 1111' }))
    const created = vi.spyOn(MockPlayerApi.prototype, 'createSession')
    openPlay('MOCK00')
    await start()

    expect(await screen.findByRole('img', { name: 'Câu 1/3' })).toBeInTheDocument()
    expect(created).toHaveBeenCalledTimes(1)
    expect(sessionStorage.getItem('player:session:MOCK00')).not.toContain('mock-session-gone')
  })

  it('phiên đã lưu hết hạn (409): bỏ phiên cũ, tạo phiên mới', async () => {
    sessionStorage.setItem('player:session:MOCK00', JSON.stringify({ sessionId: 'mock-session-expired', participantId: 'p', nickname: 'Bạn nhỏ 1111' }))
    vi.spyOn(MockPlayerApi.prototype, 'getGameForStudent').mockRejectedValueOnce(mockApiError(409, 'CONFLICT', 'Session is closed or expired'))
    const created = vi.spyOn(MockPlayerApi.prototype, 'createSession')
    openPlay('MOCK00')
    await start()

    expect(await screen.findByRole('img', { name: 'Câu 1/3' })).toBeInTheDocument()
    expect(created).toHaveBeenCalledTimes(1)
    expect(sessionStorage.getItem('player:session:MOCK00')).not.toContain('mock-session-expired')
  })

  it('Chơi lại xóa phiên đã lưu: lượt sau là phiên mới', async () => {
    const created = vi.spyOn(MockPlayerApi.prototype, 'createSession')
    openPlay('MOCK10')
    await startStudent()
    for (const answer of ['3', '4', '9']) {
      await screen.findByText(answer)
      tap(answer)
      await next(answer === '9' ? 'Xem kết quả' : 'Câu tiếp theo')
    }
    expect(sessionStorage.getItem('player:session:MOCK10')).not.toBeNull()

    fireEvent.click(await screen.findByRole('button', { name: 'Chơi lại' }))
    expect(sessionStorage.getItem('player:session:MOCK10')).toBeNull()

    await start()

    expect(await screen.findByText('Câu 1/3')).toBeInTheDocument()
    expect(created).toHaveBeenCalledTimes(2)
  })
})

// Giả lập điện thoại cảm ứng đổi giữa hai hướng mà không thay trang.
function stubPortraitPhone(initial: boolean) {
  let portrait = initial
  const listeners = new Set<() => void>()

  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query === '(pointer: coarse)' || (query.includes('portrait') && portrait)
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }))

  return (value: boolean) =>
    act(() => {
      portrait = value
      listeners.forEach((listener) => listener())
    })
}

const ROTATE_TITLE = 'Xoay ngang điện thoại để chơi nhé!'

describe('thiết bị: điện thoại dọc (P2.6)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('MATCHING ở màn dọc: che câu cho tới khi xoay ngang', async () => {
    const rotate = stubPortraitPhone(true)
    openPlay('MOCK01')
    await start()

    expect(await screen.findByRole('heading', { name: ROTATE_TITLE })).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: ROTATE_TITLE })).toBeInTheDocument()

    rotate(false)

    expect(screen.queryByRole('heading', { name: ROTATE_TITLE })).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: /^Câu 1\// }).closest('[inert]')).toBeNull()
  })

  it('MATCHING giữ cặp đã nối và thẻ trái đang chọn khi xoay hai lần', async () => {
    const submit = vi.spyOn(MockPlayerApi.prototype, 'submitInteraction')
    const rotate = stubPortraitPhone(false)
    openPlay('MOCK01')
    await start()
    const progress = await screen.findByRole('img', { name: /^Câu 1\// })

    tap('a')
    tap('ao')
    tap('ă')
    rotate(true)
    expect(screen.getByRole('heading', { name: ROTATE_TITLE })).toBeInTheDocument()
    rotate(false)
    tap('ăn')
    expect(screen.getByRole('img', { name: /^Câu 1\// })).toBe(progress)
    expect(submit).not.toHaveBeenCalled()

    tap('â')
    tap('ấm')
    expect(await screen.findByRole('button', { name: 'Câu tiếp theo' })).toBeInTheDocument()
    expect(screen.getByText('Giỏi quá!')).toBeInTheDocument()
    expect(submit).toHaveBeenCalledTimes(1)
    expect(submit.mock.calls[0][2]).toMatchObject({ matches: expect.any(Array) })
  })

  it('"Chơi dọc" bỏ gợi ý cho lượt chơi hiện tại', async () => {
    const rotate = stubPortraitPhone(true)
    openPlay('MOCK01')
    await start()

    fireEvent.click(await screen.findByRole('button', { name: 'Người lớn: vẫn chơi màn dọc' }))
    rotate(false)
    rotate(true)
    expect(await screen.findByRole('img', { name: /^Câu 1\// })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: ROTATE_TITLE })).not.toBeInTheDocument()
  })

  it('MATCHING và QUIZ đều nhắc xoay ngang khi bắt đầu trên điện thoại dọc', async () => {
    stubPortraitPhone(true)
    const student = openPlay('MOCK11')
    await startStudent()

    expect(await screen.findByRole('heading', { name: ROTATE_TITLE })).toBeInTheDocument()
    student.unmount()
    sessionStorage.clear()

    openPlay('MOCK00')
    await start()

    expect(await screen.findByRole('heading', { name: ROTATE_TITLE })).toBeInTheDocument()
  })

  it('QUIZ giữ lựa chọn đang gửi rồi tự sang câu đúng một lần khi xoay', async () => {
    let finish!: (result: AnswerResult) => void
    const submit = vi.spyOn(MockPlayerApi.prototype, 'submitInteraction')
      .mockReturnValueOnce(new Promise((resolve) => { finish = resolve }))
    const rotate = stubPortraitPhone(false)
    openPlay('MOCK00')
    await start()
    const option = await screen.findByRole('button', { name: '3' })
    vi.useFakeTimers()
    fireEvent.click(option)
    rotate(true)
    expect(screen.getByRole('heading', { name: ROTATE_TITLE })).toBeInTheDocument()
    expect(option).toBeDisabled()
    expect(submit).toHaveBeenCalledTimes(1)

    await act(async () => finish({ status: 'CORRECT', isCorrect: true, pointsEarned: 10, totalScore: 10, correctAnswer: { selectedOptionId: 'b' } }))
    rotate(false)
    expect(screen.getByText('Giỏi quá!')).toBeInTheDocument()
    await act(async () => { await vi.advanceTimersByTimeAsync(1_500) })
    expect(screen.getByRole('img', { name: 'Câu 2/3' })).toBeInTheDocument()
    expect(submit).toHaveBeenCalledTimes(1)
  })

  it('Nghe chọn hình giữ cùng câu và không đọc lại khi xoay', async () => {
    const speech = { speak: vi.fn(), cancel: vi.fn() }
    vi.stubGlobal('speechSynthesis', speech)
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      readonly text: string
      constructor(text: string) { this.text = text }
    })
    const rotate = stubPortraitPhone(true)
    openPlay('MOCK03')
    await start()
    const option = await screen.findByText(/a cute cat/)
    await waitFor(() => expect(speech.speak).toHaveBeenCalledTimes(1))

    rotate(false)
    rotate(true)
    expect(screen.getByText(/a cute cat/)).toBe(option)
    expect(speech.speak).toHaveBeenCalledTimes(1)
  })
})

const press = (key: string, target: Element | Window = window) => fireEvent.keyDown(target, { key })
// Chỉ phím số của QuizRenderer còn chờ listener trong effect. Enter và Esc luôn gửi một lần.
const pressUntil = (key: string, done: () => boolean) =>
  waitFor(() => {
    if (!done()) press(key)
    expect(done()).toBe(true)
  })
const pauseShown = () => screen.queryByRole('dialog', { name: 'Tạm dừng' }) !== null

describe('phím tắt (P2.6)', () => {
  it('TC-41-0005: một lần Enter sau khi chọn đáp án, một lần Esc để tạm dừng câu 2', async () => {
    const user = userEvent.setup()
    const submit = vi.spyOn(MockPlayerApi.prototype, 'submitInteraction')
    openPlay('MOCK00')
    await start()
    await user.click(await screen.findByText('3'))
    await screen.findByRole('button', { name: 'Câu tiếp theo' })

    await user.keyboard('{Enter}')
    const second = await screen.findByRole('img', { name: 'Câu 2/3' })
    await user.keyboard('{Escape}')
    expect(await screen.findByRole('dialog', { name: 'Tạm dừng' })).toBeVisible()
    await user.keyboard('{Escape}')
    expect(pauseShown()).toBe(false)
    expect(second).toBeVisible()
    expect(submit).toHaveBeenCalledTimes(1)
  })

  it('Enter sau khi có kết quả sang câu sau; chưa có kết quả thì không làm gì', async () => {
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })

    press('Enter')
    expect(screen.getByRole('img', { name: 'Câu 1/3' })).toBeInTheDocument()

    tap('3')
    await screen.findByText('Giỏi quá!')
    press('Enter')
    expect(await screen.findByRole('img', { name: 'Câu 2/3' })).toBeVisible()
  })

  it('QUIZ: phím 1 chọn lựa chọn đầu và nộp như chạm', async () => {
    const submit = vi.spyOn(MockPlayerApi.prototype, 'submitInteraction')
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })

    await pressUntil('1', () => submit.mock.calls.length > 0)

    expect(await screen.findByRole('button', { name: 'Câu tiếp theo' })).toBeInTheDocument()
    expect(submit).toHaveBeenCalledTimes(1)

    press('2') // đã khóa: không nộp thêm
    expect(submit).toHaveBeenCalledTimes(1)
  })

  it('đang tạm dừng: phím 1 (kể cả khi focus rơi về body) không nộp câu phía sau', async () => {
    const submit = vi.spyOn(MockPlayerApi.prototype, 'submitInteraction')
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })

    press('Escape')
    await screen.findByRole('dialog', { name: 'Tạm dừng' })
    ;(document.activeElement as HTMLElement | null)?.blur()
    press('1', document.body)

    expect(submit).not.toHaveBeenCalled()
  })

  it('thời gian tạm dừng không tính vào thời gian làm bài gửi lên máy chủ', async () => {
    const submit = vi.spyOn(MockPlayerApi.prototype, 'submitInteraction')
    openPlay('MOCK10')
    await startStudent()
    await screen.findByText(/^Câu 1\//)

    // Giả lập 20 giây trôi qua trong lúc tạm dừng bằng cách đẩy Date.now (không dùng fake timers để mock vẫn chạy bình thường).
    const realNow = Date.now.bind(Date)
    let offset = 0
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset)

    press('Escape')
    await screen.findByRole('dialog', { name: 'Tạm dừng' })
    offset = 20_000
    press('Escape')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Tạm dừng' })).toBeNull())
    press('1')

    await screen.findByRole('button', { name: 'Câu tiếp theo' })
    expect(submit.mock.calls[0][3]).toBeLessThan(10_000)
  })

  it('Esc tạm dừng: hộp thoại hiện, đồng hồ đứng; Esc lần nữa chơi tiếp', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    openPlay('MOCK10')
    await startStudent()
    await screen.findByRole('timer')
    await screen.findByRole('button', { name: 'Tạm dừng' })

    press('Escape')
    await screen.findByRole('dialog', { name: 'Tạm dừng' })
    const before = screen.getByRole('timer').textContent

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000)
    })
    expect(screen.getByRole('timer')).toHaveTextContent(before!)

    press('Escape')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000)
    })
    expect(screen.getByRole('timer')).not.toHaveTextContent(before!)
  })

  it('khung Học sinh có nút Tạm dừng và Chơi tiếp; khung Bé không có nút', async () => {
    openPlay('MOCK10')
    await startStudent()
    fireEvent.click(await screen.findByRole('button', { name: 'Tạm dừng' }))
    fireEvent.click(screen.getByRole('button', { name: 'Chơi tiếp' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('khung Bé: không có nút Tạm dừng nhưng Esc vẫn chạy', async () => {
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })

    expect(screen.queryByRole('button', { name: 'Tạm dừng' })).not.toBeInTheDocument()
    press('Escape')
    await screen.findByRole('dialog', { name: 'Tạm dừng' })
  })

  it('đang gõ trong ô nhập thì phím tắt không kích hoạt', async () => {
    openPlay('MOCK00')
    await start()
    await screen.findByRole('img', { name: 'Câu 1/3' })

    const input = document.body.appendChild(document.createElement('input'))

    press('Escape', input)
    press('1', input)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Câu tiếp theo' })).not.toBeInTheDocument()
    input.remove()
  })

  it('hiện lời giải thích của giáo viên sau khi học sinh trả lời (FLD-13)', async () => {
    vi.spyOn(MockPlayerApi.prototype, 'submitInteraction').mockResolvedValueOnce({
      status: 'CORRECT',
      isCorrect: true,
      pointsEarned: 10,
      totalScore: 10,
      correctAnswer: { selectedOptionId: 'b' },
      explanation: 'Có đúng 3 con mèo đang đứng cạnh nhau.',
    })

    openPlay('MOCK00')
    await start()
    expect(screen.queryByText(/Có đúng 3 con mèo/)).not.toBeInTheDocument()

    fireEvent.click(await screen.findByRole('button', { name: '3' }))

    expect(await screen.findByText('Có đúng 3 con mèo đang đứng cạnh nhau.')).toBeInTheDocument()
  })

  it('trên thiết bị cảm ứng: khung Bé có lời giải thích (FLD-13) thì chờ 5s rồi mới tự chuyển câu', async () => {
    vi.spyOn(MockPlayerApi.prototype, 'submitInteraction').mockResolvedValueOnce({
      status: 'CORRECT',
      isCorrect: true,
      pointsEarned: 10,
      totalScore: 10,
      correctAnswer: { selectedOptionId: 'b' },
      explanation: 'Hãy đếm chậm từng con vật để không sót nhé.',
    })
    const rotate = stubPortraitPhone(false)

    openPlay('MOCK00')
    await start()
    const option = await screen.findByRole('button', { name: '3' })
    vi.useFakeTimers()
    fireEvent.click(option)
    await act(async () => { await Promise.resolve() })
    await act(async () => { await vi.advanceTimersByTimeAsync(4_900) })

    expect(screen.getByText('Hãy đếm chậm từng con vật để không sót nhé.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Câu 1/3' })).toBeInTheDocument()

    await act(async () => { await vi.advanceTimersByTimeAsync(200) })
    await act(async () => { await vi.advanceTimersByTimeAsync(1_000) })
    expect(screen.getByRole('img', { name: 'Câu 2/3' })).toBeInTheDocument()
    rotate(false)
  })
})
