import { openQuestionContent, openQuestionSettings } from '../test/editorQuestionSettings'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getMockGame, resetMockGames } from '../test/mock/mockGames'
import { setMockScenario } from '../test/mock/mockRuntime'
import * as safety from '../services/safetyService'
import { loginAsTeacher, renderWithProviders } from '../test/renderWithApp'
import WorkspaceEditor from './WorkspaceEditor'
import { autosaved } from '../test/autosave'
import { timingBox } from '../test/editorTiming'
import { stubMockBackend } from '../test/mockBackend'


// Lỗi hiện ngay dưới ô nằm trong khung "Sửa câu"; khối "Sẵn sàng xuất bản?" ở cột phải cũng nhắc lại cùng câu.
const editPane = () => document.getElementById('editor-pane-preview') as HTMLElement
// Canvas không có trong jsdom: mock react-konva thành DOM thường (xem PlayTestPanel.test.tsx) để chơi thử được trong test.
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

// mock-game-1: QUIZ "Đếm số đến 10"; câu 1 có 3 đáp án 2 / 3 / 4, đúng là 3 (B).
const QUIZ_ID = 'mock-game-1'
const UNSAFE = 'Nội dung chỉnh sửa của giáo viên chưa đạt chuẩn an toàn học đường dành cho trẻ nhỏ. Vui lòng điều chỉnh lại từ ngữ.'

const questionBox = () => screen.getByRole('textbox', { name: /Nội dung câu hỏi/ })
const optionBox = (letter: string) => screen.getByRole('textbox', { name: new RegExp(`Đáp án ${letter}`) })
const radio = (letter: string) => screen.getByRole('radio', { name: new RegExp(`Đáp án ${letter}`) })
const timeBox = () => timingBox(/Thời gian trả lời/)
const pointsBox = () => timingBox(/^Điểm/)
const addButton = () => screen.getByRole('button', { name: 'Thêm đáp án' })
const removeButtons = () => screen.getAllByRole('button', { name: /^Xóa đáp án/ })
const listItems = () => within(screen.getByRole('list', { name: 'Danh sách câu hỏi' })).getAllByRole('button')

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
})
afterEach(() => {
  backend.restore()
  setMockScenario('normal')
  localStorage.clear()
  vi.clearAllMocks()
})

describe('form sửa câu QUIZ (UC-05)', () => {
  it('hiện đúng nội dung câu đang chọn: câu hỏi, 3 đáp án, đáp án đúng, thời gian, điểm', async () => {
    await openLoaded(QUIZ_ID)

    expect(screen.getByRole('heading', { name: 'Sửa câu 1' })).toBeInTheDocument()
    expect(questionBox()).toHaveValue('Có mấy quả táo trong hình?')
    expect(optionBox('A')).toHaveValue('2')
    expect(optionBox('B')).toHaveValue('3')
    expect(optionBox('C')).toHaveValue('4')
    expect(radio('B')).toBeChecked()
    expect(radio('A')).not.toBeChecked()
    openQuestionSettings()
    expect(timeBox()).toHaveValue('30')
    expect(pointsBox()).toHaveValue('10')
  })

  it('chọn câu khác thì form đổi sang câu đó', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    await user.click(listItems()[1])

    expect(screen.getByRole('heading', { name: 'Sửa câu 2' })).toBeInTheDocument()
    expect(questionBox()).toHaveValue('Có mấy bông hoa?')
    expect(optionBox('D')).toHaveValue('7')
    await user.click(screen.getByRole('tab', { name: 'Bé sẽ thấy' }))
    expect(screen.getByRole('tab', { name: 'Bé sẽ thấy' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('heading', { name: 'Bé sẽ thấy · Câu 2' })).toBeInTheDocument()
  })

  it('báo khi đổi đáp án đúng, tự lưu lựa chọn và giữ đúng một radio khi quay lại', async () => {
    const user = userEvent.setup()
    const noticeA = 'Đã chọn A làm đáp án đúng.'
    const noticeB = 'Đã chọn B làm đáp án đúng.'

    await openLoaded(QUIZ_ID)
    await user.click(radio('B'))
    expect(screen.queryByText(noticeB)).not.toBeInTheDocument()

    await user.click(radio('A'))
    expect(screen.getByText(noticeA)).toBeVisible()
    await autosaved()

    await user.keyboard('{ArrowRight}')
    expect(radio('B')).toHaveFocus()
    expect(screen.getByText(noticeB)).toHaveAttribute('aria-live', 'polite')
    expect(screen.queryByText(noticeA)).not.toBeInTheDocument()
    expect(screen.getAllByRole('radio', { checked: true })).toEqual([radio('B')])

    await user.click(listItems()[1])
    await autosaved()
    expect(getMockGame(QUIZ_ID).questions[0]).toMatchObject({ correctOptionId: 'b' })

    await user.click(listItems()[0])
    expect(screen.getAllByRole('radio', { checked: true })).toEqual([radio('B')])
    expect(screen.queryByText(noticeB)).not.toBeInTheDocument()
  })

  it('xóa đáp án làm đổi vị trí thì bỏ thông báo chọn trước đó', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    await user.click(radio('C'))
    expect(screen.getByText('Đã chọn C làm đáp án đúng.')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Xóa đáp án A' }))
    expect(radio('B')).toBeChecked()
    expect(screen.getByText('Đã xóa đáp án A («2»).')).toHaveAttribute('aria-live', 'polite')
    expect(screen.queryByText(/^Đã chọn .* làm đáp án đúng\.$/)).not.toBeInTheDocument()
  })

  it('sửa chữ câu hỏi: vùng xem và danh sách cập nhật ngay, hiện "Chưa lưu"', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    await user.clear(questionBox())
    await user.type(questionBox(), 'Trong hình có bao nhiêu quả táo?')

    await waitFor(() => expect(listItems()[0]).toHaveTextContent('Trong hình có bao nhiêu quả táo?'))
    expect(screen.getAllByText('Trong hình có bao nhiêu quả táo?').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('Sắp tự lưu...')).toBeInTheDocument()
  })

  it('đếm và báo thao tác thêm, sửa, xóa đáp án D; khóa nút Thêm khi đủ bốn', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    expect(screen.getByText('3/4', { exact: true })).toBeVisible()
    expect(addButton()).toBeEnabled()
    await user.click(addButton())

    expect(removeButtons()).toHaveLength(4)
    expect(screen.getByText('4/4', { exact: true })).toBeVisible()
    expect(screen.getByText('Đã thêm đáp án D.')).toHaveAttribute('aria-live', 'polite')
    expect(addButton()).toBeDisabled()
    expect(screen.getByText('Đã đủ 4 đáp án, không thêm được nữa.')).toBeInTheDocument()
    await waitFor(() => expect(optionBox('D')).toHaveFocus())

    await user.type(optionBox('D'), 'D')
    await user.tab()
    expect(await screen.findByText('Đã cập nhật nội dung đáp án D.')).toBeVisible()
    await autosaved()
    expect(getMockGame(QUIZ_ID).questions[0]).toMatchObject({
      options: expect.arrayContaining([{ id: 'd', text: 'D' }]),
    })

    await user.click(screen.getByRole('button', { name: 'Xóa đáp án D' }))
    expect(screen.getByText('Đã xóa đáp án D («D»).')).toBeVisible()
    expect(screen.getByText('3/4', { exact: true })).toBeVisible()
    expect(addButton()).toBeEnabled()
  })

  it('ưu tiên lỗi trùng đáp án và bỏ thông báo sửa trước đó khi nhập lại', async () => {
    const user = userEvent.setup()
    const edited = 'Đã cập nhật nội dung đáp án A.'
    await openLoaded(QUIZ_ID)

    await user.clear(optionBox('A'))
    await user.type(optionBox('A'), '1')
    await user.tab()
    expect(await screen.findByText(edited)).toBeVisible()

    await user.clear(optionBox('A'))
    expect(screen.queryByText(edited)).not.toBeInTheDocument()
    await user.type(optionBox('A'), '3')
    await user.tab()
    expect(await screen.findByText(/không được trùng|bị trùng/i)).toBeVisible()
    expect(screen.queryByText(edited)).not.toBeInTheDocument()
  })

  it('không thể có 1 đáp án: còn 2 thì mọi nút Xóa bị khóa kèm lời giải thích', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    await user.click(removeButtons()[2])

    expect(removeButtons()).toHaveLength(2)
    for (const button of removeButtons()) expect(button).toBeDisabled()
    expect(screen.getByText('Cần giữ ít nhất 2 đáp án.')).toBeInTheDocument()
  })

  it('đáp án mới thêm còn trống thì báo lỗi ngay dưới ô và danh sách đánh dấu "Cần sửa"', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    await user.click(addButton())

    expect(screen.getByText(/Cần nhập Nội dung đáp án/)).toBeInTheDocument()
    expect(listItems()[0]).toHaveTextContent('Cần sửa')
  })

  it('xóa đúng đáp án đang là đáp án đúng thì báo "chưa có đáp án đúng" cho tới khi chọn lại', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    await user.click(screen.getByRole('button', { name: 'Xóa đáp án B' }))

    expect(screen.getByText(/Chưa có đáp án đúng/)).toBeInTheDocument()

    await user.click(radio('A'))

    expect(screen.queryByText(/Chưa có đáp án đúng/)).not.toBeInTheDocument()
  })

  it('thời gian/điểm ở cấp game: câu theo mặc định thu gọn; đổi mặc định thì câu đặt riêng giữ nguyên; "Về mặc định" bỏ đặt riêng', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    const commit = (box: HTMLElement, value: string) => {
      fireEvent.change(box, { target: { value } })
      fireEvent.blur(box)
    }
    const times = () => listItems().map((item) => item.textContent?.match(/(\d+) giây/)?.[1])

    openQuestionSettings()
    expect(within(editPane()).getByText('30 giây · 10 điểm')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: /Thời gian trả lời/ })).toBeNull()
    // Mặc định của game nằm trong khung "Cài đặt chung", mở từ chip trên thanh trên cùng.
    expect(screen.queryByRole('textbox', { name: 'Mặc định: thời gian mỗi câu (giây)' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Thông tin trò chơi' }))

    commit(screen.getByRole('textbox', { name: 'Mặc định: thời gian mỗi câu (giây)' }), '45')
    await waitFor(() => expect(times()).toEqual(['45', '45', '45']))

    // Câu 1 đặt riêng 60 giây.
    commit(timingBox(/Thời gian trả lời/), '60')
    await waitFor(() => expect(times()).toEqual(['60', '45', '45']))
    expect(screen.getByRole('button', { name: 'Về mặc định (45 giây · 10 điểm)' })).toBeInTheDocument()

    commit(screen.getByRole('textbox', { name: 'Mặc định: thời gian mỗi câu (giây)' }), '20')
    await waitFor(() => expect(times()).toEqual(['60', '20', '20']))

    await user.click(screen.getByRole('button', { name: 'Về mặc định (20 giây · 10 điểm)' }))
    await waitFor(() => expect(times()).toEqual(['20', '20', '20']))
    expect(within(editPane()).getByText('20 giây · 10 điểm')).toBeInTheDocument()
  })

  it('ô mặc định chỉ áp khi rời ô: gõ từng phím "60" không hút câu đặt riêng; ngoài khoảng thì báo lỗi dưới ô và không đổi câu nào', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    const times = () => listItems().map((item) => item.textContent?.match(/(\d+) giây/)?.[1])
    const defaultTime = () => screen.getByRole('textbox', { name: 'Mặc định: thời gian mỗi câu (giây)' })
    await user.click(screen.getByRole('button', { name: 'Thông tin trò chơi' }))

    // Câu 1 đặt riêng 60 giây.
    openQuestionSettings()
    fireEvent.change(timingBox(/Thời gian trả lời/), { target: { value: '60' } })
    fireEvent.blur(timingBox(/Thời gian trả lời/))
    await waitFor(() => expect(times()).toEqual(['60', '30', '30']))

    await user.clear(defaultTime())
    await user.type(defaultTime(), '60')
    expect(times()).toEqual(['60', '30', '30'])
    await user.tab()
    await waitFor(() => expect(times()).toEqual(['60', '60', '60']))

    await user.clear(defaultTime())
    await user.type(defaultTime(), '999{Enter}')
    expect(await screen.findByText('Chỉ nhận từ 10 đến 120.')).toBeInTheDocument()
    expect(defaultTime()).toHaveAttribute('aria-invalid', 'true')
    expect(times()).toEqual(['60', '60', '60'])
  })

  it('khối "Sẵn sàng xuất bản?" nêu đúng câu còn lỗi; bấm dòng đó thì chuyển tới câu ấy', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    const readiness = () => within(screen.getByRole('region', { name: 'Sẵn sàng xuất bản?' }))

    const openReadiness = () => user.click(screen.getByRole('button', { name: /Xem tình trạng/ }))
    await openReadiness()
    expect(readiness().getByText('Cả 3 câu đã sẵn sàng')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Đóng' }))

    await user.click(listItems()[1])
    fireEvent.change(questionBox(), { target: { value: 'a'.repeat(201) } })
    fireEvent.blur(questionBox())
    await user.click(listItems()[0])

    await openReadiness()
    const problem = await readiness().findByRole('button', { name: 'Câu 2: Nội dung câu hỏi tối đa 200 ký tự.' })

    expect(readiness().getByText('Câu 1, 3 đã sẵn sàng')).toBeInTheDocument()
    await user.click(problem)
    expect(listItems()[1]).toHaveAttribute('aria-current', 'true')
  })

  it('nội dung câu quá 200 ký tự: lỗi hiện ngay dưới ô, bộ đếm đổi kiểu, và bấm Lưu bị chặn', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    fireEvent.change(questionBox(), { target: { value: 'a'.repeat(201) } })
    fireEvent.blur(questionBox())

    expect(await within(editPane()).findByText(/Nội dung câu hỏi tối đa 200 ký tự/)).toBeInTheDocument()
    expect(screen.getByText('201/200 ký tự')).toHaveClass('font-bold')

    await user.click(screen.getByRole('button', { name: 'Xem lỗi' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa lưu được')
    expect(getMockGame(QUIZ_ID).questions[0]).toMatchObject({ questionText: 'Có mấy quả táo trong hình?' })
  })

  it('đúng 200 ký tự thì hợp lệ', async () => {
    await openLoaded(QUIZ_ID)
    fireEvent.change(questionBox(), { target: { value: 'a'.repeat(200) } })
    fireEvent.blur(questionBox())

    await waitFor(() => expect(listItems()[0]).toHaveTextContent('a'.repeat(200)))
    expect(screen.queryByText(/tối đa 200 ký tự/)).not.toBeInTheDocument()
  })

  it('thời gian: 10 đến 120 giây, ngoài khoảng thì báo ngay; chữ không phải số thì nhắc và không đổi game', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)

    for (const bad of ['9', '121']) {
      openQuestionSettings()
      await user.clear(timeBox())
      await user.type(timeBox(), bad)
      expect(screen.getAllByText(/Thời gian trả lời \(giây\) phải từ 10 đến 120/).length).toBeGreaterThan(0)
    }

    await user.clear(timeBox())
    await user.type(timeBox(), '45')
    expect(screen.queryByText(/phải từ 10 đến 120/)).not.toBeInTheDocument()

    await user.clear(timeBox())
    await user.type(timeBox(), 'abc')
    expect(screen.getByText('Nhập một số nguyên, ví dụ 30.')).toBeInTheDocument()
    // Chữ không phải số không được ghi vào game: danh sách vẫn thấy giá trị cũ (45 giây).
    expect(listItems()[0]).toHaveTextContent('45 giây')
  })

  it('điểm: 1 đến 100', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    openQuestionSettings()
    await user.clear(pointsBox())
    await user.type(pointsBox(), '101')

    expect(screen.getAllByText(/Điểm phải từ 1 đến 100/).length).toBeGreaterThan(0)
  })

  it('từ ngữ chưa phù hợp (UC-05 2a): hiện đúng câu của SRS và GIỮ NGUYÊN nội dung cũ trong game', async () => {
    await openLoaded(QUIZ_ID)
    fireEvent.change(questionBox(), { target: { value: 'Cảnh máu me trong hình?' } })
    fireEvent.blur(questionBox())

    expect((await screen.findAllByText(new RegExp(UNSAFE.slice(0, 40)), {}, { timeout: 5000 })).length).toBeGreaterThan(0)
    // Danh sách và vùng xem vẫn là nội dung cũ; chữ vừa gõ còn nằm trong ô để sửa.
    expect(listItems()[0]).toHaveTextContent('Có mấy quả táo trong hình?')
    expect(questionBox()).toHaveValue('Cảnh máu me trong hình?')
    // Bộ đếm "đang áp dụng" giảm ở lượt vẽ kế tiếp sau khi lỗi hiện ra nên chờ một nhịp.
    await waitFor(() => expect(screen.getByText('Đã tự lưu')).toBeInTheDocument())
  })

  it('lưu: nội dung đã sửa (chữ, đáp án đúng, thời gian) được ghi vào kho', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    fireEvent.change(questionBox(), { target: { value: 'Đếm số táo nhé?' } })
    fireEvent.blur(questionBox())
    await user.click(radio('C'))
    openQuestionSettings()
    await user.clear(timeBox())
    await user.type(timeBox(), '40')
    await waitFor(() => expect(listItems()[0]).toHaveTextContent('Đếm số táo nhé?'))

    await autosaved()

    expect(getMockGame(QUIZ_ID).questions[0]).toMatchObject({ questionText: 'Đếm số táo nhé?', correctOptionId: 'c', timeLimitSeconds: 40 })
  })

  it('đổi đáp án đúng thì chơi thử thấy ngay: chọn đáp án mới được tính đúng, đáp án cũ tính sai', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    await user.click(radio('A'))
    await user.click(screen.getByRole('button', { name: 'Chơi thử' }))

    expect(await screen.findByText('Câu 1 trên 3', {}, { timeout: 10_000 })).toBeInTheDocument()
    fireEvent.click(screen.getByText('2'))

    expect(screen.getByRole('status')).toHaveTextContent('Đúng rồi!')

    await user.click(screen.getByRole('button', { name: 'Thử lại câu này' }))
    fireEvent.click(screen.getByText('3'))

    expect(screen.getByRole('status')).toHaveTextContent('chưa đúng')
  })
})


describe('chỉnh sửa chồng nhau khi kiểm tra từ ngữ còn đang chạy (nhận xét review A3)', () => {
  beforeEach(() => vi.stubEnv('VITE_MOCK_LATENCY_MS', '150'))
  afterEach(() => vi.stubEnv('VITE_MOCK_LATENCY_MS', '0'))

  const waitUntilApplied = () =>
    waitFor(() => expect(screen.queryByText('Đang áp dụng chỉnh sửa...')).not.toBeInTheDocument(), { timeout: 4000 })

  it('gõ chữ đáp án rồi bấm chọn đáp án đúng ngay trong lúc kiểm tra: CẢ HAI thay đổi đều được giữ', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    fireEvent.change(optionBox('A'), { target: { value: 'Hai quả' } })
    fireEvent.blur(optionBox('A'))
    await user.click(radio('C'))
    await waitUntilApplied()

    expect(radio('C')).toBeChecked()
    expect(optionBox('A')).toHaveValue('Hai quả')

    await autosaved()

    expect(getMockGame(QUIZ_ID).questions[0]).toMatchObject({
      correctOptionId: 'c',
      options: [{ id: 'a', text: 'Hai quả' }, { id: 'b', text: '3' }, { id: 'c', text: '4' }],
    })
  })

  it('gõ chữ rồi sửa thời gian ngay trong lúc kiểm tra: không bên nào ghi đè bên nào', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    fireEvent.change(questionBox(), { target: { value: 'Đếm táo nhé?' } })
    fireEvent.blur(questionBox())
    openQuestionSettings()
    await user.clear(timeBox())
    await user.type(timeBox(), '40')
    await waitUntilApplied()

    expect(listItems()[0]).toHaveTextContent('Đếm táo nhé?')
    expect(listItems()[0]).toHaveTextContent('40 giây')
  })

  it('đang chờ áp chữ vừa gõ thì hiện "Đang áp dụng chỉnh sửa..." và khóa Lưu/Chơi thử (không Lưu bản cũ rồi báo "Đã lưu")', async () => {
    await openLoaded(QUIZ_ID)
    fireEvent.change(questionBox(), { target: { value: 'Đếm táo nhé?' } })

    expect(screen.getByText('Đang áp dụng chỉnh sửa...')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Xuất bản/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Chơi thử' })).toBeDisabled()

    await waitUntilApplied()

    expect(screen.getByRole('button', { name: /^Xuất bản/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Chơi thử' })).toBeEnabled()
  })

  it('chữ bị từ chối ở đáp án B rồi xóa B: đáp án C (dồn lên làm B) giữ NGUYÊN chữ của mình, không dính chữ bị từ chối', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    fireEvent.change(optionBox('B'), { target: { value: 'cảnh máu me' } })
    fireEvent.blur(optionBox('B'))
    await screen.findAllByText(new RegExp(UNSAFE.slice(0, 40)), {}, { timeout: 5000 })

    await user.click(screen.getByRole('button', { name: 'Xóa đáp án B' }))

    expect(optionBox('A')).toHaveValue('2')
    expect(optionBox('B')).toHaveValue('4')
    expect(screen.queryAllByText(new RegExp(UNSAFE.slice(0, 40)))).toHaveLength(0)
  })

  it('xóa đáp án ngay sau khi gõ chữ cho đáp án khác: chữ đó đi theo đúng đáp án của nó', async () => {
    const user = userEvent.setup()

    await openLoaded(QUIZ_ID)
    fireEvent.change(optionBox('C'), { target: { value: 'Bốn quả' } })
    fireEvent.blur(optionBox('C'))
    await user.click(screen.getByRole('button', { name: 'Xóa đáp án A' }))
    await waitUntilApplied()

    // Còn {3, Bốn quả}: chữ vừa gõ ở C nay là đáp án B.
    await waitFor(() => expect(optionBox('B')).toHaveValue('Bốn quả'), { timeout: 4000 })
    expect(optionBox('A')).toHaveValue('3')
  })
})

describe('khóa Lưu/Chơi thử khi "Đang áp dụng chỉnh sửa..." luôn mở lại (câu hỏi của user)', () => {
  const APPLYING = 'Đang áp dụng chỉnh sửa...'
  const playBtn = () => screen.getByRole('button', { name: 'Chơi thử' })

  // Làm cho bản nháp "chưa lưu" bằng một sửa đổi khác (nút Lưu chỉ bật khi có thay đổi), rồi gõ chữ chờ kiểm tra.
  async function typeSomethingPending(text: string) {
    const user = userEvent.setup()

    openQuestionSettings()
    await user.clear(timeBox())
    await user.type(timeBox(), '45')
    openQuestionContent()
    fireEvent.change(questionBox(), { target: { value: text } })
    expect(screen.getByText(APPLYING)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Xuất bản/ })).toBeDisabled()
    expect(playBtn()).toBeDisabled()
  }

  const expectReleased = () => {
    expect(screen.queryByText(APPLYING)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Xuất bản/ })).toBeEnabled()
    expect(playBtn()).toBeEnabled()
  }

  it('bộ lọc từ chối từ ngữ: khóa mở lại, nội dung bị từ chối KHÔNG vào bản nháp', async () => {
    await openLoaded(QUIZ_ID)
    await typeSomethingPending('Cảnh máu me trong hình?')

    await waitFor(() => expectReleased(), { timeout: 4000 })
    expect((await screen.findAllByText(new RegExp(UNSAFE.slice(0, 40)), {}, { timeout: 5000 })).length).toBeGreaterThan(0)
    expect(listItems()[0]).toHaveTextContent('Có mấy quả táo trong hình?')
  })

  it('bộ lọc lỗi kết nối: khóa mở lại và báo "chưa kiểm tra được"', async () => {
    await openLoaded(QUIZ_ID)
    setMockScenario('error')
    await typeSomethingPending('Đếm táo nhé?')

    await waitFor(() => expectReleased(), { timeout: 4000 })
    expect((await screen.findAllByText(/Chưa kiểm tra được từ ngữ vì lỗi kết nối/)).length).toBeGreaterThan(0)
  })

  it('bộ lọc quá thời gian (lỗi ECONNABORTED của mô phỏng): khóa mở lại', async () => {
    await openLoaded(QUIZ_ID)
    setMockScenario('timeout')
    await typeSomethingPending('Đếm táo nhé?')

    await waitFor(() => expectReleased(), { timeout: 4000 })
  })

  it('bộ lọc treo không bao giờ trả lời: hết thời hạn thì khóa vẫn mở lại', async () => {
    await openLoaded(QUIZ_ID)
    vi.spyOn(safety, 'checkTextSafety').mockImplementation(() => new Promise(() => {}))
    vi.useFakeTimers()

    try {
      openQuestionSettings()
      fireEvent.change(timeBox(), { target: { value: '45' } })
      openQuestionContent()
      fireEvent.change(questionBox(), { target: { value: 'Đếm táo nhé?' } })
      expect(screen.getByText(APPLYING)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /^Xuất bản/ })).toBeDisabled()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(9000 + 1000)
      })

      expectReleased()
      expect(screen.getAllByText(/Chưa kiểm tra được từ ngữ vì lỗi kết nối/).length).toBeGreaterThan(0)
    } finally {
      vi.useRealTimers()
      vi.restoreAllMocks()
    }
  })
})
